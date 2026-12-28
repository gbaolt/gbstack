import fs from "node:fs";
import { isDeepStrictEqual } from "node:util";

export const KINDS = ["run", "phase", "agent", "check", "human-wait", "ci-wait"];
export const PHASES = [
  "run",
  "triage",
  "plan",
  "implement",
  "verify",
  "pr",
  "review",
];
export const OUTCOMES = [
  "pass",
  "fail",
  "stale",
  "inconclusive",
  "not-applicable",
];
export const WORKFLOWS = ["current", "proposed"];

// The allowlists keep prompts, source text, and environment values out of the log.
const EVENT_FIELDS = [
  "runId",
  "taskClass",
  "phase",
  "owner",
  "start",
  "end",
  "outcome",
  "attempt",
  "spanId",
  "kind",
  "reason",
  "check",
  "run",
];
const CHECK_FIELDS = [
  "checkId",
  "owner",
  "revision",
  "inputDigest",
  "command",
  "outcome",
  "evidencePath",
];
const RUN_FIELDS = [
  "workflow",
  "workflowRevision",
  "taskDigest",
  "environment",
  "environmentDrift",
];
const ENVIRONMENT_FIELDS = ["node", "platform", "arch", "harness"];

const MAX_TEXT_LENGTH = 300;
const REVISION = /^[0-9a-f]{40}$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
// Covers POSIX (A=1), cmd (set "A=1"), and PowerShell ($env:A = 1, ${env:A} = 1).
const ENVIRONMENT_ASSIGNMENT =
  /(^|[\s;&|"'`({])(\$env:|\$\{env:)?[A-Za-z_]\w*\}?\s*\+?=/i;

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isText(value) {
  return (
    typeof value === "string" &&
    value.trim() !== "" &&
    value.length <= MAX_TEXT_LENGTH &&
    !/[\r\n]/.test(value)
  );
}

function isRevision(value) {
  return typeof value === "string" && REVISION.test(value);
}

function isDigest(value) {
  return typeof value === "string" && DIGEST.test(value);
}

function isTimestamp(value) {
  return (
    typeof value === "string" &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value
  );
}

function unknownFields(value, allowed, label) {
  return Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map((key) => `${label} has the unknown field "${key}"`);
}

function checkIssues(event) {
  const { check } = event;
  if (!isObject(check)) return ["a check event needs a check object"];

  const issues = unknownFields(check, CHECK_FIELDS, "check");
  if (!isText(check.checkId)) issues.push("check.checkId must be one line of text");
  if (!isRevision(check.revision)) issues.push("check.revision must be a full commit SHA");
  if (!isDigest(check.inputDigest)) issues.push("check.inputDigest must be a sha256 digest");
  if (!isText(check.command)) {
    issues.push("check.command must be one line of text");
  } else if (ENVIRONMENT_ASSIGNMENT.test(check.command)) {
    issues.push("check.command must not assign environment variables");
  }
  if (check.owner !== event.owner) issues.push("check.owner must match owner");
  if (check.outcome !== event.outcome) issues.push("check.outcome must match outcome");
  if (["pass", "fail"].includes(check.outcome) || check.evidencePath !== null) {
    if (!isText(check.evidencePath)) {
      issues.push("check.evidencePath must name the evidence for a pass or a fail");
    }
  }
  return issues;
}

function runIssues(event) {
  const { run } = event;
  if (!isObject(run)) return ["a run event needs a run object"];

  const issues = unknownFields(run, RUN_FIELDS, "run");
  if (!WORKFLOWS.includes(run.workflow)) {
    issues.push(`run.workflow must be one of ${WORKFLOWS.join(", ")}`);
  }
  if (!isRevision(run.workflowRevision)) {
    issues.push("run.workflowRevision must be a full commit SHA");
  }
  if (!isDigest(run.taskDigest)) issues.push("run.taskDigest must be a sha256 digest");
  if (!isObject(run.environment)) {
    issues.push("run.environment must be an object");
  } else {
    issues.push(...unknownFields(run.environment, ENVIRONMENT_FIELDS, "run.environment"));
    for (const field of ENVIRONMENT_FIELDS) {
      if (!isText(run.environment[field])) {
        issues.push(`run.environment.${field} must be one line of text`);
      }
    }
  }
  if (
    !Array.isArray(run.environmentDrift) ||
    !run.environmentDrift.every((field) => ENVIRONMENT_FIELDS.includes(field))
  ) {
    issues.push("run.environmentDrift must list environment fields");
  }
  return issues;
}

export function eventIssues(event) {
  if (!isObject(event)) return ["the record must be an object"];

  const issues = unknownFields(event, EVENT_FIELDS, "event");
  for (const field of ["runId", "taskClass", "owner", "spanId"]) {
    if (!isText(event[field])) issues.push(`${field} must be one line of text`);
  }
  if (!KINDS.includes(event.kind)) issues.push(`kind must be one of ${KINDS.join(", ")}`);
  if (!PHASES.includes(event.phase)) issues.push(`phase must be one of ${PHASES.join(", ")}`);
  if ((event.kind === "run") !== (event.phase === "run")) {
    issues.push('kind "run" and phase "run" must appear together');
  }
  if (!Number.isInteger(event.attempt) || event.attempt < 1) {
    issues.push("attempt must be a positive integer");
  }

  if (!isTimestamp(event.start)) issues.push("start must be an ISO 8601 UTC timestamp");
  if (event.end === null) {
    if (event.outcome !== null) issues.push("an open event must have a null outcome");
  } else {
    if (!isTimestamp(event.end)) {
      issues.push("end must be null or an ISO 8601 UTC timestamp");
    } else if (Date.parse(event.end) < Date.parse(event.start)) {
      issues.push("end must not be earlier than start");
    }
    if (!OUTCOMES.includes(event.outcome)) {
      issues.push(`outcome must be one of ${OUTCOMES.join(", ")}`);
    }
  }
  if (event.reason !== undefined && !isText(event.reason)) {
    issues.push("reason must be one line of text");
  }
  if (event.outcome === "not-applicable" && event.reason === undefined) {
    issues.push("a not-applicable outcome needs a reason");
  }

  if (event.kind === "check") issues.push(...checkIssues(event));
  else if (event.check !== undefined) issues.push("only a check event can have a check object");
  if (event.kind === "run") issues.push(...runIssues(event));
  else if (event.run !== undefined) issues.push("only a run event can have a run object");
  return issues;
}

function startFields({ end, outcome, reason, check, ...fields }) {
  return { ...fields, check: check && { ...check, outcome: null, evidencePath: null } };
}

// An end line repeats its whole start record, so the closed record replaces the open one.
export function parseLog(text) {
  const spans = new Map();
  const problems = [];

  text.split(/\r?\n/).forEach((line, index) => {
    if (line.trim() === "") return;
    const lineNumber = index + 1;

    let event;
    try {
      event = JSON.parse(line);
    } catch {
      problems.push({ line: lineNumber, message: "the line is not valid JSON" });
      return;
    }

    const issues = eventIssues(event);
    if (issues.length > 0) {
      problems.push({ line: lineNumber, message: issues.join("; ") });
      return;
    }

    const earlier = spans.get(event.spanId);
    if (earlier && (earlier.end !== null || event.end === null)) {
      problems.push({ line: lineNumber, message: `span ${event.spanId} is recorded twice` });
      return;
    }
    if (earlier && !isDeepStrictEqual(startFields(earlier), startFields(event))) {
      problems.push({ line: lineNumber, message: `span ${event.spanId} does not match its start` });
      return;
    }
    spans.set(event.spanId, event);
  });

  return { events: [...spans.values()], problems };
}

export function readLog(logPath) {
  return parseLog(fs.readFileSync(logPath, "utf8"));
}
