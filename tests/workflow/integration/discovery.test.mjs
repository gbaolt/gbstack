import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const REPO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const FORMAL_SKILLS = ["setup-formal-verify", "maintain-formal-verify"];

const read = (file) => fs.readFileSync(path.join(REPO_DIR, file), "utf8").replaceAll("\r\n", "\n");
const readJson = (file) => JSON.parse(read(file));
const exists = (file) => fs.existsSync(path.join(REPO_DIR, file));

const skills = fs
  .readdirSync(path.join(REPO_DIR, "skills"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)
  .sort();

const claude = readJson(".claude-plugin/plugin.json");
const codex = readJson(".codex-plugin/plugin.json");
const antigravity = readJson(".antigravity-plugin/plugin.json");
const marketplace = readJson(".claude-plugin/marketplace.json");

test("the Claude Code manifest lists every skill and only files that exist", () => {
  assert.deepEqual(claude.skills.toSorted(), skills.map((name) => `./skills/${name}`).sort());
  for (const agent of claude.agents) assert.ok(exists(agent), agent);
});

test("the Codex manifest points to the skills and the hooks", () => {
  assert.equal(path.normalize(codex.skills), path.normalize("./skills/"));
  assert.ok(exists(codex.hooks), codex.hooks);
});

test("every host manifest has the same name and version", () => {
  for (const manifest of [codex, antigravity]) {
    assert.equal(manifest.name, claude.name);
    assert.equal(manifest.version, claude.version);
  }
  assert.deepEqual(marketplace.plugins.map(({ name }) => name), [claude.name]);
});

test("the discovery metadata of every host names the formal skills", () => {
  for (const name of FORMAL_SKILLS) {
    for (const { keywords } of [claude, codex, marketplace.plugins[0]]) assert.ok(keywords.includes(name));
    assert.ok(antigravity.description.includes(`/${name}`));
  }
});

test("the README and the instruction skill list every skill with its invocation", () => {
  const readme = read("README.md");
  const instruction = read("skills/instruction/SKILL.md");
  for (const name of skills) {
    const frontmatter = read(`skills/${name}/SKILL.md`).split("---\n")[1];
    assert.match(frontmatter, new RegExp(`^name: ${name}$`, "m"));

    const invocation = /^disable-model-invocation: true$/m.test(frontmatter)
      ? "User-invoked"
      : "Model-invoked";
    assert.ok(readme.includes(`| [${name}](./skills/${name}/SKILL.md) | ${invocation} |`), name);
    if (name !== "instruction") {
      const row = instruction.split("\n").find((line) => line.startsWith("|") && line.includes(`](../${name}/SKILL.md)`));
      assert.ok(row?.endsWith(`| ${invocation} |`), name);
    }
  }
});

function markdownFiles(directory) {
  return fs
    .readdirSync(path.join(REPO_DIR, directory), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => path.relative(REPO_DIR, path.join(entry.parentPath, entry.name)));
}

const withoutFences = (text) => text.replace(/^[ \t]*(`{3,})[^\n]*\n[\s\S]*?^[ \t]*\1`*[ \t]*$/gm, "");

// Follows the anchors that GitHub generates for headings.
function anchors(file) {
  const headings = withoutFences(read(file)).matchAll(/^#{1,6} (.+)$/gm);
  return [...headings].map(([, heading]) =>
    heading
      .trim()
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
      .replaceAll(" ", "-")
  );
}

test("every relative link names a file and a heading that exist", () => {
  const broken = [];
  for (const file of ["README.md", ...["agents", "docs", "skills", "tests"].flatMap(markdownFiles)]) {
    const text = withoutFences(read(file)).replace(/`[^`\n]*`/g, "");
    for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:/i.test(link)) continue;
      const [target, anchor] = link.split("#");
      const targetFile = target === "" ? file : path.join(path.dirname(file), target);
      const valid = exists(targetFile) && (anchor === undefined || anchors(targetFile).includes(anchor));
      if (!valid) broken.push(`${file}: ${link}`);
    }
  }
  assert.deepEqual(broken, []);
});
