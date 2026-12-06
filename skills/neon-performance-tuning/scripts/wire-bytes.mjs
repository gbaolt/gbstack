#!/usr/bin/env node
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import path from "node:path";

const USAGE = `Usage: node wire-bytes.mjs <url> [--scenario <file.mjs>] [--runs <n>] [--quiet-ms <ms>] [--out <file.json>]

Loads <url> in a fresh headless Chromium context per run, with an empty cache and
service workers blocked, and counts the bytes every HTTP request sends and receives.
A scenario module default-exports async (page, url) => {} and drives the user flow.
Without one, the run loads <url>. After the scenario, the run waits until no request is
in flight and none has started for --quiet-ms (default 1000), for at most 30 seconds.
Playwright resolves from the current directory, so run this from the target repo.`;

const CATEGORY_BY_RESOURCE_TYPE = {
  document: "document",
  script: "script",
  stylesheet: "style",
  image: "image",
  font: "font",
  fetch: "api",
  xhr: "api",
  media: "media",
};

function parseArgs(argv) {
  const args = { runs: 3, quietMs: 1000 };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === "--scenario") args.scenario = argv[++i];
    else if (flag === "--runs") args.runs = Number(argv[++i]);
    else if (flag === "--quiet-ms") args.quietMs = Number(argv[++i]);
    else if (flag === "--out") args.out = argv[++i];
    else if (flag.startsWith("--")) throw new Error(`unknown flag ${flag}`);
    else args.url = flag;
  }
  if (!args.url) throw new Error("missing <url>");
  if (!Number.isInteger(args.runs) || args.runs < 1) throw new Error("--runs must be a positive integer");
  if (!Number.isFinite(args.quietMs) || args.quietMs < 0) throw new Error("--quiet-ms must be a non-negative number");
  return args;
}

function loadPlaywright() {
  const require = createRequire(path.join(process.cwd(), "noop.js"));
  try {
    return require("playwright");
  } catch {
    throw new Error("playwright is not installed in this directory. Run `npm i -D playwright` and `npx playwright install chromium`.");
  }
}

async function loadScenario(file) {
  if (!file) {
    return async (page, url) => {
      await page.goto(url);
    };
  }
  const mod = await import(pathToFileURL(path.resolve(file)).href);
  if (typeof mod.default !== "function") throw new Error(`${file} must default-export async (page, url) => {}`);
  return mod.default;
}

function emptyCounts() {
  return { requests: 0, sent: 0, received: 0 };
}

function add(counts, sent, received) {
  counts.requests += 1;
  counts.sent += sent;
  counts.received += received;
}

const DRAIN_LIMIT_MS = 30_000;

async function drain(network, quietMs) {
  const deadline = Date.now() + DRAIN_LIMIT_MS;
  while (Date.now() < deadline) {
    if (network.inFlight === 0 && Date.now() - network.lastEventAt >= quietMs) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function measureRun(browser, url, scenario, quietMs) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const pending = [];
  const network = { inFlight: 0, lastEventAt: Date.now() };
  let webSockets = 0;
  let failedRequests = 0;
  const settle = () => {
    network.inFlight -= 1;
    network.lastEventAt = Date.now();
  };

  context.on("request", () => {
    network.inFlight += 1;
    network.lastEventAt = Date.now();
  });
  context.on("requestfailed", () => {
    failedRequests++;
    settle();
  });
  const page = await context.newPage();
  page.on("websocket", () => webSockets++);
  context.on("requestfinished", (request) => {
    settle();
    pending.push(
      request.sizes().then((sizes) => ({
        category: CATEGORY_BY_RESOURCE_TYPE[request.resourceType()] ?? "other",
        sent: sizes.requestHeadersSize + sizes.requestBodySize,
        received: sizes.responseHeadersSize + sizes.responseBodySize,
      }))
    );
  });

  await scenario(page, url);
  await drain(network, quietMs);
  const unfinishedRequests = network.inFlight;
  await context.close();
  const finished = await Promise.all(pending);

  const total = emptyCounts();
  const byCategory = {};
  for (const { category, sent, received } of finished) {
    add(total, sent, received);
    add((byCategory[category] ??= emptyCounts()), sent, received);
  }
  return { total: { ...total, bytes: total.sent + total.received }, byCategory, webSockets, failedRequests, unfinishedRequests };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { chromium } = loadPlaywright();
  const scenario = await loadScenario(args.scenario);
  const browser = await chromium.launch();
  const samples = [];
  try {
    for (let i = 0; i < args.runs; i++) samples.push(await measureRun(browser, args.url, scenario, args.quietMs));
  } finally {
    await browser.close();
  }

  const totals = samples.map((s) => s.total.bytes).sort((a, b) => a - b);
  const medianBytes = totals[Math.floor(totals.length / 2)];
  const report = {
    url: args.url,
    scenario: args.scenario ?? "load and wait for network idle",
    runs: args.runs,
    medianBytes,
    spreadBytes: totals[totals.length - 1] - totals[0],
    medianRun: samples.find((s) => s.total.bytes === medianBytes),
    samples: samples.map((s) => s.total),
  };

  const json = JSON.stringify(report, null, 2);
  if (args.out) fs.writeFileSync(args.out, json + "\n");
  process.stdout.write(json + "\n");
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n\n${USAGE}\n`);
  process.exit(1);
});
