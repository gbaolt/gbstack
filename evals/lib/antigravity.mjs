// Runs an agent with the Antigravity CLI and turns its transcripts into Claude Code tool calls.
import { execFileSync } from "node:child_process";
import { copyFileSync, globSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { JUDGE_SCHEMA, filesRead, judgePrompt, readLines, skillTitles, start } from "./shared.mjs";

export const defaultModel = "gemini-4-neon";
export const defaultJudge = "claude-sonnet-5-5";
const BRAIN = ".gemini/antigravity-cli/brain";

// A new home folder leaves out personal settings, plugins, and the shell profile. The sign-in still works.
function isolate(root, env) {
	const home = join(root, "home");
	const roaming = join(home, "AppData", "Roaming");
	const local = join(home, "AppData", "Local");
	for (const dir of [roaming, local, join(home, "Documents")]) mkdirSync(dir, { recursive: true });
	return { home, env: { ...env, HOME: home, USERPROFILE: home, APPDATA: roaming, LOCALAPPDATA: local, AGY_CLI_DISABLE_AUTO_UPDATE: "1" } };
}

export async function run({ workspace, prompt, model, effort, env, timeoutMs, outDir }) {
	const root = dirname(workspace);
	const isolated = isolate(root, env);
	// The sandbox blocks writes to .git, but gb-agent needs them, so keep the Git folder outside the app during the run.
	const gitDir = join(root, "app-git");
	execFileSync("git", ["init", "-q", "--separate-git-dir", gitDir], { cwd: workspace, env });
	const args = ["--print", prompt, "--output-format", "stream-json", "--model", model, "--effort", effort, "--sandbox", "--dangerously-skip-permissions", "--no-server"];
	const { stdout, stderr, exitCode, timedOut } = await start("agy", args, { cwd: workspace, env: isolated.env, timeoutMs });
	rmSync(join(workspace, ".git"));
	renameSync(gitDir, join(workspace, ".git"));
	writeFileSync(join(outDir, "events.jsonl"), stdout);
	writeFileSync(join(outDir, "stderr.txt"), stderr);
	mkdirSync(join(outDir, "threads"));
	for (const path of globSync(`${BRAIN}/*/.system_generated/logs/transcript_full.jsonl`, { cwd: isolated.home })) {
		const id = basename(join(path, "../../.."));
		copyFileSync(join(isolated.home, path), join(outDir, "threads", `${id}.jsonl`));
	}
	const result = stdout.split("\n").findLast((line) => line.includes('"event":"result"'));
	const status = result && JSON.parse(result).result.status;
	const error = timedOut ? "timed out" : exitCode !== 0 || status !== "SUCCESS" ? `agy exited with ${exitCode}, status ${status ?? "missing"}` : null;
	return { error, sandbox: "agy --sandbox" };
}

// Transcripts store each argument as JSON inside a string.
function decode(value) {
	if (typeof value !== "string") return value;
	try {
		return JSON.parse(value);
	} catch {
		return value;
	}
}

function toCalls(name, input) {
	const path = input.Path ?? input.AbsolutePath ?? input.TargetFile;
	if (name === "run_command") return [{ name: "Bash", input: { command: input.CommandLine } }];
	if (name === "read_file" || name === "view_file") return [{ name: "Read", input: { file_path: path } }];
	if (name === "write_file" || name === "write_to_file") return [{ name: "Write", input: { file_path: path, content: input.Content ?? input.CodeContent ?? "" } }];
	if (path && /edit|replace/.test(name)) {
		const { Target, TargetContent, Path, AbsolutePath, TargetFile, ...changes } = input;
		return [{ name: "Edit", input: { file_path: path, new_string: Object.values(changes).map((v) => (typeof v === "string" ? v : JSON.stringify(v))).join("\n") } }];
	}
	if (name === "invoke_subagent") return (input.Subagents ?? [input]).map((agent) => ({ name: "Agent", input: { description: agent.Role ?? agent.TypeName, prompt: agent.Prompt } }));
	return [{ name, input }];
}

export function parse(outDir, plugin) {
	const events = readLines(join(outDir, "events.jsonl"));
	const titles = skillTitles(plugin);
	const threads = new Map(readdirSync(join(outDir, "threads")).map((file) => [basename(file, ".jsonl"), readLines(join(outDir, "threads", file))]));
	const rootId = events.find((e) => e.event === "init")?.conversation_id;
	const steps = events.map((e) => e.step_update).filter((s) => s && s.state !== "ACTIVE" && (s.step_type === "tool" || s.step_type === "subagent"));
	const gaps = [];
	const expected = new Set([rootId, ...steps.flatMap((s) => s.subagent_info?.subagents ?? []).map((agent) => agent.conversation_id)]);
	for (const lines of threads.values()) for (const line of lines) if (line.type === "GENERIC") for (const [, id] of (line.content ?? "").matchAll(/"conversationId":\s*"([\w-]+)"/g)) expected.add(id);
	for (const id of expected) if (!threads.has(id)) gaps.push(id ? `no transcript for conversation ${id}` : "Antigravity reported no conversation");

	const trace = [];
	const callsIn = (lines) => lines.flatMap((line) => line.tool_calls ?? []);
	for (const lines of threads.values()) {
		for (const line of lines) {
			for (const { name, args } of line.tool_calls ?? []) {
				const input = Object.fromEntries(Object.entries(args ?? {}).map(([key, value]) => [key, decode(value)]));
				for (const call of toCalls(name, input)) {
					trace.push(call);
					if (call.name === "Bash") for (const path of filesRead(call.input.command, "", titles)) trace.push({ name: "Read", input: { file_path: path } });
				}
			}
			if (line.type === "GENERIC") for (const path of filesRead("", line.content ?? "", titles)) trace.push({ name: "Read", input: { file_path: path } });
		}
	}
	const root = threads.get(rootId) ?? [];
	const logged = steps.filter((s) => s.conversation_id === rootId).length;
	if (logged > callsIn(root).length) gaps.push(`the stream shows ${logged} tool calls, but the transcript has ${callsIn(root).length}`);
	return {
		trace,
		gaps,
		lastMessage: root.findLast((line) => line.type === "PLANNER_RESPONSE" && line.content && !line.tool_calls?.length)?.content ?? "",
		subagents: trace.filter((call) => call.name === "Agent").length,
		usage: events.findLast((e) => e.event === "result")?.result.usage ?? null,
		costUsd: null,
	};
}

export async function judge(model, rubric, reply) {
	const root = mkdtempSync(join(tmpdir(), "gbstack-judge-"));
	try {
		const { env } = isolate(root, process.env);
		const args = ["--print", judgePrompt(rubric, reply), "--output-format", "json", "--json-schema", JSON.stringify(JUDGE_SCHEMA), "--model", model, "--effort", "low", "--sandbox", "--no-server"];
		const { stdout, stderr, exitCode } = await start("agy", args, { cwd: root, env, timeoutMs: 180_000 });
		if (exitCode !== 0) throw new Error((stderr || stdout).trim().split("\n").at(-1));
		const result = JSON.parse(stdout);
		const vote = result.structured_output ?? JSON.parse(result.response);
		if (typeof vote.pass !== "boolean") throw new Error("The judge returned no verdict");
		return vote;
	} finally {
		rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
	}
}
