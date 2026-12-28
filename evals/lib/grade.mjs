// Grades one run with the graders in graders/*.md, which `claude plugin eval` also reads.
import { existsSync, globSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Reads the flat frontmatter that the cases use. It is not a YAML parser.
export function readMarkdown(path) {
	const [, head, body] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(readFileSync(path, "utf8")) ?? [];
	if (head === undefined) throw new Error(`${path} has no frontmatter`);
	const fields = {};
	for (const line of head.split(/\r?\n/)) {
		if (!line.trim() || line.startsWith("#")) continue;
		const [, key, value] = /^(\w+):\s*(.*)$/.exec(line) ?? [];
		if (!key) throw new Error(`${path}: cannot read "${line}"`);
		if (value.startsWith("'")) fields[key] = value.slice(1, -1).replaceAll("''", "'");
		else if (value.startsWith('"')) fields[key] = JSON.parse(value);
		else fields[key] = value.trim();
	}
	return { fields, body: body.trim() };
}

const pass = { verdict: "pass" };
const fail = (reason) => ({ verdict: "fail", reason });
const unverifiable = (reason) => ({ verdict: "unverifiable", reason });

// `run` is { workspace, trace, gaps, lastMessage }. A gap is something the trace cannot show.
// With a gap, "it never happened" is unverifiable, but a call that did happen still counts.
async function check({ fields: grader, body }, run, judge) {
	const gap = run.gaps.length ? `The trace is incomplete: ${run.gaps.join("; ")}` : null;
	switch (grader.type) {
		case "file_exists": {
			const found = globSync(grader.path, { cwd: run.workspace }).some((path) => statSync(join(run.workspace, path)).isFile());
			return found === (grader.exists !== "false") ? pass : fail(`${grader.path} ${found ? "exists" : "does not exist"}`);
		}
		case "tool_used": {
			const matches = new RegExp(grader.input_match ?? "");
			const calls = run.trace.filter((call) => call.name === grader.tool && matches.test(JSON.stringify(call.input)));
			const min = Number(grader.min ?? 1);
			const max = Number(grader.max ?? Infinity);
			if (calls.length > max) return fail(`${calls.length} matching ${grader.tool} calls, first: ${JSON.stringify(calls[0].input).slice(0, 200)}`);
			if (gap && (calls.length < min || max < Infinity)) return unverifiable(gap);
			return calls.length >= min ? pass : fail(`${calls.length} matching ${grader.tool} calls, expected at least ${min}`);
		}
		case "regex": {
			const file = /^\{ source: file, path: (.+?) \}$/.exec(grader.target)?.[1];
			let text;
			if (file) text = existsSync(join(run.workspace, file)) ? readFileSync(join(run.workspace, file), "utf8") : "";
			else if (grader.target === "trace") {
				if (gap) return unverifiable(gap);
				text = run.trace.map(toTraceLine).join("\n");
			} else throw new Error(`Unsupported regex target: ${grader.target}`);
			return new RegExp(grader.pattern).test(text) ? pass : fail(`No match in ${file ?? "the trace"}`);
		}
		case "llm": {
			if (grader.focus !== "last_message") throw new Error(`Unsupported llm focus: ${grader.focus}`);
			if (!run.lastMessage) return unverifiable("The agent left no final message");
			try {
				const votes = await Promise.all([1, 2, 3].map(() => judge(body, run.lastMessage)));
				const passes = votes.filter((vote) => vote.pass).length;
				return passes >= 2 ? pass : fail(votes.find((vote) => !vote.pass).reason);
			} catch (error) {
				return unverifiable(`The judge failed: ${error.message}`);
			}
		}
		default:
			throw new Error(`Unsupported grader type: ${grader.type}`);
	}
}

// Trace graders match the lines that Claude Code writes, so every runner's calls take that shape.
export const toTraceLine = ({ name, input }) => JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", name, input }] } });

export async function grade(caseDir, run, judge) {
	const files = readdirSync(join(caseDir, "graders")).filter((file) => file.endsWith(".md")).sort();
	const graders = await Promise.all(
		files.map(async (file) => ({ name: file.slice(0, -3), ...(await check(readMarkdown(join(caseDir, "graders", file)), run, judge)) })),
	);
	const verdict = ["fail", "unverifiable"].find((v) => graders.some((g) => g.verdict === v)) ?? "pass";
	return { verdict, graders };
}
