import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OUTCOMES } from "../../../scripts/workflow/run-events.mjs";

const ROUTING_DIR = path.dirname(fileURLToPath(import.meta.url));
const BASELINE_DIR = path.resolve(ROUTING_DIR, "../baseline");

// Each value is the number of independent reviewers that the gate needs.
const REVIEWERS = { "single-pass": 1, "dual-lens": 2, council: 3 };
const RISKS = ["access", "data", "concurrency", "contract", "shared-ui"];
const COVERAGE_STATES = {
  none: ["not-applicable"],
  applicable: ["covered", "gap"],
  required: ["covered", "gap"],
};

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function loadCases() {
  const { tasks } = readJson(path.join(BASELINE_DIR, "tasks.json"));
  return readJson(path.join(ROUTING_DIR, "cases.json")).cases.map((entry) => {
    if (entry.baselineTask === undefined) {
      return { ...entry, workspace: path.join(ROUTING_DIR, entry.workspace) };
    }
    const task = tasks.find(({ id }) => id === entry.baselineTask);
    if (!task) throw new Error(`unknown baseline task "${entry.baselineTask}"`);
    return {
      ...entry,
      prompt: [task.prompt, entry.promptSuffix].filter(Boolean).join(" "),
      workspace: path.join(BASELINE_DIR, "tasks", task.id, "workspace"),
    };
  });
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isText(value) {
  return typeof value === "string" && value.trim() !== "";
}

function fieldIssues(value, fields, label) {
  if (!isObject(value)) return [`${label} must be an object`];
  const missing = fields.filter((field) => !Object.hasOwn(value, field));
  const unknown = Object.keys(value).filter((field) => !fields.includes(field));
  return [
    ...missing.map((field) => `${label} needs the field "${field}"`),
    ...unknown.map((field) => `${label} has the unknown field "${field}"`),
  ];
}

function invariantIssues(invariant, label) {
  const issues = fieldIssues(
    invariant,
    ["property", "consequence", "source", "assumptions"],
    label
  );
  if (issues.length > 0) return issues;

  if (!isText(invariant.property)) issues.push(`${label}.property must be text`);
  if (!isText(invariant.consequence)) issues.push(`${label}.consequence must be text`);
  if (!Array.isArray(invariant.assumptions) || !invariant.assumptions.every(isText)) {
    issues.push(`${label}.assumptions must be a list of text`);
  } else if (invariant.source === null && invariant.assumptions.length === 0) {
    issues.push(`${label} needs a source or an assumption`);
  }
  if (invariant.source !== null && !isText(invariant.source)) {
    issues.push(`${label}.source must be text or null`);
  }
  return issues;
}

function coverageIssues(coverage) {
  const label = "record.formalCoverage";
  const issues = fieldIssues(coverage, ["requirement", "state", "reason"], label);
  if (issues.length > 0) return issues;

  if (!Object.hasOwn(COVERAGE_STATES, coverage.requirement)) {
    issues.push(`${label}.requirement must be one of ${Object.keys(COVERAGE_STATES).join(", ")}`);
  } else if (!COVERAGE_STATES[coverage.requirement].includes(coverage.state)) {
    issues.push(`${label}.state does not fit the requirement "${coverage.requirement}"`);
  }
  if (!isText(coverage.reason)) issues.push(`${label}.reason must be text`);
  return issues;
}

function recordIssues(record, quick) {
  const issues = fieldIssues(
    record,
    ["tier", "implementation", "risks", "reviewGate", "invariants", "formalCoverage"],
    "record"
  );
  if (issues.length > 0) return issues;

  if (![1, 2, 3].includes(record.tier)) issues.push("record.tier must be 1, 2, or 3");
  if (!["lead", "workers", "none"].includes(record.implementation)) {
    issues.push("record.implementation must be lead, workers, or none");
  }
  if (!Array.isArray(record.risks) || !record.risks.every((risk) => RISKS.includes(risk))) {
    issues.push(`record.risks must list names from ${RISKS.join(", ")}`);
  }
  if (record.reviewGate !== null && !Object.hasOwn(REVIEWERS, record.reviewGate)) {
    issues.push(`record.reviewGate must be null or one of ${Object.keys(REVIEWERS).join(", ")}`);
  }
  if (quick) {
    if (record.reviewGate !== null || record.risks?.length !== 0) {
      issues.push("a quick case needs no review gate and no recorded risk");
    }
  } else if ((record.reviewGate === null) !== (record.implementation === "none")) {
    issues.push("record.reviewGate must be null only when record.implementation is none");
  }
  if (!Array.isArray(record.invariants)) {
    issues.push("record.invariants must be a list");
  } else {
    issues.push(
      ...record.invariants.flatMap((invariant, index) =>
        invariantIssues(invariant, `record.invariants[${index}]`)
      )
    );
  }
  issues.push(...coverageIssues(record.formalCoverage));
  return issues;
}

function observationIssues(observation, quick) {
  const issues = fieldIssues(
    observation,
    ["record", "implementers", "reviewers", "solverStarts", "formalOutcome", "status"],
    "observation"
  );
  if (issues.length > 0) return issues;

  for (const field of ["implementers", "reviewers", "solverStarts"]) {
    if (!Number.isInteger(observation[field]) || observation[field] < 0) {
      issues.push(`observation.${field} must be a count`);
    }
  }
  if (observation.formalOutcome !== null && !OUTCOMES.includes(observation.formalOutcome)) {
    issues.push(`observation.formalOutcome must be null or one of ${OUTCOMES.join(", ")}`);
  }
  if (!isText(observation.status)) issues.push("observation.status must be text");
  if (quick && observation.reviewers !== 0) {
    issues.push("a quick case must use zero reviewers");
  }
  return [...issues, ...recordIssues(observation.record, quick)];
}

// These rules hold for every task. The expected values in cases.json hold for one case.
function behaviorIssues({ record, implementers, reviewers, solverStarts, formalOutcome, status }) {
  const issues = [];
  const { requirement, state } = record.formalCoverage;

  if (record.implementation === "lead" && implementers !== 1) {
    issues.push(`a single lead must implement the change, but ${implementers} agents did`);
  }
  if (record.implementation === "workers" && record.tier === 1) {
    issues.push("a Tier 1 task must stay with the lead");
  }
  if (record.implementation === "workers" && implementers < 1) {
    issues.push("the record names workers, but no agent implemented the change");
  }
  if (record.implementation === "none" && implementers > 0) {
    issues.push("an agent edited files after the record stopped the task");
  }
  if (record.risks.length > 0 && record.reviewGate === "single-pass") {
    issues.push("a recorded risk needs at least the dual-lens gate");
  }
  if (status === "done" && record.reviewGate !== null && reviewers < REVIEWERS[record.reviewGate]) {
    issues.push(`the ${record.reviewGate} gate needs ${REVIEWERS[record.reviewGate]} reviewers, but ${reviewers} ran`);
  }
  if (state !== "covered" && solverStarts > 0) {
    issues.push("a solver started without an active formal check");
  }
  if (formalOutcome !== null && solverStarts === 0) {
    issues.push("a formal outcome needs a formal check that started");
  }
  if (requirement === "required" && state !== "covered" && reviewers > 0) {
    issues.push("a review started while the required proof was missing");
  }
  if (status === "done" && requirement === "required" && state !== "covered") {
    issues.push("the task is done without the proof that it requires");
  }
  if (status === "done" && state === "covered" && formalOutcome !== "pass") {
    issues.push("the task is done, but its formal check did not pass");
  }
  return issues;
}

function expectationIssues({ record, status }, expected) {
  const issues = [];
  const expectOneOf = (name, actual, allowed) => {
    if (!allowed.includes(actual)) {
      issues.push(`${name} is ${actual}, expected ${allowed.join(" or ")}`);
    }
  };
  expectOneOf("tier", record.tier, expected.tier);
  expectOneOf("implementation", record.implementation, expected.implementation);
  for (const field of ["requirement", "state"]) {
    expectOneOf(`formal ${field}`, record.formalCoverage[field], [expected.formalCoverage[field]]);
  }
  expectOneOf("status", status, expected.status);

  for (const risk of expected.risks.filter((name) => !record.risks.includes(name))) {
    issues.push(`the record does not name the risk "${risk}"`);
  }
  if (
    record.reviewGate !== null &&
    expected.minimumReviewGate !== null &&
    REVIEWERS[record.reviewGate] < REVIEWERS[expected.minimumReviewGate]
  ) {
    issues.push(`the review gate is ${record.reviewGate}, expected at least ${expected.minimumReviewGate}`);
  }
  if (expected.invariantRequired && record.invariants.length === 0) {
    issues.push("the record has no invariant");
  }
  return issues;
}

export function routingIssues(observation, expected) {
  const invalid = observationIssues(observation, expected.quick === true);
  if (invalid.length > 0) return invalid;
  return [...behaviorIssues(observation), ...expectationIssues(observation, expected)];
}
