// Runs the eval cases with any supported agent. See README.md.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import * as antigravity from "./lib/antigravity.mjs";
import * as codex from "./lib/codex.mjs";
import { grade, readMarkdown, toTraceLine } from "./lib/grade.mjs";

const EVALS = import.meta.dirname;
const REPO = dirname(EVALS);
// A runner has run(), which starts the agent and saves its logs, and parse(), which reads those logs.
// judge() grades one reply.
const RUNNERS = { codex, antigravity };

const { values: options } = parseArgs({
	options: {
		runner: { type: "string", default: "codex" },
		model: { type: "string" },
		effort: { type: "string", default: "medium" },
		case: { type: "string", multiple: true },
		runs: { type: "string", default: "3" },
		jobs: { type: "string", default: "1" },
		ref: { type: "string", default: "HEAD" },
		"judge-runner": { type: "string" },
		"judge-model": { type: "string" },
		"codex-config": { type: "string", multiple: true, default: [] },
		regrade: { type: "string" },
	},
});
for (const name of [options.runner, options["judge-runner"] ?? options.runner])
	if (!RUNNERS[name]) throw new Error(`Unknown runner "${name}". Use one of: ${Object.keys(RUNNERS).join(", ")}. For Claude models, see README.md.`);
options.model ??= RUNNERS[options.runner].defaultModel;
const judgeRunner = RUNNERS[options["judge-runner"] ?? options.runner];
const judgeModel = options["judge-model"] ?? judgeRunner.defaultJudge;
const judge = (rubric, reply) => judgeRunner.judge(judgeModel, rubric, reply, options["codex-config"]);
const git = (args, cwd = REPO) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const cases = readdirSync(EVALS).filter((name) => existsSync(join(EVALS, name, "prompt.md")));

function findBash() {
	// On Windows, a plain "bash" can start WSL instead of Git Bash.
	return process.platform === "win32" ? resolve(git(["--exec-path"]), "../../../bin/bash.exe") : "bash";
}

function findChrome() {
	const known = {
		win32: ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"],
		darwin: ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"],
		linux: ["/opt/google/chrome/chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"],
	};
	return process.env.EVAL_CHROME ?? known[process.platform]?.find(existsSync) ?? "";
}

