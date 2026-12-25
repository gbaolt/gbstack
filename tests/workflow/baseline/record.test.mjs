import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const BASELINE_DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT_DIR = path.resolve(BASELINE_DIR, "../../../scripts/workflow");
const manifest = JSON.parse(
  fs.readFileSync(path.join(BASELINE_DIR, "tasks.json"), "utf8")
);
const DIGEST = `sha256:${"b".repeat(64)}`;

function runScript(script, args, cwd) {
  return spawnSync(process.execPath, [path.join(SCRIPT_DIR, script), ...args], {
    encoding: "utf8",
    cwd,
  });
}

function record(...args) {
  const result = runScript("record.mjs", args);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function assertRejected(args, message) {
  const result = runScript("record.mjs", args);
  assert.equal(result.status, 2, result.stdout);
  assert.match(result.stderr, message);
}

function withTempDir(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "workflow-baseline-"));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function beginArgs(log, revision = manifest.baselineRevision) {
  return [
    "begin", "--log", log, "--task", "retry-race", "--workflow", "current",
    "--revision", revision, "--harness", "test 1.0", "--at", "2026-01-01T00:00:00Z",
  ];
}

function checkArgs(log, runId, checkId) {
  return [
    "start", "--log", log, "--run", runId, "--kind", "check", "--phase", "verify",
    "--owner", "lead", "--check-id", checkId, "--revision", manifest.baselineRevision,
    "--input-digest", DIGEST, "--command", "node --test", "--at", "2026-01-01T00:00:00Z",
  ];
}

test("the commands record a run that the summary command reads", () => {
  withTempDir((dir) => {
    const log = path.join(dir, "runs", "baseline.jsonl");
    const run = record(...beginArgs(log));
    const lint = record(...checkArgs(log, run.runId, "lint"));
    const unit = record(...checkArgs(log, run.runId, "unit"));
    record("end", "--log", log, "--span", lint.spanId, "--outcome", "pass",
      "--evidence", "evidence/lint.log", "--at", "2026-01-01T00:00:03Z");
    record("end", "--log", log, "--span", unit.spanId, "--outcome", "fail",
      "--evidence", "evidence/unit.log", "--at", "2026-01-01T00:00:05Z");

    const open = runScript("summarize.mjs", [log]);
    assert.equal(open.status, 1, open.stderr);
    assert.equal(JSON.parse(open.stdout).runs[0].missingEnds[0].spanId, run.spanId);

    record("end", "--log", log, "--span", run.spanId, "--outcome", "fail",
      "--at", "2026-01-01T00:00:06Z");
    const closed = runScript("summarize.mjs", [log]);
    assert.equal(closed.status, 0, closed.stderr);
    const [summary] = JSON.parse(closed.stdout).runs;
    assert.equal(summary.taskClass, "retry-race");
    assert.equal(summary.outcome, "fail");
    assert.equal(summary.elapsedMs, 5000);
    assert.equal(summary.wallMs, 6000);
    assert.match(summary.taskDigest, /^sha256:[0-9a-f]{64}$/);
  });
});

test("the recorder rejects invalid input and leaves the log unchanged", () => {
  withTempDir((dir) => {
    const log = path.join(dir, "baseline.jsonl");
    assertRejected(beginArgs(log, "a".repeat(40)), /frozen at/);
    assert.equal(fs.existsSync(log), false);

    const { runId } = record(...beginArgs(log));
    const { spanId } = record(...checkArgs(log, runId, "unit"));
    const before = fs.readFileSync(log, "utf8");
    assertRejected(checkArgs(log, "no-such-run", "unit"), /not in the log/);
    assertRejected(
      ["end", "--log", log, "--span", spanId, "--outcome", "not-applicable"],
      /needs a reason/
    );
    assertRejected(
      ["end", "--log", log, "--span", spanId, "--outcome", "pass"],
      /evidencePath/
    );
    assert.equal(fs.readFileSync(log, "utf8"), before);
  });
});

test("an event recorded after a partial line is kept", () => {
  withTempDir((dir) => {
    const log = path.join(dir, "baseline.jsonl");
    const { spanId } = record(...beginArgs(log));
    fs.appendFileSync(log, '{"runId":');
    record("end", "--log", log, "--span", spanId, "--outcome", "pass");

    const result = runScript("summarize.mjs", [log]);
    assert.equal(result.status, 1, result.stderr);
    const { runs, problems } = JSON.parse(result.stdout);
    assert.equal(runs[0].outcome, "pass");
    assert.deepEqual(problems.map(({ line }) => line), [2]);
  });
});

test("a span cannot end twice", () => {
  withTempDir((dir) => {
    const log = path.join(dir, "baseline.jsonl");
    const { spanId } = record(...beginArgs(log));
    const endArgs = ["end", "--log", log, "--span", spanId, "--outcome", "pass"];
    record(...endArgs);
    assertRejected(endArgs, /already ended/);
  });
});

test("the digest changes with file content and file name", () => {
  withTempDir((dir) => {
    const input = path.join(dir, "input");
    fs.mkdirSync(input);
    const digest = () => {
      const result = runScript("record.mjs", ["digest", "input"], dir);
      assert.equal(result.status, 0, result.stderr);
      return JSON.parse(result.stdout).inputDigest;
    };
    fs.writeFileSync(path.join(input, "a.txt"), "one");
    const first = digest();
    assert.equal(digest(), first);
    fs.writeFileSync(path.join(input, "a.txt"), "two");
    const edited = digest();
    assert.notEqual(edited, first);
    fs.renameSync(path.join(input, "a.txt"), path.join(input, "b.txt"));
    assert.notEqual(digest(), edited);
  });
});

test("every task has a workspace, an acceptance script, and a test per expected defect", () => {
  for (const { id, expectedDefects } of manifest.tasks) {
    const taskDir = path.join(BASELINE_DIR, "tasks", id);
    assert.ok(fs.statSync(path.join(taskDir, "workspace")).isDirectory(), id);
    const acceptance = fs.readFileSync(path.join(taskDir, "acceptance.mjs"), "utf8");
    assert.ok(expectedDefects.length > 0, id);
    for (const defect of expectedDefects) {
      assert.ok(acceptance.includes(`test("${defect.id}: `), `${id}: ${defect.id}`);
    }
  }
});
