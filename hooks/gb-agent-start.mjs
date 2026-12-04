#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const runtime = process.argv[2] || "claude";
const eventArg = process.argv[3] || "UserPromptSubmit";

function readStdin() {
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

function isGbAgentInvocation(payload) {
  const skillName =
    payload?.tool_input?.skill ??
    payload?.toolInput?.skill ??
    payload?.skill ??
    "";
  if (typeof skillName === "string" && /(^|:)gb-agent$/i.test(skillName.trim())) {
    return true;
  }

  const promptText =
    payload?.prompt ??
    payload?.user_prompt ??
    payload?.userPrompt ??
    payload?.message ??
    "";
  if (
    typeof promptText === "string" &&
    /(?:^|[\s"'`(])(?:\/|\$)(?:gbstack:)?gb-agent(?=$|[\s"'`.,:;!?)])/i.test(
      promptText
    )
  ) {
    return true;
  }

  return false;
}

function resolveRepoRoot(cwd) {
  if (!cwd) return null;
  try {
    const out = execFileSync("git", ["-C", cwd, "rev-parse", "--show-toplevel"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return out.trim() || cwd;
  } catch {
    return cwd;
  }
}

function loadOrchestrateConfig(cwd) {
  const candidates = [];
  const repoRoot = resolveRepoRoot(cwd);
  if (repoRoot) {
    candidates.push(path.join(repoRoot, ".agents", "orchestrate.md"));
  }
  const homeDir = os.homedir();
  if (homeDir) {
    candidates.push(path.join(homeDir, ".agents", "orchestrate.md"));
  }

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, "utf8").trim();
        if (content) {
          return { filePath, content };
        }
      }
    } catch {
      // Ignore unreadable candidates and fall back to the next one.
    }
  }
  return null;
}

function buildContext(config) {
  const lines = [
    "<gb-agent-context>",
    "gb-agent hook active.",
    "Read skills/gb-agent/references/principles.md and skills/gb-agent/references/unslop.md first, run each pipeline step from skills/gb-agent/references/ in order, and never self-approve code or UI reviews.",
  ];

  if (config) {
    lines.push("", `Loaded role-model config from ${config.filePath}:`, "", config.content);
  } else {
    lines.push(
      "",
      "No orchestrate.md config found in repo or ~/.agents/. Using built-in defaults (bug-fix, perf-issue, ui-review: antigravity/gemini-4-neon @medium; other roles: inherit-parent). Run /setup-orchestrate to save defaults."
    );
  }

  lines.push("</gb-agent-context>");
  return lines.join("\n");
}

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
if (!isGbAgentInvocation(payload)) {
  emitSilent();
  process.exit(0);
}

const cwd =
  payload?.cwd ??
  process.env.CLAUDE_PROJECT_DIR ??
  process.cwd();
const hookEventName = payload?.hook_event_name ?? eventArg;
const config = loadOrchestrateConfig(cwd);
emitContext(buildContext(config), hookEventName);
