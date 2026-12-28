#!/usr/bin/env node
import fs from "node:fs";
import { nextStep } from "./dependencies.mjs";

try {
  const [command, ledgerPath, ...rest] = process.argv.slice(2);
  if (command !== "next" || !ledgerPath || rest.length > 0) {
    throw new Error("Usage: dispatch.mjs next <ledger.json>");
  }
  console.log(JSON.stringify(nextStep(JSON.parse(fs.readFileSync(ledgerPath, "utf8")))));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
