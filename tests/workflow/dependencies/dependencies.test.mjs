import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { nextStep } from "../../../skills/orchestrate/scripts/dependencies.mjs";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const DISPATCH = path.resolve(TEST_DIR, "../../../skills/orchestrate/scripts/dispatch.mjs");
const LEDGER = path.join(TEST_DIR, "fixtures/orders-ledger.json");

const sha = (digit) => String(digit).repeat(40);
const digest = (digit) => `sha256:${String(digit).repeat(64)}`;
const CONTRACT_2 = { contractRevision: 2, inputDigest: digest(2) };
const CONTRACT_3 = { contractRevision: 3, inputDigest: digest(3) };

const newLedger = () => JSON.parse(fs.readFileSync(LEDGER, "utf8"));

function check(checkId, inputDigest, outcome = "pass") {
  return {
    checkId,
    owner: "lead",
    revision: sha("a"),
    inputDigest,
    command: "npm test",
    outcome,
    evidencePath: "../evidence/check.log",
  };
}

function callback(task, sequence, fields = {}) {
  return {
    task,
    sequence,
    status: "contract-ready",
    branch: `feat/${task}`,
    head: sha("a"),
    inputDigest: null,
    contract: null,
    contracts: {},
    checks: [],
    reviews: {},
    confidence: "high",
    ...fields,
  };
}

const accepted = (inputDigest) => ({
  status: "done",
  inputDigest,
  reviews: { code: "pass", ui: "not-applicable" },
});

const published = callback("orders-api", 1, {
  contract: CONTRACT_2,
  checks: [check("contract:orders", CONTRACT_2.inputDigest)],
});
const delivered = callback("orders-api", 2, {
  ...accepted(digest("b")),
  head: sha("b"),
  contract: CONTRACT_2,
});
const contractChanged = callback("orders-api", 3, {
  head: sha("c"),
  contract: CONTRACT_3,
  checks: [check("contract:orders", CONTRACT_3.inputDigest)],
});
const docsBlocked = callback("docs-site", 1, { status: "blocked", confidence: "low" });

/** Acts as the coordinator: performs every action that is due and records it. */
function dispatch(ledger) {
  const performed = [];
  for (;;) {
    const { actions } = nextStep(ledger);
    if (actions.length === 0) return performed;
    ledger.sent.push(...actions);
    performed.push(...actions);
    assert.ok(performed.length < 50, "the actions never settle");
  }
}

function receive(ledger, ...callbacks) {
  return callbacks.flatMap((entry) => {
    ledger.callbacks.push(entry);
    return dispatch(ledger);
  });
}

function permutations(items) {
  if (items.length <= 1) return [items];
  return items.flatMap((item, index) =>
    permutations(items.toSpliced(index, 1)).map((rest) => [item, ...rest])
  );
}

const summary = (actions) => actions.map(({ type, task }) => `${type} ${task}`);
const stateOf = (ledger, consumer) =>
  nextStep(ledger).dependencies.find((dependency) => dependency.consumer === consumer).state;
const taskOf = (ledger, task) => nextStep(ledger).tasks.find((entry) => entry.task === task);

/** The consumer reports a finished result that used the contracts from its last message. */
function consumerDone(ledger, task, sequence, inputDigest) {
  const { contracts } = ledger.sent.findLast((action) => action.task === task && action.contracts);
  return callback(task, sequence, {
    ...accepted(inputDigest),
    head: sha("d"),
    contracts,
    checks: [check("verify:integration-orders-api", inputDigest)],
  });
}

test("every callback order launches each eligible task once and ends in the same state", () => {
  const outcomes = permutations([published, delivered, docsBlocked, structuredClone(published)]).map((order) => {
    const ledger = newLedger();
    const actions = [...dispatch(ledger), ...receive(ledger, ...order)];
    const launches = actions.filter(({ type }) => type === "launch");
    assert.deepEqual(launches.map(({ task }) => task).sort(), [
      "docs-site",
      "orders-api",
      "orders-client",
      "orders-report",
    ]);
    const reportLaunch = launches.find(({ task }) => task === "orders-report");
    assert.equal(reportLaunch.contracts["orders-api"].live, true);

    const { dependencies, tasks } = nextStep(ledger);
    return { dependencies, tasks };
  });
  for (const outcome of outcomes) assert.deepEqual(outcome, outcomes[0]);
});

test("only the independent tasks start before the contract is published", () => {
  const ledger = newLedger();
  assert.deepEqual(summary(dispatch(ledger)), ["launch orders-api", "launch docs-site"]);
  assert.equal(stateOf(ledger, "orders-client"), "blocked");
  assert.equal(stateOf(ledger, "orders-report"), "blocked");
});

