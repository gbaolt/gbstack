import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { loadCases, routingIssues } from "../routing/routing.mjs";

const REPO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const CANDIDATE = "skills/gb-review/scripts/candidate.mjs";
const DISPATCH = "skills/orchestrate/scripts/dispatch.mjs";
const RECORD = path.join(REPO_DIR, "scripts/workflow/record.mjs");
const LEDGER = path.join(REPO_DIR, "tests/workflow/dependencies/fixtures/orders-ledger.json");
const NO_FORMAL = { requirement: "none", state: "not-applicable", reason: "No covered path changed." };

const read = (file) => fs.readFileSync(path.join(REPO_DIR, file), "utf8").replaceAll("\r\n", "\n");
const newLedger = () => JSON.parse(fs.readFileSync(LEDGER, "utf8"));
const firstJsonExample = (file) => read(file).match(/^```json\n([\s\S]*?)^```$/m)[1];

/** Makes a repository, and runs the scripts of the given install inside it. */
function makeProject(t, { copySkillsOnly = false } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "gbstack-integration-"));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const root = path.join(base, "repo");
  const outside = path.join(base, "outside");
  fs.mkdirSync(root);
  fs.mkdirSync(outside);

  let install = REPO_DIR;
  if (copySkillsOnly) {
    install = path.join(base, "install");
    fs.cpSync(path.join(REPO_DIR, "skills"), path.join(install, "skills"), { recursive: true });
  }

  const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: "pipe" }).trim();
  const write = (name, content) => {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), content);
  };
  const commit = (name, content) => {
    write(name, content);
    git("add", "-A");
    git("commit", "-qm", `edit ${name}`);
    return git("rev-parse", "HEAD");
  };
  // Exit code 1 means that the gate found a blocker, so only the other codes are errors.
  const run = (script, ...args) => {
    const result = spawnSync(process.execPath, [path.resolve(install, script), ...args], {
      cwd: root,
      encoding: "utf8",
    });
    assert.ok([0, 1].includes(result.status), result.stderr);
    return JSON.parse(result.stdout);
  };
  const save = (name, value) => {
    const file = path.join(outside, name);
    fs.writeFileSync(file, JSON.stringify(value));
    return file;
  };

  git("init", "-q");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.com");
  git("config", "commit.gpgsign", "false");
  git("config", "core.autocrlf", "false");
  commit("package.json", "{}\n");
  return {
    outside,
    git,
    commit,
    run,
    save,
    digest: (...paths) => run(RECORD, "digest", ...paths).inputDigest,
    gate: (manifest) => run(CANDIDATE, "gate", "--committed", save("manifest.json", manifest)),
    next: (ledger) => run(DISPATCH, "next", save("ledger.json", ledger)),
  };
}

function passing(project, checkId, fields = {}) {
  const evidencePath = path.join(project.outside, `${checkId.replace(":", "-")}.log`);
  fs.writeFileSync(evidencePath, "ok\n");
  const { revision, inputDigest } = project.run(CANDIDATE, "freeze");
  return {
    checkId,
    owner: "lead",
    revision,
    inputDigest,
    command: `run ${checkId}`,
    outcome: "pass",
    evidencePath,
    resources: [],
    ...fields,
  };
}

function passingManifest(project, { formalCoverage = NO_FORMAL, required = [] } = {}) {
  const checkIds = ["verify:integrated", "review:correctness", "review:quality", ...required];
  return {
    reviewGate: "dual-lens",
    formalCoverage,
    required,
    checks: [
      ...checkIds.map((checkId) => passing(project, checkId)),
      passing(project, "review:ui", {
        outcome: "not-applicable",
        evidencePath: null,
        reason: "The diff renders no UI.",
      }),
    ],
  };
}

/** Acts as the coordinator: records a callback, and performs every action that is due. */
function receive(project, ledger, ...callbacks) {
  ledger.callbacks.push(...callbacks);
  const performed = [];
  for (;;) {
    const { actions } = project.next(ledger);
    if (actions.length === 0) return performed.map(({ type, task }) => `${type} ${task}`);
    ledger.sent.push(...actions);
    performed.push(...actions);
    assert.ok(performed.length < 50, "the actions never settle");
  }
}

