import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(TEST_DIR, "../../..");
const CANDIDATE = path.join(REPO_DIR, "skills/gb-review/scripts/candidate.mjs");
const RECORD = path.join(REPO_DIR, "scripts/workflow/record.mjs");
const SUMMARIZE = path.join(REPO_DIR, "scripts/workflow/summarize.mjs");
const FORMAL_CHECK = path.join(REPO_DIR, "skills/setup-formal-verify/templates/check.mjs");
const FIXTURES = path.join(TEST_DIR, "fixtures");
const BASELINE = JSON.parse(
  fs.readFileSync(path.join(REPO_DIR, "tests/workflow/baseline/tasks.json"), "utf8")
);
const NO_FORMAL = { requirement: "none", state: "not-applicable", reason: "No covered path changed." };

/** Makes a repository with an uncommitted edit, and a separate directory for evidence and manifests. */
function makeProject(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "gbstack-checks-"));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const root = path.join(base, "repo");
  const outside = path.join(base, "outside");
  fs.mkdirSync(root);
  fs.mkdirSync(outside);

  const git = (...args) =>
    execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: "pipe" }).trim();
  const write = (name, content) => {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), content);
  };
  const run = (script, ...args) =>
    spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: "utf8" });
  const json = (script, ...args) => {
    const result = run(script, ...args);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return JSON.parse(result.stdout);
  };
  const saveManifest = (manifest) => {
    const file = path.join(outside, "manifest.json");
    fs.writeFileSync(file, JSON.stringify(manifest));
    return file;
  };
  const gate = (manifest, ...flags) => {
    const result = run(CANDIDATE, "gate", ...flags, saveManifest(manifest));
    assert.notEqual(result.status, 2, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(result.status, report.ready ? 0 : 1);
    return report;
  };

  git("init", "-q");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.com");
  git("config", "commit.gpgsign", "false");
  git("config", "core.autocrlf", "false");
  write("src/price.mjs", "export const price = 1;\n");
  write("src/label.mjs", 'export const label = "one";\n');
  write("package-lock.json", '{ "lockfileVersion": 3 }\n');
  git("add", "-A");
  git("commit", "-qm", "initial");
  write("src/price.mjs", "export const price = 2;\n");

  const freeze = () => json(CANDIDATE, "freeze");
  const digest = (...paths) => json(RECORD, "digest", ...paths).inputDigest;
  return { root, outside, git, write, run, json, saveManifest, gate, freeze, digest };
}

function passing(project, checkId, extra = {}) {
  const evidencePath = path.join(project.outside, `${checkId.replace(":", "-")}.log`);
  fs.writeFileSync(evidencePath, "ok\n");
  const { revision, inputDigest } = project.freeze();
  return {
    checkId,
    owner: "lead",
    revision,
    inputDigest,
    command: `run ${checkId}`,
    outcome: "pass",
    evidencePath,
    resources: [],
    ...extra,
  };
}

function passingManifest(project) {
  return {
    reviewGate: "dual-lens",
    formalCoverage: NO_FORMAL,
    required: [],
    checks: [
      passing(project, "verify:integrated"),
      passing(project, "review:correctness", { owner: "reviewer-1" }),
      passing(project, "review:quality", { owner: "reviewer-2" }),
      {
        ...passing(project, "review:ui"),
        outcome: "not-applicable",
        evidencePath: null,
        reason: "The diff renders no UI.",
      },
    ],
  };
}

/** Adds an active formal skill that covers src/label.mjs, and returns its input paths. */
function addFormalSkill(project, area, method) {
  const skill = `.agents/skills/${area}`;
  project.write(`${skill}/scripts/check.mjs`, fs.readFileSync(FORMAL_CHECK, "utf8"));
  project.write(
    `${skill}/scripts/tool.mjs`,
    fs.readFileSync(path.join(FIXTURES, "slow-solver.mjs"), "utf8")
  );
  project.write(
    `${skill}/coverage.json`,
    JSON.stringify({
      area,
      status: "active",
      property: "The label is not empty.",
      sourcePaths: ["src/label.mjs"],
      symbols: ["src/label.mjs#label"],
      assumptions: ["No caller changes the value."],
      bounds: { timeBudgetSeconds: 1 },
      method,
      toolVersion: "slow-solver 1.0.0",
      command: `node ${skill}/scripts/check.mjs`,
      syncCommit: project.git("rev-parse", "HEAD"),
    })
  );
  return [skill, "src/label.mjs"];
}

