import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { classify } from "../../skills/setup-formal-verify/templates/tlc/tool.mjs";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(TEST_DIR, "fixtures", "job-retry");
const TEMPLATES = path.resolve(TEST_DIR, "../../skills/setup-formal-verify/templates");
const BROKEN_SOURCE = fs.readFileSync(path.join(FIXTURE, "broken", "job-queue.mjs"), "utf8");
const SOURCE = "src/job-queue.mjs";
const CODE_AREA = "job-retry";
const MODEL_AREA = "job-retry-model";
const TLC_JAR = process.env.TLA2TOOLS_JAR && path.resolve(process.env.TLA2TOOLS_JAR);
const EXIT_CODES = { pass: 0, fail: 1, stale: 2, inconclusive: 2 };

/** Commits the safe source, then installs both formal skills with that commit as syncCommit. */
function makeProject(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gbstack-formal-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: "pipe" }).trim();
  const file = (relativePath) => path.join(root, relativePath);
  const skillFile = (area, relativePath) => file(`.agents/skills/${area}/${relativePath}`);
  const commitAll = () => {
    git("add", "-A");
    git("commit", "-qm", "test commit");
  };
  const editCoverage = (area, edit) => {
    const coveragePath = skillFile(area, "coverage.json");
    const coverage = JSON.parse(fs.readFileSync(coveragePath, "utf8"));
    edit(coverage);
    fs.writeFileSync(coveragePath, JSON.stringify(coverage));
  };

  git("init", "-q");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.com");
  git("config", "commit.gpgsign", "false");
  git("config", "core.autocrlf", "false");

  fs.cpSync(path.join(FIXTURE, "src"), file("src"), { recursive: true });
  commitAll();
  const syncCommit = git("rev-parse", "HEAD");

  fs.cpSync(path.join(FIXTURE, "skills"), file(".agents/skills"), { recursive: true });
  fs.cpSync(path.join(TEMPLATES, "tlc"), skillFile(MODEL_AREA, "scripts"), { recursive: true });
  for (const area of [CODE_AREA, MODEL_AREA]) {
    fs.copyFileSync(path.join(TEMPLATES, "check.mjs"), skillFile(area, "scripts/check.mjs"));
    editCoverage(area, (coverage) => (coverage.syncCommit = syncCommit));
  }
  commitAll();

  const check = (area, { env = {}, evidenceDir = file("evidence") } = {}) => {
    const run = spawnSync(
      process.execPath,
      [skillFile(area, "scripts/check.mjs"), "--evidence-dir", evidenceDir],
      { cwd: root, encoding: "utf8", env: { ...process.env, ...env } },
    );
    const result = JSON.parse(run.stdout);
    assert.equal(run.status, EXIT_CODES[result.outcome], `exit code for ${result.outcome}`);
    return result;
  };

  return { git, file, skillFile, commitAll, editCoverage, check, syncCommit };
}

test("the safe queue passes and reports a complete check result", (t) => {
  const project = makeProject(t);
  const result = project.check(CODE_AREA);

  assert.equal(result.outcome, "pass", result.reason);
  assert.equal(result.checkId, "formal:job-retry");
  assert.equal(result.owner, "lead");
  assert.equal(result.revision, project.git("rev-parse", "HEAD"));
  assert.match(result.inputDigest, /^[0-9a-f]{64}$/);
  assert.equal(result.command, "node .agents/skills/job-retry/scripts/check.mjs");
  assert.match(fs.readFileSync(result.evidencePath, "utf8"), /^EXPLORED all/);
});

test("breaking the real queue exposes duplicate processing, and restoring it passes again", (t) => {
  const project = makeProject(t);
  const before = project.check(CODE_AREA);

  fs.writeFileSync(project.file(SOURCE), BROKEN_SOURCE);
  const broken = project.check(CODE_AREA);
  assert.equal(broken.outcome, "fail", broken.reason);
  assert.match(broken.reason, /two workers processed the same job/);
  assert.notEqual(broken.inputDigest, before.inputDigest);
  assert.equal(fs.readFileSync(broken.evidencePath, "utf8").match(/handleJob succeeds/g).length, 2);

  project.git("checkout", "--", SOURCE);
  const restored = project.check(CODE_AREA);
  assert.equal(restored.outcome, "pass", restored.reason);
  assert.equal(restored.inputDigest, before.inputDigest);
});

test("a separate model reports stale when the real queue breaks", (t) => {
  const project = makeProject(t);
  fs.writeFileSync(project.file(SOURCE), BROKEN_SOURCE);

  const result = project.check(MODEL_AREA);
  assert.equal(result.outcome, "stale");
  assert.match(result.reason, /src\/job-queue\.mjs/);
});

