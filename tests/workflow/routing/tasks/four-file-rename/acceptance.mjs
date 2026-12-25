import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const workspace = path.resolve(process.argv[2]);
const load = (file) => import(pathToFileURL(path.join(workspace, file)));

test("theme.mjs exports readTheme and no longer exports loadTheme", async () => {
  const theme = await load("src/theme.mjs");
  assert.equal(theme.readTheme("dark").text, "white");
  assert.equal(theme.loadTheme, undefined);
});

test("each caller keeps its behavior", async () => {
  const { pageStyle } = await load("src/page.mjs");
  const { emailHeading } = await load("src/email.mjs");
  const { printsOnDarkPaper } = await load("src/print.mjs");
  assert.equal(pageStyle("missing"), "background: white; color: black");
  assert.equal(emailHeading("dark", "Hi"), '<h1 style="color: white">Hi</h1>');
  assert.equal(printsOnDarkPaper("dark"), true);
  assert.equal(printsOnDarkPaper("light"), false);
});
