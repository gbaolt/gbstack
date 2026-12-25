#!/usr/bin/env node
// Runs one formal check and prints one compact JSON check result.
// Exit codes: 0 for pass, 1 for fail, 2 for every other outcome.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(SCRIPT_DIR, "..");
const AREA = path.basename(SKILL_DIR);

// "model" checks a separate description. The other methods execute or analyze the covered code.
const METHODS = ["model", "bounded-code", "code-proof", "generated-tests"];
const STATUSES = ["draft", "active"];
const TOOL_OUTCOMES = ["pass", "fail", "inconclusive"];

function git(root, args) {
  return execFileSync("git", ["-C", root, "--literal-pathspecs", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function gitSucceeds(root, args) {
  try {
    git(root, args);
    return true;
  } catch {
    return false;
  }
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

function isRegularFile(file) {
  return fs.lstatSync(file, { throwIfNoEntry: false })?.isFile() ?? false;
}

function isRepoRelative(sourcePath) {
  return sourcePath === path.posix.normalize(sourcePath) && !/^(\/|\.\.(\/|$))|\\/.test(sourcePath);
}

function readCoverage() {
  const coverage = JSON.parse(fs.readFileSync(path.join(SKILL_DIR, "coverage.json"), "utf8"));
  const problems = [];

  for (const field of ["property", "toolVersion", "command"]) {
    if (!isNonEmptyString(coverage[field])) problems.push(`${field} must be a non-empty string`);
  }
  for (const field of ["sourcePaths", "symbols", "assumptions"]) {
    const list = coverage[field];
    if (!Array.isArray(list) || list.length === 0 || !list.every(isNonEmptyString)) {
      problems.push(`${field} must be a non-empty array of strings`);
    }
  }
  if (problems.length === 0 && !coverage.sourcePaths.every(isRepoRelative)) {
    problems.push("sourcePaths must be relative to the repository root, with / separators");
  }
  if (coverage.area !== AREA) problems.push(`area must match the skill directory name, ${AREA}`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(AREA) || /^verify(-|$)/.test(AREA)) {
    problems.push("area must be kebab-case and must not be verify or start with verify-");
  }
  if (!METHODS.includes(coverage.method)) problems.push(`method must be one of ${METHODS.join(", ")}`);
  if (!STATUSES.includes(coverage.status)) problems.push(`status must be one of ${STATUSES.join(", ")}`);
  if (!(Number.isFinite(coverage.bounds?.timeBudgetSeconds) && coverage.bounds.timeBudgetSeconds > 0)) {
    problems.push("bounds.timeBudgetSeconds must be a positive number");
  }
  // A branch name or HEAD would move with the code and hide drift.
  if (!/^[0-9a-f]{40}([0-9a-f]{24})?$/.test(coverage.syncCommit)) {
    problems.push("syncCommit must be a full commit SHA");
  }

  if (problems.length > 0) throw new Error(`coverage.json is invalid: ${problems.join("; ")}`);
  return coverage;
}

// Compares content directly, because git diff trusts index flags such as assume-unchanged.
function matchesCommit(root, syncCommit, sourcePath) {
  if (!isRegularFile(path.join(root, sourcePath))) return false;
  try {
    const committed = git(root, ["rev-parse", "--verify", `${syncCommit}:${sourcePath}`]);
    // The filtered hash accounts for line-ending conversion. The raw hash covers files committed with CRLF.
    return (
      git(root, ["hash-object", "--", sourcePath]) === committed ||
      git(root, ["hash-object", "--no-filters", "--", sourcePath]) === committed
    );
  } catch {
    return false;
  }
}

function findDrift(root, { syncCommit, sourcePaths }) {
  if (!gitSucceeds(root, ["cat-file", "-e", `${syncCommit}^{commit}`])) {
    return `syncCommit ${syncCommit} is not in this repository`;
  }
  const drifted = sourcePaths.filter((sourcePath) => !matchesCommit(root, syncCommit, sourcePath));
  return drifted.length > 0 ? `covered files differ from syncCommit: ${drifted.join(", ")}` : null;
}

function skillFiles(dir = SKILL_DIR) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === ".tools" ? [] : skillFiles(entryPath);
    if (!entry.isFile()) throw new Error(`${entryPath} must be a regular file`);
    return [entryPath];
  });
}

function digestInputs(root, { sourcePaths }) {
  const files = [...skillFiles(), ...sourcePaths.map((sourcePath) => path.join(root, sourcePath))];
  const digest = createHash("sha256");
  for (const file of [...new Set(files)].sort()) {
    const content = isRegularFile(file) ? createHash("sha256").update(fs.readFileSync(file)).digest("hex") : "missing";
    digest.update(`${path.relative(root, file).split(path.sep).join("/")}\0${content}\0`);
  }
  return digest.digest("hex");
}

// A run that does not start or finish is inconclusive before the adapter reads any output.
function runTool({ command, args, cwd }, timeBudgetSeconds, logPath) {
  const log = fs.openSync(logPath, "w");
  let run;
  try {
    run = spawnSync(command, args, {
      cwd,
      stdio: ["ignore", log, log],
      timeout: timeBudgetSeconds * 1000,
      killSignal: "SIGKILL",
      windowsHide: true,
    });
  } finally {
    fs.closeSync(log);
  }

  if (run.error?.code === "ENOENT") throw new Error(`${command} is not installed`);
  if (run.error?.code === "ETIMEDOUT") {
    throw new Error(`the search exhausted its budget of ${timeBudgetSeconds} seconds`);
  }
  if (run.error) throw run.error;
  if (run.status === null) throw new Error(`${command} was stopped by ${run.signal}`);
  return { exitCode: run.status, output: fs.readFileSync(logPath, "utf8") };
}

function judge(verdict, { drift, status }) {
  if (!TOOL_OUTCOMES.includes(verdict?.outcome)) {
    return { outcome: "inconclusive", reason: "tool.mjs returned an unknown outcome" };
  }
  if (verdict.outcome === "pass" && drift) {
    return { outcome: "stale", reason: `${drift}. The tool passed, but nobody confirmed the coverage.` };
  }
  if (verdict.outcome === "pass" && status === "draft") {
    return { outcome: "inconclusive", reason: "the tool passed, but this skill is still a draft" };
  }
  return { outcome: verdict.outcome, reason: drift ? `${verdict.reason}. Also, ${drift}` : verdict.reason };
}

async function check(result) {
  const { values } = parseArgs({
    options: { owner: { type: "string" }, "evidence-dir": { type: "string" } },
  });
  result.owner = values.owner ?? result.owner;

  const root = path.resolve(SKILL_DIR, git(SKILL_DIR, ["rev-parse", "--show-cdup"]));
  result.revision = git(root, ["rev-parse", "HEAD"]);

  const coverage = readCoverage();
  result.command = coverage.command;
  result.method = coverage.method;
  result.inputDigest = digestInputs(root, coverage);

  const drift = findDrift(root, coverage);
  // A model cannot see a code change, so its result says nothing about drifted code.
  if (drift && coverage.method === "model") return { outcome: "stale", reason: drift };

  const tool = await import(pathToFileURL(path.join(SCRIPT_DIR, "tool.mjs")));
  if (tool.toolVersion !== coverage.toolVersion) {
    throw new Error(`coverage.json records ${coverage.toolVersion}, but tool.mjs runs ${tool.toolVersion}`);
  }

  const evidenceParent = path.resolve(values["evidence-dir"] ?? os.tmpdir());
  fs.mkdirSync(evidenceParent, { recursive: true });
  // Physical paths, so a link cannot place evidence inside the skill.
  const fromSkill = path.relative(fs.realpathSync.native(SKILL_DIR), fs.realpathSync.native(evidenceParent));
  if (!path.isAbsolute(fromSkill) && fromSkill.split(path.sep)[0] !== "..") {
    throw new Error("--evidence-dir must be outside the skill directory");
  }
  const evidenceDir = fs.mkdtempSync(path.join(evidenceParent, `formal-${AREA}-`));

  const invocation = tool.prepare({ root, skillDir: SKILL_DIR, evidenceDir, coverage });
  result.evidencePath = path.join(evidenceDir, "tool.log");
  const run = runTool(invocation, coverage.bounds.timeBudgetSeconds, result.evidencePath);

  if (digestInputs(root, coverage) !== result.inputDigest) {
    return { outcome: "stale", reason: "the inputs changed while the tool ran" };
  }
  return judge(tool.classify(run), { drift, status: coverage.status });
}

const result = {
  checkId: `formal:${AREA}`,
  owner: "lead",
  revision: null,
  inputDigest: null,
  command: null,
  method: null,
  outcome: "inconclusive",
  reason: null,
  evidencePath: null,
};
try {
  Object.assign(result, await check(result));
} catch (error) {
  result.reason = error.message;
}
console.log(JSON.stringify(result));
process.exitCode = { pass: 0, fail: 1 }[result.outcome] ?? 2;