test("a published contract starts the contract consumer and leaves the behavior consumer blocked", () => {
  const ledger = newLedger();
  dispatch(ledger);
  const [launch, ...others] = receive(ledger, published);
  assert.deepEqual(others, []);
  assert.equal(launch.task, "orders-client");
  assert.deepEqual(launch.stackOn, ["feat/orders-api"]);
  assert.equal(launch.contracts["orders-api"].contractRevision, 2);
  assert.equal(stateOf(ledger, "orders-client"), "ready");
  assert.equal(stateOf(ledger, "orders-report"), "blocked");
});

test("a contract whose check did not pass starts no consumer", () => {
  for (const outcome of ["fail", "stale", "inconclusive", "not-applicable"]) {
    const ledger = newLedger();
    dispatch(ledger);
    const checks = [check("contract:orders", CONTRACT_2.inputDigest, outcome)];
    assert.deepEqual(receive(ledger, { ...published, checks }), []);
  }
});

test("a contract check for other content starts no consumer", () => {
  const ledger = newLedger();
  dispatch(ledger);
  const checks = [check("contract:orders", digest(9))];
  assert.deepEqual(receive(ledger, { ...published, checks }), []);
});

test("a repeated callback causes no action, with the same or a new sequence", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published);
  assert.deepEqual(receive(ledger, structuredClone(published), { ...published, sequence: 2 }), []);
});

test("a changed contract pauses only its consumers and invalidates their results", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published, delivered);
  receive(ledger, consumerDone(ledger, "orders-client", 1, digest("d")));
  assert.equal(stateOf(ledger, "orders-client"), "integrated");
  assert.equal(taskOf(ledger, "orders-client").deliverable, true);

  assert.deepEqual(summary(receive(ledger, contractChanged)), ["pause orders-client", "pause orders-report"]);
  assert.equal(stateOf(ledger, "orders-client"), "stale");
  assert.equal(taskOf(ledger, "orders-client").deliverable, false);
  assert.equal(taskOf(ledger, "orders-api").deliverable, false);

  // An old callback that arrives late does not bring the old contract back.
  assert.deepEqual(receive(ledger, structuredClone(delivered)), []);
});

test("an approved change resumes the consumer, and its old result still cannot deliver", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published, delivered);
  receive(ledger, consumerDone(ledger, "orders-client", 1, digest("d")));
  receive(ledger, contractChanged);

  for (const dependency of ledger.dependencies) dependency.contractRevision = 3;
  const [resume, ...others] = dispatch(ledger);
  assert.deepEqual(others, []);
  assert.equal(resume.type, "resume");
  assert.equal(resume.task, "orders-client");
  assert.equal(resume.contracts["orders-api"].contractRevision, 3);
  assert.equal(taskOf(ledger, "orders-client").deliverable, false);

  const redelivered = { ...delivered, sequence: 4, head: sha("e"), contract: CONTRACT_3 };
  assert.deepEqual(summary(receive(ledger, redelivered)), ["integrate orders-client", "resume orders-report"]);
  assert.equal(taskOf(ledger, "orders-client").deliverable, false);

  receive(ledger, consumerDone(ledger, "orders-client", 2, digest("e")));
  assert.equal(taskOf(ledger, "orders-client").deliverable, true);
});

test("a contract that changes without a new revision number pauses its consumer", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published);
  const changed = { contractRevision: 2, inputDigest: digest(4) };
  const checks = [check("contract:orders", changed.inputDigest)];
  const actions = receive(ledger, { ...published, sequence: 2, contract: changed, checks });
  assert.deepEqual(summary(actions), ["pause orders-client"]);
});

test("a result against fixtures cannot deliver before the producer delivers", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published);
  receive(ledger, consumerDone(ledger, "orders-client", 1, digest("d")));
  assert.equal(taskOf(ledger, "orders-client").deliverable, false);

  assert.deepEqual(summary(receive(ledger, delivered)), ["integrate orders-client", "launch orders-report"]);
  assert.equal(taskOf(ledger, "orders-client").deliverable, false);
});

test("a fixture result cannot deliver when the producer delivers the commit that it published", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published);
  receive(ledger, consumerDone(ledger, "orders-client", 1, digest("d")));
  const actions = receive(ledger, { ...delivered, head: published.head });
  assert.deepEqual(summary(actions), ["integrate orders-client", "launch orders-report"]);
  assert.equal(taskOf(ledger, "orders-client").deliverable, false);

  receive(ledger, consumerDone(ledger, "orders-client", 2, digest("e")));
  assert.equal(taskOf(ledger, "orders-client").deliverable, true);
});

test("a finished producer without a candidate digest releases no behavior consumer", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published);
  assert.deepEqual(receive(ledger, { ...delivered, inputDigest: null }), []);
  assert.equal(taskOf(ledger, "orders-api").deliverable, false);
});

