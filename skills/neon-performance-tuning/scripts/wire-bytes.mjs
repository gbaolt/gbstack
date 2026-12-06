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
A run that never goes quiet counts toward "unsettledRuns".
Requests whose URL matches --ignore are neither counted nor waited for.
--screenshots runs the scenario once more, unmeasured, and saves <dir>/<name>.png at
each shoot() call once the network is quiet. In measured runs, shoot() waits for the
same quiet network without a screenshot, so both runs follow the same timing. A failed
screenshot run is recorded under "screenshots.error" and never discards the measurements.
Shots taken before the network went quiet are listed under "screenshots.unsettled".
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

function watchNetwork(context, ignore, { measure }) {
  const network = { inFlight: new Set(), pending: [], failedUrls: [], lastEventAt: Date.now(), ignoredRequests: 0, webSockets: 0 };
  const tracked = (request) => !ignore?.test(request.url());
  const settle = (request) => {
    network.inFlight.delete(request);
    network.lastEventAt = Date.now();
  };

  context.on("page", (page) => page.on("websocket", () => network.webSockets++));
  context.on("request", (request) => {
    if (!tracked(request)) {
      network.ignoredRequests++;
      return;
    }
    network.inFlight.add(request);
    network.lastEventAt = Date.now();
  });
  context.on("requestfailed", (request) => {
    if (!tracked(request)) return;
    network.failedUrls.push(request.url());
    settle(request);
  });
  context.on("requestfinished", (request) => {
    if (!tracked(request)) return;
    settle(request);
    if (!measure) return;
    network.pending.push(
      request.sizes().then(
        (sizes) => ({
          category: CATEGORY_BY_RESOURCE_TYPE[request.resourceType()] ?? "other",
          sent: sizes.requestHeadersSize + sizes.requestBodySize,
          received: sizes.responseHeadersSize + sizes.responseBodySize,
        }),
        () => null
      )
    );
  });
  return network;
}

async function drain(network, quietMs) {
  const calledAt = Date.now();
  const deadline = calledAt + DRAIN_LIMIT_MS;
  while (Date.now() < deadline) {
    const quietFor = Date.now() - Math.max(network.lastEventAt, calledAt);
    if (network.inFlight.size === 0 && quietFor >= quietMs) return true;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return false;
}

async function captureScreenshots(browser, url, scenario, { screenshots: dir, quietMs, ignore }) {
  fs.mkdirSync(dir, { recursive: true });
  const context = await browser.newContext({ serviceWorkers: "block" });
  const network = watchNetwork(context, ignore, { measure: false });
  const page = await context.newPage();
  const names = new Set();
  const taken = [];
  const unsettled = [];
  try {
    await scenario(page, url, async (name) => {
      if (!/^[A-Za-z0-9._-]+$/.test(name)) throw new Error(`shoot() name "${name}" must use only letters, digits, ".", "_", and "-"`);
      if (names.has(name.toLowerCase())) throw new Error(`shoot() name "${name}" is used twice`);
      names.add(name.toLowerCase());
      const quiet = await drain(network, quietMs);
      await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
      taken.push(name);
      if (!quiet) unsettled.push(name);
    });
    return { dir, taken, unsettled };
  } catch (error) {
    return { dir, taken, unsettled, error: error.message };
  } finally {
    await context.close();
  }
}

async function measureRun(browser, url, scenario, { quietMs, ignore }) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const network = watchNetwork(context, ignore, { measure: true });
  const page = await context.newPage();
  let settled = true;
  const waitForQuiet = async () => {
    if (settled) settled = await drain(network, quietMs);
  };
  await scenario(page, url, waitForQuiet);
  await waitForQuiet();
  const unfinishedUrls = [...network.inFlight].map((request) => request.url());
  const sizes = await Promise.all(network.pending);
  await context.close();

  const total = emptyCounts();
  const byCategory = {};
  let unmeasuredRequests = 0;
  for (const size of sizes) {
    if (!size) {
      unmeasuredRequests++;
      continue;
    }
    const { category, sent, received } = size;
    add(total, sent, received);
    add((byCategory[category] ??= emptyCounts()), sent, received);
  }
  return {
    total: { ...total, bytes: total.sent + total.received },
    settled,
    byCategory,
    failedUrls: network.failedUrls,
    unfinishedUrls,
    unmeasuredRequests,
    ignoredRequests: network.ignoredRequests,
    webSockets: network.webSockets,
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
  let screenshots;
  try {
    for (let i = 0; i < args.runs; i++) samples.push(await measureRun(browser, args.url, scenario, args));
    if (args.screenshots) screenshots = await captureScreenshots(browser, args.url, scenario, args);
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
    unsettledRuns: samples.filter((s) => !s.settled).length,
    ignoredRequests: sum(samples, (s) => s.ignoredRequests),
    webSockets: sum(samples, (s) => s.webSockets),
    screenshots,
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
