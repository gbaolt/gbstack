#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const runtime = process.argv[2] || "claude";
const eventArg = process.argv[3] || "UserPromptSubmit";

function readStdin() {
  if (process.stdin.isTTY) return "";
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function parseInput(raw) {
  if (!raw || !raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return { prompt: raw };
  }
}

function detectInvocation(payload) {
  const skillName = String(
    payload?.tool_input?.skill ??
      payload?.toolInput?.skill ??
      payload?.skill ??
      ""
  ).trim();
  const promptText = String(
    payload?.prompt ??
      payload?.user_prompt ??
      payload?.userPrompt ??
      payload?.message ??
      ""
  );

  const isOrchestrate =
    /(^|:)orchestrate$/i.test(skillName) ||
    /(?:^|[\s"'`(])(?:\/|\$)(?:gbstack:)?orchestrate(?=$|[\s"'`.,:;!?)])/i.test(
      promptText
    );
  if (isOrchestrate) {
    return "orchestrate";
  }

  const isGbAgent =
    /(^|:)gb-agent$/i.test(skillName) ||
    /(?:^|[\s"'`(])(?:\/|\$)(?:gbstack:)?gb-agent(?=$|[\s"'`.,:;!?)])/i.test(
      promptText
    );
  if (isGbAgent) {
    return "gb-agent";
  }

  const isGbReview =
    /(^|:)gb-review$/i.test(skillName) ||
    /(?:^|[\s"'`(])(?:\/|\$)(?:gbstack:)?gb-review(?=$|[\s"'`.,:;!?)])/i.test(
      promptText
    );
  if (isGbReview) {
    return "gb-review";
  }

  return null;
}

function resolveProjectRoot(payload) {
  const startDir =
    payload?.cwd ||
    payload?.project_dir ||
    payload?.projectDir ||
    process.env.CLAUDE_PROJECT_DIR ||
    process.cwd();

  if (!startDir) return null;

  try {
    const topLevel = execFileSync(
      "git",
      ["-C", startDir, "rev-parse", "--show-toplevel"],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 2000,
      }
    ).trim();
    if (topLevel) return topLevel;
  } catch {
    // Not a git repo or git unavailable; fall back to startDir.
  }

  return startDir;
}

function resolveUserConfigPath(targetRuntime) {
  const homeDir = os.homedir();
  switch (targetRuntime) {
    case "claude": {
      const base = process.env.CLAUDE_CONFIG_DIR || path.join(homeDir, ".claude");
      return path.join(base, "gbstack", "gbstack-agents.md");
    }
    case "codex": {
      const base = process.env.CODEX_HOME || path.join(homeDir, ".codex");
      return path.join(base, "gbstack", "gbstack-agents.md");
    }
    case "agy":
      return path.join(homeDir, ".gemini", "gbstack", "gbstack-agents.md");
    default:
      return null;
  }
}

function readSessionHookSetting(filePath) {
  if (!filePath) return null;
  try {
    const content = fs.readFileSync(filePath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const match = /^\s*(?:[-*]\s+)?session-hook\s*:\s*(on|off)\b/i.exec(line);
      if (match) {
        return match[1].toLowerCase();
      }
    }
  } catch {
    return null;
  }
  return null;
}

function isSessionHookDisabled(payload, targetRuntime) {
  if (String(process.env.GBSTACK_SESSION_HOOK ?? "").trim().toLowerCase() === "off") {
    return true;
  }

  const projectRoot = resolveProjectRoot(payload);
  const projectConfig = projectRoot
    ? path.join(projectRoot, ".agents", "gbstack-agents.md")
    : null;
  const projectSetting = readSessionHookSetting(projectConfig);
  if (projectSetting !== null) {
    return projectSetting === "off";
  }

  const userConfig = resolveUserConfigPath(targetRuntime);
  const userSetting = readSessionHookSetting(userConfig);
  if (userSetting !== null) {
    return userSetting === "off";
  }

  return false;
}

const SESSION_START_CONTEXT = [
  "<gb-agent-routing>",
  "gbstack session routing is active.",
  "Load gb-agent (`skills/gb-agent/SKILL.md` and `skills/engineering-principles/SKILL.md`) when a task:",
  "- touches more than one file or changes a shared signature or contract,",
  "- involves a design or architecture decision, or",
  "- is a bug with an unknown root cause or a performance issue.",
  "For other small local edits, read `skills/gb-agent/references/quick.md` and use its criteria and Focused Verify. Risk, uncertainty, independent review, or publication requires the full path. Leave solo edits uncommitted by default. Answer direct questions directly.",
  "User instructions (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`) and explicit slash commands (such as `/orchestrate`, `/teamwork`, `/poteto-mode`, or standalone skills) take precedence over this hook.",
  "</gb-agent-routing>",
].join("\n");

const CONTEXT_BY_MODE = {
  "gb-agent": [
    "<gb-agent-context>",
    "gb-agent hook active.",
    "Read skills/engineering-principles/SKILL.md first, and read skills/gb-agent/references/unslop.md only if gbstack writing rules are not already loaded.",
    "Then follow skills/gb-agent/SKILL.md, and never self-approve code or UI reviews.",
    "</gb-agent-context>",
  ].join("\n"),
  orchestrate: [
    "<gb-agent-context>",
    "orchestrate hook active (read-only gb-agent dispatcher).",
    "Read skills/engineering-principles/SKILL.md first, and read skills/gb-agent/references/unslop.md only if gbstack writing rules are not already loaded.",
    "Follow skills/orchestrate/SKILL.md for this thread, stay read-only in the repository, and never self-approve code or UI reviews.",
    "</gb-agent-context>",
  ].join("\n"),
  "gb-review": [
    "<gb-review-context>",
    "gb-review hook active.",
    "Assign strictly one model per reviewer slot (prioritize non-author providers; never spawn two reviewers on the same lens).",
    "Run one review cycle per deliverable PR or branch, not once per intermediate commit.",
    "Never edit the checkout while any check or review is still running, and run Round 2 reviewers only after all checks pass on the fixed tree.",
    "</gb-review-context>",
  ].join("\n"),
};

function emitSilent() {
  if (runtime === "agy") {
    process.stdout.write("{}\n");
  }
}

function emitContext(text, hookEventName) {
  if (runtime === "agy") {
    process.stdout.write(
      JSON.stringify({
        injectSteps: [{ systemMessage: { systemMessage: text } }],
      }) + "\n"
    );
    return;
  }

  if (runtime === "claude" && hookEventName === "PreToolUse") {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          additionalContext: text,
        },
      }) + "\n"
    );
    return;
  }

  process.stdout.write(text + "\n");
}

const payload = parseInput(readStdin());
const hookEventName = payload?.hook_event_name ?? eventArg;

if (hookEventName === "SessionStart") {
  if (isSessionHookDisabled(payload, runtime)) {
    emitSilent();
    process.exit(0);
  }
  emitContext(SESSION_START_CONTEXT, hookEventName);
  process.exit(0);
}

const mode = detectInvocation(payload);
if (!mode) {
  emitSilent();
  process.exit(0);
}

emitContext(CONTEXT_BY_MODE[mode], hookEventName);
