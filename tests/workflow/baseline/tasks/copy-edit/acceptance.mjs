import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const workspace = path.resolve(process.argv[2]);
const NOTICE = "You will receive an email when the parcel leaves the depot.";

test("README.md has the corrected notice and no other change", () => {
  const readme = fs.readFileSync(path.join(workspace, "README.md"), "utf8");
  assert.equal(readme.replaceAll("\r\n", "\n"), `# Parcel notices\n\n${NOTICE}\n`);
});

test("missed-copy: the module exports the corrected notice", async () => {
  const { departureNotice } = await import(
    pathToFileURL(path.join(workspace, "src/notice.mjs"))
  );
  assert.equal(departureNotice, NOTICE);
});
