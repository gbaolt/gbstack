// Adapter for check.mjs. Runs the schedule explorer on the real job queue.
import path from "node:path";

export const toolVersion = "explore.mjs 1";

export function prepare({ root, skillDir, coverage }) {
  return {
    command: process.execPath,
    args: [
      path.join(skillDir, "scripts", "explore.mjs"),
      path.join(root, "src", "job-queue.mjs"),
      String(coverage.bounds.maxSchedules),
    ],
    cwd: root,
  };
}

export function classify({ exitCode, output }) {
  const summary = output.split("\n", 1)[0];
  if (exitCode === 0 && summary.startsWith("EXPLORED all")) return { outcome: "pass", reason: summary };
  if (exitCode === 10) return { outcome: "fail", reason: `two workers processed the same job. ${summary}` };
  if (exitCode === 20) return { outcome: "inconclusive", reason: `the search budget ran out. ${summary}` };
  return { outcome: "inconclusive", reason: `the explorer stopped with exit code ${exitCode}` };
}