test("a contract digest and a gate result carry a producer and its consumer to delivery", (t) => {
  const project = makeProject(t);
  const ledger = newLedger();
  assert.deepEqual(receive(project, ledger), ["launch orders-api", "launch docs-site"]);

  // The producer publishes its contract before it writes the implementation.
  project.git("switch", "-qc", "feat/orders-api");
  const contractHead = project.commit("contract/orders.json", '{ "revision": 2 }\n');
  const contract = { contractRevision: 2, inputDigest: project.digest("contract/orders.json") };
  const producer = { task: "orders-api", branch: "feat/orders-api", contract, contracts: {}, confidence: "high" };
  const published = {
    ...producer,
    sequence: 1,
    status: "contract-ready",
    head: contractHead,
    inputDigest: null,
    checks: [passing(project, "contract:orders", { inputDigest: contract.inputDigest })],
    reviews: {},
  };
  assert.deepEqual(receive(project, ledger, published), ["launch orders-client"]);
  const taskOf = (task) => project.next(ledger).tasks.find((entry) => entry.task === task);
  assert.equal(taskOf("orders-api").deliverable, false, "a published contract is not a delivery");

  const producerHead = project.commit("server/orders.mjs", "export const orders = [];\n");
  const producerGate = project.gate(passingManifest(project));
  assert.equal(producerGate.ready, true, JSON.stringify(producerGate.blockers));
  const delivered = {
    ...producer,
    sequence: 2,
    status: "done",
    head: producerHead,
    inputDigest: producerGate.inputDigest,
    checks: [],
    reviews: { code: "pass", ui: "not-applicable" },
  };
  assert.deepEqual(receive(project, ledger, delivered), ["integrate orders-client", "launch orders-report"]);

  project.git("switch", "-qc", "feat/orders-client");
  const consumerHead = project.commit("client/orders.mjs", "export const row = 1;\n");
  const integration = "verify:integration-orders-api";
  const manifest = passingManifest(project, { required: [integration] });
  const consumerGate = project.gate(manifest);
  assert.equal(consumerGate.ready, true, JSON.stringify(consumerGate.blockers));
  receive(project, ledger, {
    task: "orders-client",
    sequence: 1,
    status: "done",
    branch: "feat/orders-client",
    head: consumerHead,
    inputDigest: consumerGate.inputDigest,
    contract: null,
    contracts: ledger.sent.findLast(({ task }) => task === "orders-client").contracts,
    checks: manifest.checks.filter(({ checkId }) => checkId === integration),
    reviews: { code: "pass", ui: "not-applicable" },
    confidence: "high",
  });
  assert.deepEqual(taskOf("orders-client").blockers, []);
  const dependency = project.next(ledger).dependencies.find(({ consumer }) => consumer === "orders-client");
  assert.equal(dependency.state, "integrated");

  project.commit("client/orders.mjs", "export const row = 2;\n");
  assert.equal(project.gate(manifest).ready, false, "a later commit makes the results stale");
});

test("a missing required proof stops the review and the delivery", (t) => {
  const { expected } = loadCases().find(({ id }) => id === "retry-race-with-proof");
  const formalCoverage = { requirement: "required", state: "gap", reason: "No active formal check." };
  const observation = {
    record: {
      tier: 1,
      implementation: "lead",
      risks: ["data", "concurrency"],
      reviewGate: "dual-lens",
      invariants: [
        {
          property: "Concurrent calls charge a customer once.",
          consequence: "The customer pays twice.",
          source: "The request",
          assumptions: [],
        },
      ],
      formalCoverage,
    },
    implementers: 1,
    reviewers: 0,
    solverStarts: 0,
    formalOutcome: null,
    status: "blocked",
  };
  assert.deepEqual(routingIssues(observation, expected), []);
  assert.match(routingIssues({ ...observation, reviewers: 2 }, expected).join("\n"), /review started/);

  const project = makeProject(t);
  const { ready, blockers } = project.gate(passingManifest(project, { formalCoverage }));
  assert.equal(ready, false);
  assert.deepEqual(blockers.map(({ checkId }) => checkId), ["formal:*"]);
});

test("the documented routing record and callback are valid input for the scripts", (t) => {
  const project = makeProject(t);
  const { reviewGate, formalCoverage } = JSON.parse(firstJsonExample("skills/gb-agent/references/triage.md"));
  const manifest = { ...passingManifest(project, { formalCoverage }), reviewGate };
  assert.deepEqual(project.run(CANDIDATE, "lanes", project.save("manifest.json", manifest)), []);

  const callback = firstJsonExample("skills/orchestrate/references/dependencies.md")
    .replace(/"<[^">]*digest[^">]*>"/gi, `"sha256:${"a".repeat(64)}"`)
    .replace(/"<path[^">]*>"/g, '"evidence.log"')
    .replace(/"<[^">]*>"/g, `"${"b".repeat(40)}"`);
  const { tasks } = project.next({ ...newLedger(), callbacks: [JSON.parse(callback)] });
  assert.equal(tasks.find(({ task }) => task === "orders-client").deliverable, false);
});

test("an install with only the skills can dispatch and gate, but cannot reuse a focused check", (t) => {
  const project = makeProject(t, { copySkillsOnly: true });
  assert.equal(project.next(newLedger()).actions.length, 2);
  const manifest = passingManifest(project);
  assert.equal(project.gate(manifest).ready, true);

  // The digest comes from the full plugin, so only the install can cause the blocker.
  const inputs = ["package.json"];
  manifest.checks.push(passing(project, "verify:unit", { inputs, inputDigest: project.digest(...inputs) }));
  const { blockers } = project.gate(manifest);
  assert.deepEqual(blockers.map(({ checkId }) => checkId), ["verify:unit"]);
  assert.match(blockers[0].reason, /cannot compute its input digest/);
});

test("isolated PRs default to a local commit before parallel checks and reviews", () => {
  const pipeline = read("skills/gb-agent/SKILL.md");
  assert.match(pipeline, /commit locally by default.*Verify.*\s+5\. Review the same candidate while Verify runs/);
  const kickoff = read("skills/orchestrate/SKILL.md").split("## Kickoff template")[1];
  assert.match(kickoff, /Commit locally by default/);
  assert.match(kickoff, /before pushing the completed change/);
});

test("a poteto lead commits locally before review and keeps no dependency ledger", () => {
  const kickoff = read("skills/orchestrate-poteto/SKILL.md").split("## Kickoff template")[1];
  assert.match(kickoff, /Local commit -> Verify and Review -> Push -> PR$/m);
  assert.match(kickoff, /keeps no dependency ledger/);
});
