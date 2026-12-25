import assert from "node:assert/strict";
import test from "node:test";
import { parseLog } from "../../../scripts/workflow/run-events.mjs";
import { summarize } from "../../../scripts/workflow/summary.mjs";

const REVISION = "a".repeat(40);
const DIGEST = `sha256:${"b".repeat(64)}`;

let nextSpan = 0;

function at(seconds) {
  return seconds === null ? null : new Date(Date.UTC(2026, 0, 1, 0, 0, seconds)).toISOString();
}

function span(kind, startSecond, endSecond, fields = {}) {
  nextSpan += 1;
  return {
    runId: "run-1",
    taskClass: "retry-race",
    phase: "verify",
    owner: "lead",
    start: at(startSecond),
    end: at(endSecond),
    outcome: endSecond === null ? null : "pass",
    attempt: 1,
    spanId: `span-${nextSpan}`,
    kind,
    ...fields,
  };
}

function runSpan(startSecond, endSecond, fields = {}) {
  return span("run", startSecond, endSecond, {
    phase: "run",
    owner: "observer",
    run: {
      workflow: "current",
      workflowRevision: REVISION,
      taskDigest: DIGEST,
      environment: { node: "v1", platform: "test", arch: "test", harness: "test" },
      environmentDrift: [],
    },
    ...fields,
  });
}

function checkSpan(startSecond, endSecond, checkFields = {}, fields = {}) {
  const event = span("check", startSecond, endSecond, fields);
  event.check = {
    checkId: "unit",
    owner: event.owner,
    revision: REVISION,
    inputDigest: DIGEST,
    command: "node --test",
    outcome: event.outcome,
    evidencePath: event.end === null ? null : "evidence/unit.log",
    ...checkFields,
  };
  return event;
}

function toLog(events) {
  return events.map((event) => `${JSON.stringify(event)}\n`).join("");
}

function summarizeEvents(...events) {
  const summary = summarize(parseLog(toLog(events)));
  assert.deepEqual(summary.problems, []);
  return summary.runs;
}

test("concurrent checks of three and five seconds add five seconds of elapsed time", () => {
  const [run] = summarizeEvents(
    runSpan(0, 10),
    checkSpan(0, 3, { checkId: "lint" }),
    checkSpan(0, 5, { checkId: "unit" })
  );
  assert.equal(run.elapsedMs, 5000);
  assert.equal(run.overlapMs.check, 3000);
  assert.equal(run.wallMs, 10000);
  assert.equal(run.complete, true);
});

test("elapsed time leaves out gaps between spans", () => {
  const [run] = summarizeEvents(runSpan(0, 10), checkSpan(0, 2), checkSpan(6, 9));
  assert.equal(run.elapsedMs, 5000);
  assert.equal(run.overlapMs.check, 0);
});

test("human wait and CI wait are reported separately", () => {
  const [run] = summarizeEvents(
    runSpan(0, 20),
    span("human-wait", 0, 4, { phase: "plan" }),
    span("ci-wait", 10, 17, { phase: "pr" })
  );
  assert.equal(run.humanWaitMs, 4000);
  assert.equal(run.ciWaitMs, 7000);
  assert.equal(run.elapsedMs, 11000);
});

test("a missing end is flagged and adds no time", () => {
  const open = checkSpan(2, null);
  const [run] = summarizeEvents(runSpan(0, 10), checkSpan(0, 1), open);
  assert.equal(run.complete, false);
  assert.equal(run.elapsedMs, 1000);
  assert.deepEqual(
    run.missingEnds.map(({ spanId, checkId }) => ({ spanId, checkId })),
    [{ spanId: open.spanId, checkId: "unit" }]
  );
});

test("a run that never ended stays visible", () => {
  const [run] = summarizeEvents(runSpan(0, null), checkSpan(0, 1));
  assert.equal(run.outcome, null);
  assert.equal(run.wallMs, null);
  assert.equal(run.complete, false);
});

test("a failed run stays visible beside a passing run", () => {
  const failed = runSpan(0, 5, { runId: "run-failed", outcome: "fail" });
  const passed = runSpan(0, 5, { runId: "run-passed" });
  const runs = summarizeEvents(failed, passed);
  assert.deepEqual(
    runs.map(({ runId, outcome, failures }) => [runId, outcome, failures.length]),
    [
      ["run-failed", "fail", 1],
      ["run-passed", "pass", 0],
    ]
  );
});

