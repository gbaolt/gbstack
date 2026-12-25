#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { digestPaths } from "./digest.mjs";
import { eventIssues, readLog } from "./run-events.mjs";

const BASELINE_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../tests/workflow/baseline"
);

const USAGE = `Usage:
  record.mjs begin  --log <file> --task <id> --workflow <current|proposed> --revision <sha> --harness <name and version> [--owner <name>] [--at <time>]
  record.mjs start  --log <file> --run <runId> --kind <phase|agent|check|human-wait|ci-wait> --phase <phase> --owner <name> [--attempt <n>] [--at <time>]
                    For --kind check, add: --check-id <id> --revision <sha> --input-digest <digest> --command <command>
  record.mjs end    --log <file> --span <spanId> --outcome <outcome> [--evidence <path>] [--reason <text>] [--at <time>]
  record.mjs digest <path>...`;

function parseOptions(args, required, optional = []) {
  const names = [...required, ...optional];
  const { values } = parseArgs({
    args,
    options: Object.fromEntries(names.map((name) => [name, { type: "string" }])),
  });
  const missing = required.filter((name) => values[name] === undefined);
  if (missing.length > 0) {
    throw new Error(`missing ${missing.map((name) => `--${name}`).join(", ")}`);
  }
  return values;
}

function timestamp(at) {
  const time = at === undefined ? new Date() : new Date(at);
  if (Number.isNaN(time.getTime())) throw new Error(`--at is not a valid time: ${at}`);
  return time.toISOString();
}

// An interrupted write can leave a partial last line. A new line keeps the next event separate.
function endsMidLine(logPath) {
  if (!fs.existsSync(logPath)) return false;
  const content = fs.readFileSync(logPath, "utf8");
  return content !== "" && !content.endsWith("\n");
}

function append(logPath, event) {
  const issues = eventIssues(event);
  if (issues.length > 0) throw new Error(issues.join("; "));
  fs.mkdirSync(path.dirname(path.resolve(logPath)), { recursive: true });
  const separator = endsMidLine(logPath) ? "\n" : "";
  fs.appendFileSync(logPath, `${separator}${JSON.stringify(event)}\n`, "utf8");
}

function begin(args) {
  const options = parseOptions(
    args,
    ["log", "task", "workflow", "revision", "harness"],
    ["owner", "at"]
  );
  const manifest = JSON.parse(
    fs.readFileSync(path.join(BASELINE_DIR, "tasks.json"), "utf8")
  );
  const task = manifest.tasks.find(({ id }) => id === options.task);
  if (!task) {
    throw new Error(
      `unknown task "${options.task}". Known tasks: ${manifest.tasks.map(({ id }) => id).join(", ")}`
    );
  }
  if (options.workflow === "current" && options.revision !== manifest.baselineRevision) {
    throw new Error(`the current workflow is frozen at ${manifest.baselineRevision}`);
  }

  const environment = {
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    harness: options.harness,
  };
  const event = {
    runId: `${task.id}-${randomUUID()}`,
    taskClass: task.taskClass,
    phase: "run",
    owner: options.owner ?? "observer",
    start: timestamp(options.at),
    end: null,
    outcome: null,
    attempt: 1,
    spanId: randomUUID(),
    kind: "run",
    run: {
      workflow: options.workflow,
      workflowRevision: options.revision,
      taskDigest: digestPaths(BASELINE_DIR, ["tasks.json", "tasks"]),
      environment,
      environmentDrift: Object.keys(manifest.environment).filter(
        (field) => manifest.environment[field] !== environment[field]
      ),
    },
  };
  append(options.log, event);
  return { runId: event.runId, spanId: event.spanId };
}

function start(args) {
  const checkOptions = ["check-id", "revision", "input-digest", "command"];
  const options = parseOptions(
    args,
    ["log", "run", "kind", "phase", "owner"],
    ["attempt", "at", ...checkOptions]
  );
  if (options.kind === "run") throw new Error("use begin to start a run");
  if (options.kind !== "check") {
    const extra = checkOptions.filter((name) => options[name] !== undefined);
    if (extra.length > 0) {
      throw new Error(`${extra.map((name) => `--${name}`).join(", ")} needs --kind check`);
    }
  }

  const run = readLog(options.log).events.find(
    ({ kind, runId }) => kind === "run" && runId === options.run
  );
  if (!run) throw new Error(`run ${options.run} is not in the log`);
  if (run.end !== null) throw new Error(`run ${options.run} has already ended`);

  const event = {
    runId: run.runId,
    taskClass: run.taskClass,
    phase: options.phase,
    owner: options.owner,
    start: timestamp(options.at),
    end: null,
    outcome: null,
    attempt: Number(options.attempt ?? 1),
    spanId: randomUUID(),
    kind: options.kind,
  };
  if (event.kind === "check") {
    event.check = {
      checkId: options["check-id"],
      owner: event.owner,
      revision: options.revision,
      inputDigest: options["input-digest"],
      command: options.command,
      outcome: null,
      evidencePath: null,
    };
  }
  append(options.log, event);
  return { spanId: event.spanId };
}

function end(args) {
  const options = parseOptions(
    args,
    ["log", "span", "outcome"],
    ["evidence", "reason", "at"]
  );
  const open = readLog(options.log).events.find(({ spanId }) => spanId === options.span);
  if (!open) throw new Error(`span ${options.span} is not in the log`);
  if (open.end !== null) throw new Error(`span ${options.span} has already ended`);
  if (options.evidence !== undefined && open.kind !== "check") {
    throw new Error("--evidence needs a check span");
  }

  const event = { ...open, end: timestamp(options.at), outcome: options.outcome };
  if (options.reason !== undefined) event.reason = options.reason;
  if (open.kind === "check") {
    event.check = {
      ...open.check,
      outcome: options.outcome,
      evidencePath: options.evidence ?? null,
    };
  }
  append(options.log, event);
  return { spanId: event.spanId, outcome: event.outcome };
}

function digest(args) {
  const { positionals } = parseArgs({ args, options: {}, allowPositionals: true });
  if (positionals.length === 0) throw new Error("digest needs at least one path");
  return { inputDigest: digestPaths(process.cwd(), positionals) };
}

const COMMANDS = new Map(Object.entries({ begin, start, end, digest }));

try {
  const [name, ...args] = process.argv.slice(2);
  const command = COMMANDS.get(name);
  if (!command) throw new Error(USAGE);
  console.log(JSON.stringify(command(args)));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