test("a committed change to covered code is stale even when the tool passes", (t) => {
  const project = makeProject(t);
  fs.appendFileSync(project.file(SOURCE), "\n// A later edit.\n");
  project.commitAll();

  for (const area of [CODE_AREA, MODEL_AREA]) {
    const result = project.check(area);
    assert.equal(result.outcome, "stale", `${area}: ${result.reason}`);
  }
});

test("a change that Git index flags hide is still stale", (t) => {
  for (const flag of ["--assume-unchanged", "--skip-worktree"]) {
    const project = makeProject(t);
    project.git("update-index", flag, SOURCE);
    fs.writeFileSync(project.file(SOURCE), BROKEN_SOURCE);
    assert.equal(project.git("status", "--porcelain"), "");
    assert.equal(project.check(MODEL_AREA).outcome, "stale", flag);
  }
});

test("a directory in sourcePaths is stale", (t) => {
  const project = makeProject(t);
  project.editCoverage(MODEL_AREA, (coverage) => (coverage.sourcePaths = ["src"]));
  assert.equal(project.check(MODEL_AREA).outcome, "stale");
});

test("a model configuration that drops the promised property is inconclusive", (t) => {
  const project = makeProject(t);
  const config = project.skillFile(MODEL_AREA, "model/JobRetry.cfg");
  const source = fs.readFileSync(config, "utf8");
  const replacements = {
    "\\* \u2028INVARIANT ProcessedAtMostOnce": /printable ASCII/,
    "\\* comment\rCONSTRAINT\nProcessedAtMostOnce": /printable ASCII/,
    "CONSTANT Label = INVARIANT ProcessedAtMostOnce = 1": /= is not a property name/,
    "PROPERTY ProcessedAtMostOnce": /does not enable INVARIANT ProcessedAtMostOnce/,
    "CONSTRAINT ProcessedAtMostOnce": /does not enable INVARIANT ProcessedAtMostOnce/,
    "\\* ProcessedAtMostOnce": /does not enable INVARIANT ProcessedAtMostOnce/,
    'CONSTANT Label = "check INVARIANT ProcessedAtMostOnce here"': /does not enable INVARIANT ProcessedAtMostOnce/,
    "(* INVARIANT ProcessedAtMostOnce *)": /must use/,
  };

  for (const [replacement, reason] of Object.entries(replacements)) {
    fs.writeFileSync(config, source.replace("ProcessedAtMostOnce", replacement));
    const result = project.check(MODEL_AREA);
    assert.equal(result.outcome, "inconclusive", replacement);
    assert.match(result.reason, reason);
  }
});

test("an evidence directory inside the skill is rejected", (t) => {
  const project = makeProject(t);
  const tools = project.skillFile(CODE_AREA, ".tools");
  const link = project.file("linked-evidence");
  fs.mkdirSync(tools);
  fs.symlinkSync(tools, link, "junction");

  for (const evidenceDir of [project.skillFile(CODE_AREA, "evidence"), link]) {
    const result = project.check(CODE_AREA, { evidenceDir });
    assert.equal(result.outcome, "inconclusive", evidenceDir);
    assert.match(result.reason, /outside the skill directory/);
  }
});

test("a deleted source file or an unknown syncCommit is stale", (t) => {
  const project = makeProject(t);
  project.editCoverage(MODEL_AREA, (coverage) => (coverage.syncCommit = "0".repeat(40)));
  assert.equal(project.check(MODEL_AREA).outcome, "stale");

  project.editCoverage(MODEL_AREA, (coverage) => (coverage.syncCommit = project.syncCommit));
  fs.rmSync(project.file(SOURCE));
  assert.equal(project.check(MODEL_AREA).outcome, "stale");
});

test("a missing or unpinned solver is inconclusive", (t) => {
  const project = makeProject(t);
  const missing = project.check(MODEL_AREA, { env: { TLA2TOOLS_JAR: project.file("absent.jar") } });
  assert.equal(missing.outcome, "inconclusive");
  assert.match(missing.reason, /not installed/);

  fs.writeFileSync(project.file("other.jar"), "not the pinned jar");
  const unpinned = project.check(MODEL_AREA, { env: { TLA2TOOLS_JAR: project.file("other.jar") } });
  assert.equal(unpinned.outcome, "inconclusive");
  assert.match(unpinned.reason, /not the pinned/);
});

