#!/usr/bin/env node
import fs from "node:fs";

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

  return null;
}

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
const mode = detectInvocation(payload);
if (!mode) {
  emitSilent();
  process.exit(0);
}

const hookEventName = payload?.hook_event_name ?? eventArg;
emitContext(CONTEXT_BY_MODE[mode], hookEventName);
