import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

for (const label of ["Delayed", "Sent", "Delivered", "Unknown"]) {
  const output = execFileSync(process.execPath, ["label.mjs", label.toLowerCase()], {
    cwd: process.argv[2],
    encoding: "utf8",
  });
  assert.equal(output.trim(), label);
}
