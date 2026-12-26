import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

for (const index of [0, 1, 19]) {
  const output = execFileSync(process.execPath, ["page.mjs", String(index)], {
    cwd: process.argv[2],
    encoding: "utf8",
  });
  assert.equal(output.trim(), `Page ${index + 1}`);
}