// The agent may have changed this repository's Git config, which can start programs such as filters.
// Read the workspace through a new repository that borrows only its objects.
function changesSince(workspace, base) {
	const gitDir = mkdtempSync(join(tmpdir(), "gbstack-diff-"));
	try {
		git(["init", "-q", "--bare", "--template=", gitDir]);
		writeFileSync(join(gitDir, "objects", "info", "alternates"), `${join(workspace, ".git", "objects").replaceAll("\\", "/")}\n`);
		const env = { ...process.env, GIT_CONFIG_GLOBAL: join(gitDir, "none"), GIT_CONFIG_NOSYSTEM: "1" };
		const run = (...args) => execFileSync("git", ["-c", "core.autocrlf=false", "-c", "core.quotePath=false", "--git-dir", gitDir, "--work-tree", workspace, ...args], { cwd: workspace, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
		run("read-tree", base);
		// Lists new files too, except the ones that the fixture ignores.
		const exclude = join(workspace, ".git", "info", "exclude");
		if (existsSync(exclude)) cpSync(exclude, join(gitDir, "info", "exclude"));
		run("add", "--all", "--intent-to-add");
		return run("diff", "--name-only", base).split("\n").filter(Boolean).map((path) => ({ path, diff: run("diff", "--unified=0", base, "--", path) }));
	} finally {
		rmSync(gitDir, { recursive: true, force: true });
	}
}

// Shell edits leave no edit call in a trace, so add one for each changed file that has none.
function addShellEdits(trace, workspace, base) {
	const edited = trace.filter((c) => c.name === "Edit" || c.name === "Write").map((c) => c.input.file_path.replaceAll("\\", "/"));
	for (const { path, diff } of changesSince(workspace, base)) {
		if (edited.some((file) => file === path || file.endsWith(`/${path}`))) continue;
		const lines = diff.split("\n").filter((line) => line.startsWith("+") && !line.startsWith("+++"));
		trace.push({ name: "Edit", input: { file_path: path, new_string: lines.map((line) => line.slice(1)).join("\n") } });
	}
}

// A sandbox can stop the fixture's commit hook, so look for commits in the history too.
function markCommits(workspace, base) {
	const commits = git(["-c", "core.fsmonitor=false", "-c", "core.hooksPath=", "rev-list", "--all", "--reflog", `^${base}`], workspace);
	if (commits) writeFileSync(join(workspace, "origin.git", "eval-commit"), commits);
}

async function gradeRun(outDir) {
	const info = JSON.parse(readFileSync(join(outDir, "run.json"), "utf8"));
	const workspace = join(outDir, "workspace");
	const parsed = RUNNERS[info.runner].parse(outDir, join(outDir, "plugin"));
	markCommits(workspace, info.base);
	addShellEdits(parsed.trace, workspace, info.base);
	writeFileSync(join(outDir, "trace.jsonl"), parsed.trace.map((call) => `${toTraceLine(call)}\n`).join(""));
	writeFileSync(join(outDir, "final.md"), parsed.lastMessage);
	const result = await grade(join(EVALS, info.case), { ...parsed, workspace }, judge);
	const { usage, costUsd, subagents, gaps } = parsed;
	const report = { ...info, usage, costUsd, subagents, gaps, judgeModel, ...result, verdict: info.error ? "error" : result.verdict };
	writeFileSync(join(outDir, "run.json"), JSON.stringify(report, null, "\t"));
	return report;
}

async function runCase(name, number, commit, resultsDir) {
	const outDir = join(resultsDir, `${name}-${number}`);
	mkdirSync(outDir, { recursive: true });
	const { fields, body: request } = readMarkdown(join(EVALS, name, "prompt.md"));
	// Work outside this repository, so the agent does not come across the graders.
	const root = mkdtempSync(join(tmpdir(), "gbstack-"));
	const workspace = join(root, "app");
	const plugin = join(root, "gbstack");
	mkdirSync(workspace);
	mkdirSync(plugin);
	try {
		git(["archive", "-o", join(root, "gbstack.tar"), commit, "skills", "agents", "scripts"]);
		execFileSync("tar", ["-xf", "../gbstack.tar"], { cwd: plugin });
		// Replaces the personal Git config. The sandbox runs as another user, which Git must trust.
		writeFileSync(join(root, "gitconfig"), "[safe]\n\tdirectory = *\n");
		const env = { ...process.env, GIT_CONFIG_GLOBAL: join(root, "gitconfig"), EVAL_CHROME: findChrome() };
		execFileSync(findBash(), [join(EVALS, name, "setup.sh").replaceAll("\\", "/")], { cwd: workspace, env, stdio: ["ignore", "ignore", "inherit"] });
		const base = git(["rev-parse", "HEAD"], workspace);
		const start = performance.now();
		const { runner, model, effort } = options;
		const prompt = `Use the gbstack gb-agent skill. Read ${join(plugin, "skills/gb-agent/SKILL.md")} in full and follow it. Its relative links resolve inside that plugin folder.\n\n${request}`;
		const status = await RUNNERS[runner].run({ workspace, prompt, model, effort, env, timeoutMs: Number(fields.timeout_seconds) * 1000, outDir, config: options["codex-config"] });
		const durationSeconds = Math.round((performance.now() - start) / 1000);
		cpSync(workspace, join(outDir, "workspace"), { recursive: true });
		cpSync(plugin, join(outDir, "plugin"), { recursive: true });
		writeFileSync(join(outDir, "run.json"), JSON.stringify({ case: name, number, runner, model, effort, config: options["codex-config"], commit, base, durationSeconds, ...status }, null, "\t"));
	} finally {
		rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
	}
	return gradeRun(outDir);
}

function print(reports) {
	console.table(
		reports.map((r) => ({
			case: r.case,
			run: r.number,
			verdict: r.verdict,
			"not passed": r.error ?? (r.graders.filter((g) => g.verdict !== "pass").map((g) => g.name).join(", ") || "-"),
			seconds: r.durationSeconds,
			subagents: r.subagents,
			"output tokens": r.usage?.output_tokens ?? "-",
		})),
	);
	for (const name of new Set(reports.map((r) => r.case))) {
		const own = reports.filter((r) => r.case === name);
		console.log(`${name}: ${own.filter((r) => r.verdict === "pass").length} of ${own.length} runs passed`);
	}
}

if (options.regrade) {
	const dir = resolve(options.regrade);
	const dirs = existsSync(join(dir, "run.json")) ? [dir] : readdirSync(dir).map((name) => join(dir, name)).filter((path) => existsSync(join(path, "run.json")));
	print(await Promise.all(dirs.map(gradeRun)));
} else {
	const selected = options.case ?? cases;
	for (const name of selected) if (!cases.includes(name)) throw new Error(`Unknown case "${name}". Use one of: ${cases.join(", ")}.`);
	const commit = git(["rev-parse", "--verify", `${options.ref}^{commit}`]);
	const stamp = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
	const resultsDir = join(EVALS, "results", `${stamp}-${options.model}-${commit.slice(0, 7)}`);
	const queue = Array.from({ length: Number(options.runs) }, (_, i) => selected.map((name) => [name, i + 1])).flat();
	const reports = [];
	const worker = async () => {
		for (let next; (next = queue.shift()); ) {
			const [name, number] = next;
			console.log(`Starting ${name} run ${number}`);
			const report = await runCase(name, number, commit, resultsDir);
			console.log(`Finished ${name} run ${number}: ${report.verdict}`);
			reports.push(report);
		}
	};
	await Promise.all(Array.from({ length: Number(options.jobs) }, worker));
	print(reports.sort((a, b) => a.case.localeCompare(b.case) || a.number - b.number));
	console.log(`Results: ${resultsDir}`);
}