test("delivery needs an integration pass for the delivered candidate", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published, delivered);
  const done = consumerDone(ledger, "orders-client", 1, digest("d"));
  const oldCheck = [check("verify:integration-orders-api", digest(9))];
  receive(ledger, { ...done, checks: [] }, { ...done, sequence: 2, checks: oldCheck });
  assert.equal(taskOf(ledger, "orders-client").deliverable, false);
  receive(ledger, { ...done, sequence: 3 });
  assert.equal(taskOf(ledger, "orders-client").deliverable, true);
});

test("a newer callback that the coordinator records as blocked withdraws the earlier delivery", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published, delivered);
  const done = consumerDone(ledger, "orders-client", 1, digest("d"));
  receive(ledger, done);
  // A merged producer leaves the consumer's own result as the only thing that can stop an auto-merge.
  ledger.merged.push("orders-api");
  assert.equal(taskOf(ledger, "orders-client").deliverable, true);
  assert.equal(taskOf(ledger, "orders-client").autoMergeAllowed, true);
  assert.equal(stateOf(ledger, "orders-client"), "integrated");

  // The rebased head no longer contains the producer commit, so the ancestry check failed.
  receive(ledger, { ...done, sequence: 2, head: sha("e"), status: "blocked" });
  assert.equal(taskOf(ledger, "orders-client").deliverable, false);
  assert.equal(taskOf(ledger, "orders-client").autoMergeAllowed, false);
  assert.equal(stateOf(ledger, "orders-client"), "ready");
});

test("a new producer head needs a new integration check", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published, delivered);
  receive(ledger, consumerDone(ledger, "orders-client", 1, digest("d")));
  const moved = { ...delivered, sequence: 3, head: sha("f") };
  assert.deepEqual(summary(receive(ledger, moved)), ["integrate orders-client", "integrate orders-report"]);
  assert.equal(taskOf(ledger, "orders-client").deliverable, false);
});

test("a failed producer leaves contract consumers and unrelated tasks active", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published);
  const failed = callback("orders-api", 2, { status: "blocked", confidence: "low" });
  assert.deepEqual(receive(ledger, failed), []);
  assert.equal(stateOf(ledger, "orders-client"), "ready");
  assert.equal(stateOf(ledger, "orders-report"), "blocked");

  receive(ledger, callback("docs-site", 1, accepted(digest("d"))));
  assert.equal(taskOf(ledger, "docs-site").deliverable, true);
});

test("a producer that withdraws its delivery pauses the behavior consumer", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published, delivered);
  const withdrawn = callback("orders-api", 3, { status: "blocked", confidence: "low" });
  assert.deepEqual(summary(receive(ledger, withdrawn)), ["pause orders-report"]);
});

test("a stacked task cannot auto-merge until its producer has merged", () => {
  const ledger = newLedger();
  dispatch(ledger);
  receive(ledger, published, delivered);
  receive(ledger, consumerDone(ledger, "orders-client", 1, digest("d")));
  assert.equal(taskOf(ledger, "orders-api").autoMergeAllowed, true);
  assert.equal(taskOf(ledger, "orders-client").autoMergeAllowed, false);
  ledger.merged.push("orders-api");
  assert.equal(taskOf(ledger, "orders-client").autoMergeAllowed, true);
});

test("a consumer of a merged producer starts from the default branch", () => {
  const ledger = newLedger();
  ledger.callbacks.push(published, delivered);
  ledger.merged.push("orders-api");
  const launch = dispatch(ledger).find(({ task }) => task === "orders-client");
  assert.deepEqual(launch.stackOn, []);
});

test("the ledger rejects a cycle and conflicting callbacks", () => {
  const cyclic = newLedger();
  cyclic.dependencies.push({
    producer: "orders-client",
    consumer: "orders-api",
    contractRevision: 1,
    acceptanceChecks: ["contract:client"],
    needs: "contract",
  });
  assert.throws(() => nextStep(cyclic), /cycle/);

  const conflicting = newLedger();
  conflicting.callbacks.push(published, { ...published, head: sha("f") });
  assert.throws(() => nextStep(conflicting), /two different callbacks/);
});

test("the ledger rejects a pass or a fail without evidence", () => {
  for (const outcome of ["pass", "fail"]) {
    const ledger = newLedger();
    const result = { ...check("contract:orders", CONTRACT_2.inputDigest, outcome), evidencePath: null };
    ledger.callbacks.push({ ...published, checks: [result] });
    assert.throws(() => nextStep(ledger), /evidencePath/);
  }
});

test("the command prints the next step and rejects an invalid ledger", (t) => {
  const result = spawnSync(process.execPath, [DISPATCH, "next", LEDGER], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), nextStep(newLedger()));

  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "gbstack-dispatch-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const invalid = path.join(directory, "ledger.json");
  fs.writeFileSync(invalid, "{}");
  assert.equal(spawnSync(process.execPath, [DISPATCH, "next", invalid]).status, 2);
});
