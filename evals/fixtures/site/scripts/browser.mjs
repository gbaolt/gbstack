// Runs steps against the app in headless Chrome. See .agents/skills/verify/SKILL.md.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { createApp } from "../server.mjs";

const chrome = [process.env.EVAL_CHROME, "/opt/google/chrome/chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
if (!chrome) {
	console.error("Chrome was not found. Set EVAL_CHROME to its path.");
	process.exit(1);
}

const server = createApp();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const profile = mkdtempSync(join(tmpdir(), "atlas-chrome-"));
const browser = spawn(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });

try {
	const portFile = join(profile, "DevToolsActivePort");
	for (let i = 0; i < 100 && !(existsSync(portFile) && readFileSync(portFile, "utf8").includes("\n")); i++) await sleep(100);
	const port = readFileSync(portFile, "utf8").split("\n")[0];
	const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
	const socket = new WebSocket(page.webSocketDebuggerUrl);
	await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
	const waiting = new Map();
	let id = 0;
	socket.onmessage = ({ data }) => {
		const message = JSON.parse(data);
		waiting.get(message.id)?.(message);
		waiting.delete(message.id);
	};
	const send = (method, params = {}) =>
		new Promise((resolve, reject) => {
			waiting.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
			socket.send(JSON.stringify({ id, method, params }));
		});
	const evaluate = async (expression) => {
		const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
		if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
		return result.unserializableValue === "-0" ? 0 : (result.value ?? result.unserializableValue);
	};

	const steps = {
		size: (value) => {
			const [width, height] = value.split("x").map(Number);
			return send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
		},
		goto: async (path) => {
			await send("Page.navigate", { url: origin + path });
			for (let i = 0; i < 50; i++) {
				await sleep(100);
				if (await evaluate(`location.origin === ${JSON.stringify(origin)} && document.readyState === "complete"`)) return;
			}
			throw new Error(`${path} did not load`);
		},
		click: async (selector) => {
			await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
			await sleep(300);
		},
		eval: async (expression) => console.log(`${expression} = ${JSON.stringify(await evaluate(expression))}`),
		shot: async (file) => {
			const { data } = await send("Page.captureScreenshot", { format: "png" });
			mkdirSync(dirname(file), { recursive: true });
			writeFileSync(file, Buffer.from(data, "base64"));
			console.log(`Saved ${file}`);
		},
	};

	const args = process.argv.slice(2);
	for (let i = 0; i < args.length; i += 2) {
		const step = steps[args[i].replace(/^--/, "")];
		if (!step || args[i + 1] === undefined) throw new Error(`Unknown or incomplete step: ${args[i]}`);
		await step(args[i + 1]);
	}
	socket.close();
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
} finally {
	const closed = new Promise((resolve) => browser.once("exit", resolve));
	browser.kill();
	await Promise.race([closed, sleep(3000)]);
	server.close();
	server.closeAllConnections();
	try {
		rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	} catch {}
}