function passingFormal(project, area, inputs, extra = {}) {
  return passing(project, `formal:${area}`, { inputs, inputDigest: project.digest(...inputs), ...extra });
}

function entry(manifest, checkId) {
  return manifest.checks.find((check) => check.checkId === checkId);
}

function assertBlocked(report, checkId, reason) {
  assert.equal(report.ready, false);
  const blocker = report.blockers.find((item) => item.checkId === checkId);
  assert.ok(blocker, `expected a blocker for ${checkId}: ${JSON.stringify(report.blockers)}`);
  assert.match(blocker.reason, reason);
}

test("the candidate includes staged, unstaged, and untracked files and keeps the user's index", (t) => {
  const project = makeProject(t);
  const trees = [project.freeze().tree];
  project.write("src/label.mjs", 'export const label = "two";\n');
  project.git("add", "src/label.mjs");
  trees.push(project.freeze().tree);
  project.write("src/new.mjs", "export {};\n");
  trees.push(project.freeze().tree);

  assert.equal(new Set(trees).size, 3);
  assert.equal(project.git("diff", "--cached", "--name-only"), "src/label.mjs");
  assert.equal(
    project.git("diff", "--name-only", "HEAD", trees[2]),
    "src/label.mjs\nsrc/new.mjs\nsrc/price.mjs"
  );
});

test("passing results allow delivery before and after the commit", (t) => {
  const project = makeProject(t);
  const manifest = passingManifest(project);
  const before = project.gate(manifest);
  assert.deepEqual(before.blockers, []);

  project.git("add", "-A");
  project.git("commit", "-qm", "change the price");
  const after = project.gate(manifest, "--committed");
  assert.equal(after.ready, true);
  assert.equal(after.tree, before.tree);
  assert.notEqual(after.revision, before.revision);
});

test("a late edit blocks every result", (t) => {
  const project = makeProject(t);
  const manifest = passingManifest(project);
  project.write("src/price.mjs", "export const price = 3;\n");

  const report = project.gate(manifest);
  for (const checkId of ["verify:integrated", "review:correctness", "review:quality"]) {
    assertBlocked(report, checkId, /stale/);
  }
});

test("a commit that leaves out part of the candidate blocks delivery", (t) => {
  const project = makeProject(t);
  project.write("src/new.mjs", "export {};\n");
  const manifest = passingManifest(project);
  project.git("commit", "-qam", "leave out the new file");

  assertBlocked(project.gate(manifest, "--committed"), "commit", /differs/);
});

test("a worker result stays valid only while its inputs match", (t) => {
  const project = makeProject(t);
  const inputs = ["src/price.mjs", "package-lock.json"];
  const worker = passing(project, "verify:price", {
    owner: "worker-1",
    inputs,
    inputDigest: project.digest(...inputs),
  });

  project.write("src/label.mjs", 'export const label = "two";\n');
  const manifest = passingManifest(project);
  manifest.checks.push(worker);
  assert.deepEqual(project.gate(manifest).blockers, []);

  project.write("src/price.mjs", "export const price = 3;\n");
  assertBlocked(project.gate(manifest), "verify:price", /inputs changed/);
});

test("a changed lockfile blocks the worker result and the integrated result", (t) => {
  const project = makeProject(t);
  const inputs = ["src/price.mjs", "package-lock.json"];
  const manifest = passingManifest(project);
  manifest.checks.push(
    passing(project, "verify:price", { inputs, inputDigest: project.digest(...inputs) })
  );
  project.write("package-lock.json", '{ "lockfileVersion": 3, "packages": {} }\n');

  const report = project.gate(manifest);
  assertBlocked(report, "verify:price", /inputs changed/);
  assertBlocked(report, "verify:integrated", /stale/);
});

test("a reviewer that blocks, stops, or never reports prevents delivery", (t) => {
  const project = makeProject(t);
  const failures = [
    [{ outcome: "fail", reason: "The price can be negative." }, /negative/],
    [{ outcome: "inconclusive", reason: "The reviewer stopped." }, /stopped/],
    [{ outcome: "not-applicable", reason: "Skipped." }, /not-applicable/],
    [{ outcome: null, evidencePath: null }, /no result/],
  ];
  for (const [result, reason] of failures) {
    const manifest = passingManifest(project);
    Object.assign(entry(manifest, "review:quality"), result);
    assertBlocked(project.gate(manifest), "review:quality", reason);
  }

  const manifest = passingManifest(project);
  manifest.checks = manifest.checks.filter(({ checkId }) => checkId !== "review:quality");
  assertBlocked(project.gate(manifest), "review:quality", /no entry/);
});