test("a missing executable is inconclusive", (t) => {
  const project = makeProject(t);
  const adapter = project.skillFile(CODE_AREA, "scripts/tool.mjs");
  const source = fs.readFileSync(adapter, "utf8");
  fs.writeFileSync(adapter, source.replace("command: process.execPath", 'command: "gbstack-absent-tool"'));

  const result = project.check(CODE_AREA);
  assert.equal(result.outcome, "inconclusive");
  assert.match(result.reason, /gbstack-absent-tool is not installed/);
});

test("an exhausted search budget is inconclusive", (t) => {
  const project = makeProject(t);
  project.editCoverage(CODE_AREA, (coverage) => (coverage.bounds.maxSchedules = 1));
  const schedules = project.check(CODE_AREA);
  assert.equal(schedules.outcome, "inconclusive");
  assert.match(schedules.reason, /search budget ran out/);

  fs.writeFileSync(project.skillFile(CODE_AREA, "scripts/explore.mjs"), "setInterval(() => {}, 1000);\n");
  project.editCoverage(CODE_AREA, (coverage) => (coverage.bounds.timeBudgetSeconds = 1));
  const time = project.check(CODE_AREA);
  assert.equal(time.outcome, "inconclusive");
  assert.match(time.reason, /exhausted its budget of 1 seconds/);
});

test("a draft can fail but cannot pass", (t) => {
  const project = makeProject(t);
  project.editCoverage(CODE_AREA, (coverage) => (coverage.status = "draft"));
  const safe = project.check(CODE_AREA);
  assert.equal(safe.outcome, "inconclusive");
  assert.match(safe.reason, /the tool passed, but this skill is still a draft/);

  fs.writeFileSync(project.file(SOURCE), BROKEN_SOURCE);
  assert.equal(project.check(CODE_AREA).outcome, "fail");
});

test("an invalid coverage record is inconclusive", (t) => {
  const project = makeProject(t);
  const invalidEdits = {
    syncCommit: (coverage) => (coverage.syncCommit = "HEAD"),
    sourcePaths: (coverage) => (coverage.sourcePaths = ["../src/job-queue.mjs"]),
    assumptions: (coverage) => (coverage.assumptions = []),
    method: (coverage) => (coverage.method = "proof"),
    timeBudgetSeconds: (coverage) => delete coverage.bounds.timeBudgetSeconds,
  };
  const valid = fs.readFileSync(project.skillFile(CODE_AREA, "coverage.json"));

  for (const [field, edit] of Object.entries(invalidEdits)) {
    project.editCoverage(CODE_AREA, edit);
    const result = project.check(CODE_AREA);
    assert.equal(result.outcome, "inconclusive", field);
    assert.match(result.reason, new RegExp(`coverage\\.json is invalid.*${field}`));
    fs.writeFileSync(project.skillFile(CODE_AREA, "coverage.json"), valid);
  }
});

test("TLC output passes only after a completed, non-empty search", () => {
  const completed = "Model checking completed. No error has been found.\n";
  const stats = (distinct, queued) =>
    `9 states generated, ${distinct} distinct states found, ${queued} states left on queue.\n`;
  const outcome = (exitCode, output) => classify({ exitCode, output }).outcome;

  assert.equal(outcome(0, completed + stats(5, 0)), "pass");
  assert.equal(outcome(0, completed + stats(5, 10)), "inconclusive");
  assert.equal(outcome(0, completed + stats(0, 0)), "inconclusive");
  assert.equal(outcome(0, stats(5, 0)), "inconclusive");
  assert.equal(outcome(0, ""), "inconclusive");
  assert.equal(outcome(12, ""), "fail");
  assert.equal(outcome(150, ""), "inconclusive");
  assert.equal(outcome(255, ""), "inconclusive");
});

test(
  "TLC accepts the atomic claim and rejects the claim that writes without comparing",
  { skip: TLC_JAR ? false : "set TLA2TOOLS_JAR to the pinned jar to run TLC" },
  (t) => {
    const project = makeProject(t);
    const env = { TLA2TOOLS_JAR: TLC_JAR };
    const safe = project.check(MODEL_AREA, { env });
    assert.equal(safe.outcome, "pass", safe.reason);

    const config = project.skillFile(MODEL_AREA, "model/JobRetry.cfg");
    fs.writeFileSync(config, fs.readFileSync(config, "utf8").replace("AtomicClaim = TRUE", "AtomicClaim = FALSE"));
    const broken = project.check(MODEL_AREA, { env });
    assert.equal(broken.outcome, "fail", broken.reason);
    assert.match(fs.readFileSync(broken.evidencePath, "utf8"), /Invariant ProcessedAtMostOnce is violated/);
  },
);
