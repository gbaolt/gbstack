#!/usr/bin/env node
import fs from "node:fs";
import { loadCases, routingIssues } from "./routing.mjs";

try {
  const [caseId, observationPath] = process.argv.slice(2);
  if (!caseId || !observationPath) {
    throw new Error("Usage: check-routing.mjs <case> <observation.json>");
  }
  const cases = loadCases();
  const routingCase = cases.find(({ id }) => id === caseId);
  if (!routingCase) {
    throw new Error(`unknown case "${caseId}". Known cases: ${cases.map(({ id }) => id).join(", ")}`);
  }
  const observation = JSON.parse(fs.readFileSync(observationPath, "utf8"));
  const issues = routingIssues(observation, routingCase.expected);
  console.log(JSON.stringify({ case: caseId, outcome: issues.length === 0 ? "pass" : "fail", issues }));
  process.exitCode = issues.length === 0 ? 0 : 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