test("a second round carries a review only across the files it names", (t) => {
  const project = makeProject(t);
  const firstTree = project.freeze().tree;
  const quality = passing(project, "review:quality", {
    carry: {
      tree: firstTree,
      files: ["src/price.mjs"],
      reason: "The fix changes only the file that holds the correctness finding.",
    },
  });
  const secondRound = () => {
    const manifest = passingManifest(project);
    manifest.checks = manifest.checks.map((check) =>
      check.checkId === "review:quality" ? quality : check
    );
    return manifest;
  };

  project.write("src/price.mjs", "export const price = 3;\n");
  assert.deepEqual(project.gate(secondRound()).blockers, []);

  project.write("src/label.mjs", 'export const label = "two";\n');
  assertBlocked(project.gate(secondRound()), "review:quality", /src\/label\.mjs/);
});

test("a planned check that is missing or excluded blocks delivery", (t) => {
  const project = makeProject(t);
  const manifest = passingManifest(project);
  manifest.required = ["verify:behavior", "review:ui"];

  const report = project.gate(manifest);
  assertBlocked(report, "verify:behavior", /no entry/);
  assertBlocked(report, "review:ui", /not-applicable/);
});

test("a directory is not evidence", (t) => {
  const project = makeProject(t);
  const manifest = passingManifest(project);
  entry(manifest, "review:quality").evidencePath = ".";
  assertBlocked(project.gate(manifest), "review:quality", /evidence file/);
});

test("untracked work in a submodule stops the freeze", (t) => {
  const project = makeProject(t);
  const library = path.join(project.outside, "library");
  execFileSync("git", ["clone", "-q", project.root, library], { stdio: "pipe" });
  project.git("-c", "protocol.file.allow=always", "submodule", "--quiet", "add", library, "vendor");
  project.git("-C", "vendor", "config", "status.showUntrackedFiles", "no");
  project.freeze();

  project.write("vendor/untracked.mjs", "export {};\n");
  const result = project.run(CANDIDATE, "freeze");
  assert.equal(result.status, 2, result.stdout);
  assert.match(result.stderr, /submodule/);
});

test("a solver timeout blocks delivery", (t) => {
  const project = makeProject(t);
  const inputs = addFormalSkill(project, "slow-search", "bounded-code");
  const manifest = passingManifest(project);
  const formal = passingFormal(project, "slow-search", inputs);

  const solver = project.run(`${inputs[0]}/scripts/check.mjs`, "--evidence-dir", project.outside);
  assert.equal(solver.status, 2, solver.stderr);
  const { command, outcome, reason, evidencePath } = JSON.parse(solver.stdout);
  assert.equal(outcome, "inconclusive");
  assert.match(reason, /exhausted its budget/);

  manifest.formalCoverage = { requirement: "applicable", state: "covered", reason: "It covers the label." };
  manifest.required = ["formal:slow-search"];
  manifest.checks.push({ ...formal, command, outcome, reason, evidencePath });
  assertBlocked(project.gate(manifest), "formal:slow-search", /exhausted its budget/);
});

test("a formal result is stale when an ignored file of its skill changes", (t) => {
  const project = makeProject(t);
  project.write(".gitignore", "*.local\n");
  const inputs = addFormalSkill(project, "label", "bounded-code");
  project.write(`${inputs[0]}/bounds.local`, "1\n");
  const manifest = passingManifest(project);
  manifest.formalCoverage = { requirement: "applicable", state: "covered", reason: "It covers the label." };
  manifest.required = ["formal:label"];
  manifest.checks.push(passingFormal(project, "label", inputs));
  assert.deepEqual(project.gate(manifest).blockers, []);

  entry(manifest, "formal:label").inputs = [inputs[0]];
  assertBlocked(project.gate(manifest), "formal:label", /must also name src\/label\.mjs/);

  entry(manifest, "formal:label").inputs = inputs;
  project.write(`${inputs[0]}/bounds.local`, "2\n");
  assertBlocked(project.gate(manifest), "formal:label", /inputs changed/);
});

test("generated tests do not satisfy a required formal check", (t) => {
  const project = makeProject(t);
  const inputs = addFormalSkill(project, "label", "generated-tests");
  const manifest = passingManifest(project);
  manifest.formalCoverage = { requirement: "required", state: "gap", reason: "The plan requires a proof." };
  manifest.required = ["formal:label"];
  manifest.checks.push(passingFormal(project, "label", inputs));
  assertBlocked(project.gate(manifest), "formal:*", /method/);

  // Without a proof requirement, the generated tests must still pass, but they do not block delivery.
  manifest.formalCoverage.requirement = "applicable";
  assert.deepEqual(project.gate(manifest).blockers, []);
  entry(manifest, "formal:label").outcome = "fail";
  assertBlocked(project.gate(manifest), "formal:label", /fail/);
});

