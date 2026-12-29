#!/usr/bin/env node
// Identifies the working tree under review and decides whether its recorded results allow delivery.
// references/candidate.md documents the commands and the manifest.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const USAGE = `Usage:
  candidate.mjs freeze
  candidate.mjs lanes <manifest>
  candidate.mjs gate [--committed] <manifest>`;

// An install that copies only the skills has no scripts directory. Results with inputs are then stale.
const digestPaths = await import("../../../scripts/workflow/digest.mjs").then(
  (module) => module.digestPaths,
  () => null
);

const OUTCOMES = ["pass", "fail", "stale", "inconclusive", "not-applicable"];
const INTEGRATED_CHECK = "verify:integrated";
const UI_REVIEW = "review:ui";
const REVIEWS_BY_GATE = {
  "single-pass": ["review:combined"],
  "dual-lens": ["review:correctness", "review:quality"],
  council: ["review:council"],
};
const FORMAL_REQUIREMENTS = ["none", "applicable", "required"];
const FORMAL_STATES = ["not-applicable", "covered", "gap"];
// Generated tests cover only the inputs that ran, so they never satisfy a formal requirement.
const FORMAL_METHODS = ["model", "bounded-code", "code-proof"];

function git(args, options = {}) {
  return execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 256 * 1024 * 1024,
    ...options,
  });
}

function repoRoot() {
  return git(["rev-parse", "--show-toplevel"]).replace(/\r?\n$/, "");
}

function treeDigest(tree) {
  return `sha256:${createHash("sha256").update(tree).digest("hex")}`;
}

// Asks each submodule directly, because its own configuration can hide untracked files from the parent.
function assertCleanSubmodules(root) {
  const status = "git status --porcelain --untracked-files=all --ignore-submodules=none";
  if (git(["submodule", "--quiet", "foreach", "--recursive", status], { cwd: root }).trim() !== "") {
    throw new Error("a submodule has uncommitted changes, which the candidate tree cannot include");
  }
}

// Builds the tree in a temporary index, so the user's staged changes stay as they are.
// Starting from the staged tree keeps files that the user added with `git add -f`.
function freeze(root) {
  assertCleanSubmodules(root);
  const stagedTree = git(["write-tree"], { cwd: root }).trim();
  const indexDir = fs.mkdtempSync(path.join(os.tmpdir(), "gbstack-candidate-"));
  try {
    const options = {
      cwd: root,
      env: { ...process.env, GIT_INDEX_FILE: path.join(indexDir, "index") },
    };
    git(["read-tree", stagedTree], options);
    git(["add", "-A"], options);
    const tree = git(["write-tree"], options).trim();
    const revision = git(["rev-parse", "HEAD"], { cwd: root }).trim();
    return { revision, tree, inputDigest: treeDigest(tree) };
  } finally {
    fs.rmSync(indexDir, { recursive: true, force: true });
  }
}

function isText(value) {
  return typeof value === "string" && value.trim() !== "";
}

function isTextList(value) {
  return Array.isArray(value) && value.length > 0 && value.every(isText);
}

function entryIssues(entry) {
  const issues = [];
  for (const field of ["checkId", "owner", "command"]) {
    if (!isText(entry?.[field])) issues.push(`${field} must be text`);
  }
  if (issues.length > 0) return issues;

  if (!Array.isArray(entry.resources) || !entry.resources.every(isText)) {
    issues.push("resources must be a list, which can be empty");
  }
  if (entry.outcome !== null && !OUTCOMES.includes(entry.outcome)) {
    issues.push(`outcome must be null or one of ${OUTCOMES.join(", ")}`);
  }
  if (entry.inputs !== undefined) {
    if (!isTextList(entry.inputs)) issues.push("inputs must be a list of paths");
    if (!/^(verify|formal):/.test(entry.checkId) || entry.checkId === INTEGRATED_CHECK) {
      issues.push("only a focused verify check or a formal check can have inputs");
    }
  }
  if (entry.carry !== undefined) {
    const { tree, files, reason } = entry.carry ?? {};
    if (!isText(tree) || !isTextList(files) || !isText(reason)) {
      issues.push("carry needs a tree, a list of files, and a reason");
    }
    if (!entry.checkId.startsWith("review:")) issues.push("only a review can have carry");
  }
  return issues;
}

function readManifest(file) {
  const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
  const issues = [];
  if (!Object.hasOwn(REVIEWS_BY_GATE, manifest?.reviewGate)) {
    issues.push(`reviewGate must be one of ${Object.keys(REVIEWS_BY_GATE).join(", ")}`);
  }
  const { requirement, state, reason } = manifest?.formalCoverage ?? {};
  if (!FORMAL_REQUIREMENTS.includes(requirement) || !FORMAL_STATES.includes(state) || !isText(reason)) {
    issues.push("formalCoverage needs a valid requirement, a valid state, and a reason");
  }
  if (!Array.isArray(manifest?.required) || !manifest.required.every(isText)) {
    issues.push("required must be a list of check IDs, which can be empty");
  }
  if (!Array.isArray(manifest?.checks)) {
    issues.push("checks must be a list");
  } else {
    const seen = new Set();
    manifest.checks.forEach((entry, index) => {
      const label = isText(entry?.checkId) ? entry.checkId : `checks[${index}]`;
      issues.push(...entryIssues(entry).map((issue) => `${label}: ${issue}`));
      if (seen.has(label)) issues.push(`${label}: only one entry can own a check`);
      seen.add(label);
    });
  }
  if (manifest?.reReviewWaiver !== undefined) {
    const { reviewedTree, request, fixLedgerPath } = manifest.reReviewWaiver ?? {};
    if (!isText(reviewedTree) || !isText(request) || !isText(fixLedgerPath)) {
      issues.push("reReviewWaiver needs reviewedTree, request, and fixLedgerPath");
    }
  }
  if (issues.length > 0) throw new Error(`the manifest is invalid: ${issues.join("; ")}`);
  return manifest;
}

// Checks that share a resource, directly or through another check, go in the same lane.
function lanes(checks) {
  let result = [];
  for (const { checkId, resources } of checks.filter(({ outcome }) => outcome === null)) {
    const shares = (lane) => resources.some((resource) => lane.resources.has(resource));
    const joined = result.filter(shares);
    const lane = {
      checkIds: [...joined.flatMap(({ checkIds }) => checkIds), checkId],
      resources: new Set([...joined.flatMap((other) => [...other.resources]), ...resources]),
    };
    result = [...result.filter((other) => !joined.includes(other)), lane];
  }
  return result.map(({ checkIds }) => checkIds);
}

function changedFiles(root, fromTree, toTree) {
  return git(["diff-tree", "-r", "-z", "--name-only", "--no-renames", fromTree, toTree], { cwd: root })
    .split("\0")
    .filter(Boolean);
}

// Returns why the result does not describe the candidate, or null when it does.
function freshnessBlocker(root, candidate, { inputDigest, inputs, carry }) {
  if (inputs) {
    if (!digestPaths) return "stale, because this install cannot compute its input digest";
    try {
      if (digestPaths(root, inputs) === inputDigest) return null;
    } catch (error) {
      return `stale, because its inputs cannot be read: ${error.message}`;
    }
    return "stale, because its inputs changed after it ran";
  }
  if (inputDigest === candidate.inputDigest) return null;
  if (carry) {
    if (treeDigest(carry.tree) !== inputDigest) return "stale, because carry names a different tree";
    let changed;
    try {
      changed = changedFiles(root, carry.tree, candidate.tree);
    } catch {
      return "stale, because the tree that carry names cannot be read";
    }
    const uncovered = changed.filter((file) => !carry.files.includes(file));
    if (uncovered.length === 0) return null;
    return `stale, because carry does not cover these changes: ${uncovered.join(", ")}`;
  }
  return "stale, because the candidate changed after it ran";
}

function readCoverage(root, checkId) {
  const skill = `.agents/skills/${checkId.slice("formal:".length)}`;
  try {
    const { method, sourcePaths } = JSON.parse(
      fs.readFileSync(path.join(root, skill, "coverage.json"), "utf8")
    );
    return { method, inputs: [skill, ...sourcePaths] };
  } catch {
    return null;
  }
}

// A formal check reads raw bytes and ignored files, which the candidate tree does not record.
function formalInputsBlocker(root, { checkId, inputs = [] }) {
  const coverage = readCoverage(root, checkId);
  if (!coverage) return "its coverage.json cannot be read";
  const missing = coverage.inputs.filter((input) => !inputs.includes(input));
  return missing.length > 0 ? `inputs must also name ${missing.join(", ")}` : null;
}

function isFile(file) {
  return fs.statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;
}

function resultBlocker(root, candidate, entry) {
  if (entry.outcome === null) return "no result";
  if (entry.outcome !== "pass") return `${entry.outcome}: ${entry.reason ?? "no reason recorded"}`;
  if (!isText(entry.evidencePath) || !isFile(path.resolve(root, entry.evidencePath))) {
    return "a pass needs an evidence file";
  }
  const formalBlocker = entry.checkId.startsWith("formal:") ? formalInputsBlocker(root, entry) : null;
  return formalBlocker ?? freshnessBlocker(root, candidate, entry);
}

function canWaiveReview(root, candidate, waiver, entry) {
  if (!waiver?.valid || !entry.checkId.startsWith("review:")) return false;
  if (entry.outcome !== "pass" && entry.outcome !== "fail") return false;
  if (entry.outcome === "fail" && waiver.reviewedTree === candidate.tree) return false;
  if (!isText(entry.evidencePath) || !isFile(path.resolve(root, entry.evidencePath))) return false;
  return entry.inputDigest === waiver.reviewedDigest;
}

function gate(root, { reviewGate, formalCoverage, required: planned, checks, reReviewWaiver }, { committed }) {
  const candidate = freeze(root);
  const blockers = [];
  const waived = [];
  const block = (checkId, reason) => blockers.push({ checkId, reason });
  const required = new Set([INTEGRATED_CHECK, ...REVIEWS_BY_GATE[reviewGate], ...planned]);

  let waiver = null;
  if (reReviewWaiver) {
    let valid = true;
    let unreviewedFiles = [];
    if (!isFile(path.resolve(root, reReviewWaiver.fixLedgerPath))) {
      block("reReviewWaiver", "fixLedgerPath cannot be read");
      valid = false;
    }
    try {
      unreviewedFiles = changedFiles(root, reReviewWaiver.reviewedTree, candidate.tree);
    } catch {
      block("reReviewWaiver", "reviewedTree cannot be read");
      valid = false;
    }
    waiver = {
      valid,
      reviewedTree: reReviewWaiver.reviewedTree,
      reviewedDigest: treeDigest(reReviewWaiver.reviewedTree),
      unreviewedFiles,
    };
  }

  for (const checkId of new Set([...required, UI_REVIEW])) {
    if (!checks.some((entry) => entry.checkId === checkId)) block(checkId, "no entry");
  }

  const formalRequired = formalCoverage.requirement === "required" || formalCoverage.state === "covered";
  const hasProof = [...required].some(
    (checkId) =>
      checkId.startsWith("formal:") && FORMAL_METHODS.includes(readCoverage(root, checkId)?.method)
  );
  if (formalRequired && !hasProof) {
    block("formal:*", "required names no check whose method satisfies the formal requirement");
  }

  for (const entry of checks) {
    const excluded = entry.outcome === "not-applicable" && isText(entry.reason);
    if (excluded && !required.has(entry.checkId)) continue;
    const reason = resultBlocker(root, candidate, entry);
    if (!reason) continue;
    if (canWaiveReview(root, candidate, waiver, entry)) {
      waived.push({
        checkId: entry.checkId,
        reason: `${entry.outcome} on reviewedTree; re-review waived by user`,
      });
      continue;
    }
    block(entry.checkId, reason);
  }

  if (committed && git(["rev-parse", "HEAD^{tree}"], { cwd: root }).trim() !== candidate.tree) {
    block("commit", "the committed tree differs from the candidate");
  }
  const deliverable = blockers.length === 0;
  const ready = deliverable && waived.length === 0;
  const result = { ready, deliverable, ...candidate, blockers };
  if (waiver) {
    result.waived = waived;
    result.unreviewedFiles = waiver.unreviewedFiles;
  }
  return result;
}

function run([command, ...args]) {
  if (command === "freeze" && args.length === 0) return freeze(repoRoot());
  if (command === "lanes" && args.length === 1) return lanes(readManifest(args[0]).checks);
  if (command === "gate") {
    const files = args.filter((arg) => arg !== "--committed");
    if (files.length === 1) {
      const options = { committed: args.includes("--committed") };
      return gate(repoRoot(), readManifest(files[0]), options);
    }
  }
  throw new Error(USAGE);
}

try {
  const result = run(process.argv.slice(2));
  console.log(JSON.stringify(result));
  if (result.deliverable === false) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
