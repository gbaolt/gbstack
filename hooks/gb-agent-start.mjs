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

const CONTEXT = [
  "<gb-agent-context>",
  "gb-agent hook active.",
  "Read skills/engineering-principles/SKILL.md and skills/gb-agent/references/unslop.md first.",
  "Then follow skills/gb-agent/SKILL.md. You own every pipeline step unless your prompt says to work as a spawned gb-agent. Run the steps from skills/gb-agent/references/ in order, skip the ones the task shape doesn't need, and never self-approve code or UI reviews.",
  "</gb-agent-context>",
].join("\n");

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

const hookEventName = payload?.hook_event_name ?? eventArg;
emitContext(CONTEXT, hookEventName);
