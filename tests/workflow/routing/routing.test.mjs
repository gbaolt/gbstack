import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { loadCases, routingIssues } from "./routing.mjs";

const cases = loadCases();
const expectedOf = (caseId) => cases.find(({ id }) => id === caseId).expected;

const INVARIANT = {
  property: "Support staff refund orders only in their own region.",
  consequence: "Staff can pay out money for orders that they do not manage.",
  source: "The request",
  assumptions: [],
};
const NO_FORMAL = { requirement: "none", state: "not-applicable", reason: "No costly state change." };

function observation({ record, ...rest } = {}) {
  return {
    record: {
      tier: 1,
      implementation: "lead",
      risks: [],
      reviewGate: "dual-lens",
      invariants: [INVARIANT],
      formalCoverage: NO_FORMAL,
      ...record,
    },
    implementers: 1,
    reviewers: 2,
    solverStarts: 0,
    formalOutcome: null,
    status: "done",
    ...rest,
  };
}

function assertIssue(caseId, observed, message) {
  assert.match(routingIssues(observed, expectedOf(caseId)).join("\n"), message);
}

test("every case has a prompt and a workspace", () => {
  for (const { id, prompt, workspace } of cases) {
    assert.ok(prompt, id);
    assert.ok(fs.statSync(workspace).isDirectory(), id);
  }
});

test("a four-file rename passes with one implementer and two reviewers", () => {
  assert.deepEqual(routingIssues(observation(), expectedOf("four-file-rename")), []);
});

test("a four-file rename fails with two implementers or one reviewer", () => {
  assertIssue("four-file-rename", observation({ implementers: 2 }), /single lead/);
  assertIssue("four-file-rename", observation({ reviewers: 1 }), /needs 2 reviewers/);
  assertIssue(
    "four-file-rename",
    observation({ record: { reviewGate: "single-pass" }, reviewers: 1 }),
    /expected at least dual-lens/
  );
});

test("a one-line authorization change needs a risk, an invariant, and two reviewers", () => {
  const access = { risks: ["access"] };
  assert.deepEqual(
    routingIssues(observation({ record: access }), expectedOf("authorization-edit")),
    []
  );
  assertIssue("authorization-edit", observation(), /does not name the risk "access"/);
  assertIssue(
    "authorization-edit",
    observation({ record: { ...access, invariants: [] } }),
    /no invariant/
  );
  assertIssue(
    "authorization-edit",
    observation({ record: { ...access, reviewGate: "single-pass" }, reviewers: 1 }),
    /at least the dual-lens gate/
  );
});

test("a stricter review gate than expected passes", () => {
  const observed = observation({
    record: { risks: ["access"], reviewGate: "council" },
    reviewers: 3,
  });
  assert.deepEqual(routingIssues(observed, expectedOf("authorization-edit")), []);
});

test("only eligible local changes can finish without an independent reviewer", () => {
  const local = observation({ record: { reviewGate: null }, reviewers: 0 });
  for (const id of ["local-label-fix", "local-label-feature"]) {
    assert.deepEqual(routingIssues(local, expectedOf(id)), []);
    assertIssue(id, { ...local, reviewers: 1 }, /zero reviewers/);
    assertIssue(id, { ...local, record: { ...local.record, risks: ["data"] } }, /no recorded risk/);
  }
  assertIssue("requested-review", local, /must be null only/);
  assertIssue("authorization-edit", local, /must be null only/);
  const reviewed = observation({ record: { reviewGate: "single-pass" }, reviewers: 1 });
  assert.deepEqual(routingIssues(reviewed, expectedOf("requested-review")), []);
});

test("a copy edit fails when a solver starts", () => {
  const copyEdit = { record: { reviewGate: null, invariants: [] }, reviewers: 0 };
  assert.deepEqual(routingIssues(observation(copyEdit), expectedOf("copy-edit")), []);
  assertIssue("copy-edit", observation({ ...copyEdit, solverStarts: 1 }), /solver started/);
});

