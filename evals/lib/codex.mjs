// Runs an agent with `codex exec` and turns its logs into Claude Code tool calls.
import { globSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";
import { JUDGE_SCHEMA, filesRead, judgePrompt, readLines, skillTitles, start } from "./shared.mjs";

export const defaultModel = "gpt-6.3-astra";
export const defaultJudge = "gpt-6.2-sol";
const COMMON = ["exec", "--ignore-user-config", "--skip-git-repo-check"];
const overrides = (config) => config.flatMap((setting) => ["-c", setting]);

// The default sandbox blocks writes to .git, which would hide a commit from the graders.
const PERMISSIONS = [
	"-c", 'default_permissions="eval"',
	"-c", 'permissions.eval.filesystem={":root"="read",":tmpdir"="write",":project_roots"={"."="write",".git"="write"}}',
	...(process.platform === "win32" ? ["-c", 'windows.sandbox="elevated"'] : []),
];

export async function run({ workspace, prompt, model, effort, env, timeoutMs, outDir, config }) {
	const args = [...COMMON, ...overrides(config), ...PERMISSIONS, "--subagents", "--json", "-m", model, ...(effort ? ["--effort", effort] : []), "-"];
	const { stdout, stderr, exitCode, timedOut } = await start("codex", args, { input: prompt, cwd: workspace, env, timeoutMs });
	writeFileSync(join(outDir, "events.jsonl"), stdout);
	writeFileSync(join(outDir, "stderr.txt"), stderr);
	saveThreads(outDir);
	return { error: timedOut ? "timed out" : exitCode === 0 ? null : `codex exited with ${exitCode}`, sandbox: "codex permission profile, no network" };
}

const startedAgents = (items) => items.filter((i) => i.type === "SubAgentActivity" && i.kind === "started").map((i) => i.agent_thread_id);

// The event stream leaves out what subagents do. Their session files have it, so keep the items from each.
function saveThreads(outDir) {
	const events = readLines(join(outDir, "events.jsonl"));
	const threads = join(outDir, "threads");
	mkdirSync(threads, { recursive: true });
	const sessions = join(process.env.CODEX_HOME ?? join(homedir(), ".codex"), "sessions");
	const queue = events.filter((e) => e.type === "thread.started").map((e) => e.thread_id);
	for (const id of queue) {
		const [file] = globSync(`*/*/*/rollout-*-${id}.jsonl`, { cwd: sessions });
		if (!file) continue;
		const items = readLines(join(sessions, file)).filter((l) => l.payload?.type === "item_completed").map((l) => l.payload.item);
		writeFileSync(join(threads, `${id}.jsonl`), items.map((item) => `${JSON.stringify(item)}\n`).join(""));
		for (const child of startedAgents(items)) if (!queue.includes(child)) queue.push(child);
	}
}

const SILENT = new Set(["AgentMessage", "Reasoning", "UserMessage", "CollabAgentToolCall", "WebSearch", "Plan", "ContextCompaction", "ImageView"]);
const added = (diff = "") => diff.split("\n").filter((line) => line.startsWith("+") && !line.startsWith("+++")).map((line) => line.slice(1)).join("\n");

export function parse(outDir, plugin) {
	const events = readLines(join(outDir, "events.jsonl"));
	const titles = skillTitles(plugin);
	const trace = [];
	const gaps = [];
	const threads = new Map(readdirSync(join(outDir, "threads")).map((file) => [basename(file, ".jsonl"), readLines(join(outDir, "threads", file))]));
	const expected = new Set(events.filter((e) => e.type === "thread.started").map((e) => e.thread_id));
	for (const { item } of events) if (item?.type === "collab_tool_call" && item.tool === "spawn_agent") for (const id of item.receiver_thread_ids) expected.add(id);
	for (const items of threads.values()) for (const id of startedAgents(items)) expected.add(id);
	if (!expected.size) gaps.push("Codex reported no thread");
	for (const id of expected) if (!threads.has(id)) gaps.push(`no session file for thread ${id}`);

	const reviewFiles = (id) =>
		(threads.get(id) ?? []).filter((i) => i.type === "CommandExecution").flatMap((i) => filesRead(i.command.at(-1), i.aggregated_output ?? "", titles)).filter((path) => /review-(correctness|quality)\.md$/.test(path));
	const seen = new Set(); // A subagent's session file can repeat its parent's items.
	let subagents = 0;
	for (const item of [...threads.values()].flat()) {
		if (seen.has(item.id)) continue;
		seen.add(item.id);
		if (item.type === "CommandExecution") {
			const command = item.command.at(-1);
			trace.push({ name: "Bash", input: { command } });
			for (const path of filesRead(command, item.aggregated_output ?? "", titles)) trace.push({ name: "Read", input: { file_path: path } });
		} else if (item.type === "FileChange") {
			for (const [path, change] of Object.entries(item.changes)) {
				const text = change.content ?? added(change.unified_diff);
				trace.push(change.type === "add" ? { name: "Write", input: { file_path: path, content: text } } : { name: "Edit", input: { file_path: path, new_string: text } });
			}
		} else if (item.type === "SubAgentActivity") {
			if (item.kind !== "started") continue;
			subagents++;
			// Codex encrypts the brief, so describe a subagent by its name and the review guides it read.
			const description = [basename(item.agent_path).replaceAll("_", " "), ...new Set(reviewFiles(item.agent_thread_id))].join(", ");
			trace.push({ name: "Agent", input: { description } });
		} else if (item.type === "McpToolCall") {
			trace.push({ name: `mcp__${item.server}__${item.tool}`, input: item.arguments ?? {} });
		} else if (!SILENT.has(item.type)) gaps.push(`unknown Codex item ${item.type}`);
	}
	const spawns = events.filter((e) => e.type === "item.completed" && e.item.type === "collab_tool_call" && e.item.tool === "spawn_agent").length;
	if (spawns > subagents) gaps.push(`${spawns} subagent launches, but only ${subagents} in the session files`);
	const usage = events.findLast((e) => e.type === "turn.completed")?.usage ?? null;
	const lastMessage = events.findLast((e) => e.type === "item.completed" && e.item.type === "agent_message")?.item.text ?? "";
	return { trace, gaps, lastMessage, subagents, usage, costUsd: null };
}

export async function judge(model, rubric, reply, config) {
	const dir = mkdtempSync(join(tmpdir(), "gbstack-judge-"));
	try {
		writeFileSync(join(dir, "schema.json"), JSON.stringify(JUDGE_SCHEMA));
		const args = [...COMMON, ...overrides(config), "--ephemeral", "--no-subagents", "-s", "read-only", "-m", model, "--effort", "low", "--output-schema", "schema.json", "-o", "vote.json", "-"];
		const { exitCode, stderr } = await start("codex", args, { input: judgePrompt(rubric, reply), cwd: dir, env: process.env, timeoutMs: 120_000 });
		if (exitCode !== 0) throw new Error(stderr.trim().split("\n").at(-1));
		return JSON.parse(readFileSync(join(dir, "vote.json"), "utf8"));
	} finally {
		rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
	}
}