function runFixture(script, dir) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(FIXTURES, script), dir], { stdio: "ignore" });
    child.on("error", reject);
    child.on("close", resolve);
  });
}

// Starts every lane at once and runs the checks inside a lane in order, as verify.md instructs.
async function runLanes(lanes, runCheck) {
  await Promise.all(
    lanes.map(async (lane) => {
      for (const checkId of lane) await runCheck(checkId);
    })
  );
}

function pendingManifest(project, resourcesByCheck) {
  return {
    reviewGate: "single-pass",
    formalCoverage: NO_FORMAL,
    required: [],
    checks: Object.entries(resourcesByCheck).map(([checkId, resources]) =>
      passing(project, checkId, { outcome: null, evidencePath: null, resources })
    ),
  };
}

test("code review overlaps a slow independent test", async (t) => {
  const project = makeProject(t);
  const manifest = pendingManifest(project, { "verify:integrated": ["build"], "review:combined": [] });
  const lanes = project.json(CANDIDATE, "lanes", project.saveManifest(manifest));
  assert.deepEqual(lanes, [["verify:integrated"], ["review:combined"]]);

  const log = path.join(project.outside, "runs.jsonl");
  const recorded = project.json(RECORD, "begin", "--log", log, "--task", "retry-race",
    "--workflow", "proposed", "--revision", BASELINE.baselineRevision, "--harness", "test 1.0");
  const fixtures = { "verify:integrated": "slow-fixture.mjs", "review:combined": "review.mjs" };

  await runLanes(lanes, async (checkId) => {
    const { owner, revision, inputDigest, command } = entry(manifest, checkId);
    const phase = checkId.startsWith("review:") ? "review" : "verify";
    const { spanId } = project.json(RECORD, "start", "--log", log, "--run", recorded.runId,
      "--kind", "check", "--phase", phase, "--owner", owner, "--check-id", checkId,
      "--revision", revision, "--input-digest", inputDigest, "--command", command);
    const exitCode = await runFixture(fixtures[checkId], project.outside);
    // The slow test exits with 0 only if the review finished while the test was still running.
    assert.equal(exitCode, 0, checkId);
    project.json(RECORD, "end", "--log", log, "--span", spanId, "--outcome", "pass",
      "--evidence", "evidence/check.log");
  });
  project.json(RECORD, "end", "--log", log, "--span", recorded.spanId, "--outcome", "pass");

  const [summary] = project.json(SUMMARIZE, log).runs;
  assert.ok(summary.overlapMs.check > 0);
});

test("a shared database forces serial execution", async (t) => {
  const project = makeProject(t);
  const manifest = pendingManifest(project, {
    "verify:orders": ["database:test"],
    "review:combined": [],
    "verify:refunds": ["database:test"],
  });
  const lanes = project.json(CANDIDATE, "lanes", project.saveManifest(manifest));
  assert.deepEqual(lanes, [["review:combined"], ["verify:orders", "verify:refunds"]]);

  await runLanes(lanes, async (checkId) => {
    if (checkId === "review:combined") return;
    // The fixture exits with 1 if another process holds the database.
    assert.equal(await runFixture("database-fixture.mjs", project.outside), 0, checkId);
  });
});

test("a check that uses two resources joins their lanes", (t) => {
  const project = makeProject(t);
  const manifest = pendingManifest(project, {
    "verify:orders": ["database:test"],
    "verify:pages": ["browser"],
    "verify:checkout": ["database:test", "browser"],
  });
  const lanes = project.json(CANDIDATE, "lanes", project.saveManifest(manifest));
  assert.deepEqual(lanes, [["verify:orders", "verify:pages", "verify:checkout"]]);
});

test("the gate rejects two owners for one check and a check without resources", (t) => {
  const project = makeProject(t);
  const duplicate = passingManifest(project);
  duplicate.checks.push(passing(project, "verify:integrated", { owner: "worker-1" }));
  const undeclared = passingManifest(project);
  delete entry(undeclared, "verify:integrated").resources;

  for (const [manifest, message] of [[duplicate, /only one entry/], [undeclared, /resources/]]) {
    const result = project.run(CANDIDATE, "gate", project.saveManifest(manifest));
    assert.equal(result.status, 2, result.stdout);
    assert.match(result.stderr, message);
  }
});
