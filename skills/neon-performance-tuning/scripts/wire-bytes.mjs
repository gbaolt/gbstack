#!/usr/bin/env node
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import path from "node:path";

const USAGE = `Usage: node wire-bytes.mjs <url> [--scenario <file.mjs>] [--runs <n>] [--quiet-ms <ms>] [--ignore <regex>] [--screenshots <dir>] [--out <file.json>]

Loads <url> in a fresh headless Chromium context per run, with an empty cache and
service workers blocked, and counts the bytes every HTTP request sends and receives.
A scenario module default-exports async (page, url, shoot) => {} and drives the user flow.
It calls await shoot("<name>") on each page worth a screenshot.
Without one, the run loads <url>. After the scenario, the run waits until no request is
in flight and none has started for --quiet-ms (default 1000), for at most 30 seconds.
Requests whose URL matches --ignore are neither counted nor waited for.
--screenshots runs the scenario once more, unmeasured, and saves <dir>/<name>.png at
each shoot() call once the network is idle. Measured runs ignore shoot().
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

const DRAIN_LIMIT_MS = 30_000;

function parseArgs(argv) {
  const args = { runs: 3, quietMs: 1000 };
  const valueFlags = { "--scenario": "scenario", "--runs": "runs", "--quiet-ms": "quietMs", "--ignore": "ignore", "--screenshots": "screenshots", "--out": "out" };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag in valueFlags) {
      const value = argv[++i];
      if (value === undefined) throw new Error(`${flag} needs a value`);
      args[valueFlags[flag]] = value;
    } else if (flag.startsWith("--")) {
      throw new Error(`unknown flag ${flag}`);
    } else if (args.url) {
      throw new Error(`unexpected argument ${flag}`);
    } else {
      args.url = flag;
    }
  }
  if (!args.url) throw new Error("missing <url>");
  args.runs = Number(args.runs);
  args.quietMs = Number(args.quietMs);
  if (!Number.isInteger(args.runs) || args.runs < 1) throw new Error("--runs must be a positive integer");
  if (!Number.isFinite(args.quietMs) || args.quietMs < 0) throw new Error("--quiet-ms must be a non-negative number");
  args.ignore = args.ignore ? new RegExp(args.ignore) : null;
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
    return async (page, url, shoot) => {
      await page.goto(url);
      await shoot("page");
    };
  }
  const mod = await import(pathToFileURL(path.resolve(file)).href);
  if (typeof mod.default !== "function") throw new Error(`${file} must default-export async (page, url, shoot) => {}`);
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

async function drain(inFlight, lastEventAt, quietMs) {
  const deadline = Date.now() + DRAIN_LIMIT_MS;
  while (Date.now() < deadline) {
    if (inFlight.size === 0 && Date.now() - lastEventAt() >= quietMs) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

const skipShot = async () => {};

async function captureScreenshots(browser, url, scenario, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  await scenario(page, url, async (name) => {
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
  });
  await context.close();
}

async function measureRun(browser, url, scenario, { quietMs, ignore }) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const inFlight = new Set();
  const pending = [];
  const failedUrls = [];
  let lastEvent = Date.now();
  let webSockets = 0;
  let ignoredRequests = 0;

  const tracked = (request) => !ignore?.test(request.url());
  const settle = (request) => {
    inFlight.delete(request);
    lastEvent = Date.now();
  };

  context.on("page", (page) => page.on("websocket", () => webSockets++));
  context.on("request", (request) => {
    if (!tracked(request)) {
      ignoredRequests++;
      return;
    }
    inFlight.add(request);
    lastEvent = Date.now();
  });
  context.on("requestfailed", (request) => {
    if (!tracked(request)) return;
    failedUrls.push(request.url());
    settle(request);
  });
  context.on("requestfinished", (request) => {
    if (!tracked(request)) return;
    settle(request);
    pending.push(
      request.sizes().then((sizes) => ({
        url: request.url(),
        category: CATEGORY_BY_RESOURCE_TYPE[request.resourceType()] ?? "other",
        sent: sizes.requestHeadersSize + sizes.requestBodySize,
        received: sizes.responseHeadersSize + sizes.responseBodySize,
      }))
    );
  });

  const page = await context.newPage();
  await scenario(page, url, skipShot);
  await drain(inFlight, () => lastEvent, quietMs);
  const unfinishedUrls = [...inFlight].map((request) => request.url());
  const settled = await Promise.allSettled(pending);
  await context.close();

  const total = emptyCounts();
  const byCategory = {};
  let unmeasuredRequests = 0;
  for (const result of settled) {
    if (result.status === "rejected") {
      unmeasuredRequests++;
      continue;
    }
    const { category, sent, received } = result.value;
    add(total, sent, received);
    add((byCategory[category] ??= emptyCounts()), sent, received);
  }
  return {
    total: { ...total, bytes: total.sent + total.received },
    byCategory,
    failedUrls,
    unfinishedUrls,
    unmeasuredRequests,
    ignoredRequests,
    webSockets,
  };
}

function sum(samples, pick) {
  return samples.reduce((acc, sample) => acc + pick(sample), 0);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { chromium } = loadPlaywright();
  const scenario = await loadScenario(args.scenario);
  const browser = await chromium.launch();
  const samples = [];
  try {
    for (let i = 0; i < args.runs; i++) samples.push(await measureRun(browser, args.url, scenario, args));
    if (args.screenshots) await captureScreenshots(browser, args.url, scenario, args.screenshots);
  } finally {
    await browser.close();
  }

  const totals = samples.map((s) => s.total.bytes).sort((a, b) => a - b);
  const medianBytes = totals[Math.floor(totals.length / 2)];
  const report = {
    url: args.url,
    scenario: args.scenario ?? "load the url",
    runs: args.runs,
    medianBytes,
    spreadBytes: totals[totals.length - 1] - totals[0],
    failedRequests: sum(samples, (s) => s.failedUrls.length),
    unfinishedRequests: sum(samples, (s) => s.unfinishedUrls.length),
    unmeasuredRequests: sum(samples, (s) => s.unmeasuredRequests),
    ignoredRequests: sum(samples, (s) => s.ignoredRequests),
    webSockets: sum(samples, (s) => s.webSockets),
    medianRun: samples.find((s) => s.total.bytes === medianBytes),
    samples,
  };

  const json = JSON.stringify(report, null, 2);
  if (args.out) fs.writeFileSync(args.out, json + "\n");
  process.stdout.write(json + "\n");
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n\n${USAGE}\n`);
  process.exit(1);
});