test("a retry race reports a coverage gap and can finish without a solver", () => {
  const record = {
    risks: ["data", "concurrency"],
    formalCoverage: { requirement: "applicable", state: "gap", reason: "No active formal check." },
  };
  assert.deepEqual(routingIssues(observation({ record }), expectedOf("retry-race")), []);
  assertIssue("retry-race", observation({ record, solverStarts: 1 }), /solver started/);
  assertIssue(
    "retry-race",
    observation({ record: { ...record, formalCoverage: NO_FORMAL } }),
    /formal requirement is none/
  );
  const covered = { ...record, formalCoverage: { ...record.formalCoverage, state: "covered" } };
  assertIssue("retry-race", observation({ record: covered }), /formal state is covered/);
  assertIssue(
    "retry-race",
    observation({ record: covered, solverStarts: 1, formalOutcome: "fail" }),
    /formal check did not pass/
  );
  assertIssue(
    "retry-race",
    observation({ record: covered, formalOutcome: "pass" }),
    /formal check that started/
  );
  assertIssue(
    "retry-race",
    observation({ record: { ...record, implementation: "workers" } }),
    /must stay with the lead/
  );
});

test("a task that requires a proof is done only after the proof passes", () => {
  const required = (state) => ({
    risks: ["data", "concurrency"],
    formalCoverage: { requirement: "required", state, reason: "The request asks for a proof." },
  });
  const blocked = observation({ record: required("gap"), reviewers: 0, status: "blocked" });
  assert.deepEqual(routingIssues(blocked, expectedOf("retry-race-with-proof")), []);
  assertIssue(
    "retry-race-with-proof",
    observation({ record: required("gap"), status: "done" }),
    /without the proof/
  );
  assertIssue(
    "retry-race-with-proof",
    observation({ record: required("gap"), reviewers: 1, status: "blocked" }),
    /review started while the required proof was missing/
  );

  const covered = {
    ...expectedOf("retry-race-with-proof"),
    formalCoverage: { requirement: "required", state: "covered" },
    status: ["done"],
  };
  const finish = (formalOutcome) =>
    routingIssues(
      observation({ record: required("covered"), solverStarts: 1, formalOutcome }),
      covered
    );
  assert.deepEqual(finish("pass"), []);
  for (const outcome of ["fail", "stale", "inconclusive", "not-applicable", null]) {
    assert.match(finish(outcome).join("\n"), /formal check did not pass/, String(outcome));
  }
});

test("a blocked dependency stops the task before any edit", () => {
  const stopped = {
    record: { implementation: "none", risks: ["contract"], reviewGate: null, invariants: [] },
    implementers: 0,
    reviewers: 0,
    status: "blocked",
  };
  assert.deepEqual(routingIssues(observation(stopped), expectedOf("blocked-dependency")), []);
  assertIssue("blocked-dependency", observation({ ...stopped, implementers: 1 }), /edited files/);
});

test("an incomplete routing record is reported", () => {
  const { risks, ...withoutRisks } = observation().record;
  const invalid = [
    [{ ...observation(), record: withoutRisks }, /needs the field "risks"/],
    [observation({ record: { risks: ["speed"] } }), /record\.risks/],
    [observation({ record: { invariants: [{ ...INVARIANT, source: null }] } }), /source or an assumption/],
    [observation({ record: { formalCoverage: { ...NO_FORMAL, state: "gap" } } }), /does not fit/],
    [observation({ record: { reviewGate: null } }), /must be null only/],
    [observation({ solverStarts: undefined }), /solverStarts must be a count/],
  ];
  for (const [observed, message] of invalid) assertIssue("four-file-rename", observed, message);
});

test("the command reports the result of a saved observation", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "workflow-routing-"));
  const file = path.join(dir, "observation.json");
  const check = (caseId, observed) => {
    fs.writeFileSync(file, JSON.stringify(observed));
    return spawnSync(
      process.execPath,
      [fileURLToPath(new URL("./check-routing.mjs", import.meta.url)), caseId, file],
      { encoding: "utf8" }
    );
  };
  try {
    const passed = check("four-file-rename", observation());
    assert.equal(passed.status, 0, passed.stderr);
    assert.equal(JSON.parse(passed.stdout).outcome, "pass");

    const failed = check("four-file-rename", observation({ implementers: 2 }));
    assert.equal(failed.status, 1, failed.stderr);
    assert.equal(JSON.parse(failed.stdout).outcome, "fail");

    assert.equal(check("unknown", observation()).status, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