test("only checks with the same inputs count as repeated", () => {
  const otherDigest = `sha256:${"c".repeat(64)}`;
  const [run] = summarizeEvents(
    runSpan(0, 10),
    checkSpan(0, 1),
    checkSpan(1, 2, {}, { owner: "reviewer" }),
    checkSpan(2, 3, { inputDigest: otherDigest })
  );
  assert.equal(run.checkRuns, 3);
  assert.deepEqual(run.repeatedChecks, [
    { checkId: "unit", revision: REVISION, inputDigest: DIGEST, runs: 2 },
  ]);
});

test("agent starts, review rounds, and rework are counted", () => {
  const [run] = summarizeEvents(
    runSpan(0, 30),
    span("phase", 0, 5, { phase: "implement" }),
    span("phase", 5, 10, { phase: "review", outcome: "fail" }),
    span("agent", 5, 9, { phase: "review", owner: "correctness" }),
    span("agent", 6, 10, { phase: "review", owner: "quality" }),
    span("phase", 10, 14, { phase: "implement", attempt: 2 }),
    span("phase", 14, 16, { phase: "review", attempt: 2 })
  );
  assert.equal(run.agentStarts, 2);
  assert.equal(run.overlapMs.agent, 3000);
  assert.equal(run.reviewRounds, 2);
  assert.deepEqual(run.rework, { phases: 2, elapsedMs: 6000 });
  assert.equal(run.failures.length, 1);
});

test("an invalid line is reported and the valid lines are kept", () => {
  const log = `${toLog([runSpan(0, 5)])}{"runId":`;
  const { runs, problems } = summarize(parseLog(log));
  assert.equal(runs.length, 1);
  assert.deepEqual(problems.map(({ line }) => line), [2]);
});

test("the log rejects records that break the schema", () => {
  const invalid = [
    { ...span("phase", 0, 1), prompt: "text from the user" },
    { ...span("phase", 0, 1), outcome: "not-applicable" },
    span("phase", 2, 1),
    span("phase", 0, 1, { attempt: 0 }),
    checkSpan(0, 1, { command: "TOKEN=abc node --test" }),
    checkSpan(0, 1, { command: 'set "TOKEN=abc" && node --test' }),
    checkSpan(0, 1, { command: "$env:TOKEN   = 'abc'; node --test" }),
    checkSpan(0, 1, { command: "${env:TOKEN} = 'abc'; node --test" }),
    checkSpan(0, 1, { revision: [REVISION] }),
    checkSpan(0, 1, { inputDigest: [DIGEST] }),
    checkSpan(0, 1, { evidencePath: null }),
  ];
  for (const event of invalid) {
    const { events, problems } = parseLog(toLog([event]));
    assert.equal(events.length, 0, JSON.stringify(event));
    assert.equal(problems.length, 1, JSON.stringify(event));
  }
});

test("a check command can use options with values", () => {
  const event = checkSpan(0, 1, { command: "node --test --test-reporter=dot" });
  assert.deepEqual(parseLog(toLog([event])).problems, []);
});

test("an end that changes a start field is reported and the span stays open", () => {
  const open = checkSpan(0, null);
  const closed = {
    ...open,
    end: at(1),
    outcome: "pass",
    check: { ...open.check, outcome: "pass", evidencePath: "evidence/unit.log" },
  };
  const changes = [
    { attempt: 2 },
    { phase: "implement" },
    { check: { ...closed.check, inputDigest: `sha256:${"c".repeat(64)}` } },
  ];
  for (const change of changes) {
    const { events, problems } = parseLog(toLog([open, { ...closed, ...change }]));
    assert.deepEqual(events, [open]);
    assert.match(problems[0].message, /does not match its start/);
  }
  assert.deepEqual(parseLog(toLog([open, closed])), { events: [closed], problems: [] });
});

test("a second end for one span is reported", () => {
  const event = checkSpan(0, 1);
  const { events, problems } = parseLog(toLog([event, event]));
  assert.equal(events.length, 1);
  assert.match(problems[0].message, /recorded twice/);
});
