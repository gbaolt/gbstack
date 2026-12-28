#!/usr/bin/env node
import { readLog } from "./run-events.mjs";
import { summarize } from "./summary.mjs";

const [logPath, ...extra] = process.argv.slice(2);

if (!logPath || extra.length > 0) {
  console.error("Usage: summarize.mjs <log file>");
  process.exitCode = 2;
} else {
  try {
    const summary = summarize(readLog(logPath));
    console.log(JSON.stringify(summary, null, 2));
    const incomplete = summary.runs.some(({ complete }) => !complete);
    if (incomplete || summary.problems.length > 0) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
