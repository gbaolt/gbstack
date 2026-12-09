import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const HOOK_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HOOK_DIR, "..");
const HOOK_SCRIPT = path.join(HOOK_DIR, "gb-agent-start.mjs");

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function initGitRepo(dir) {
  execFileSync("git", ["init", "-q", dir], { stdio: "ignore" });
}

function runHook({ runtime, event, input = "", env = {}, cwd }) {
  const cleanEnv = { ...process.env };
  delete cleanEnv.GBSTACK_SESSION_HOOK;
  delete cleanEnv.CLAUDE_CONFIG_DIR;
  delete cleanEnv.CLAUDE_PROJECT_DIR;
  delete cleanEnv.CODEX_HOME;

  return spawnSync(process.execPath, [HOOK_SCRIPT, runtime, event], {
    input,
    cwd: cwd ?? REPO_ROOT,
    encoding: "utf8",
    env: { ...cleanEnv, ...env },
  });
}

function assertRoutingMandate(text) {
  assert.match(text, /<gb-agent-routing>/);
  assert.match(text, /skills\/gb-agent\/SKILL\.md/);
  assert.match(text, /skills\/engineering-principles\/SKILL\.md/);
  assert.match(text, /CLAUDE\.md.*AGENTS\.md.*GEMINI\.md/);
  assert.match(text, /\/orchestrate.*\/teamwork.*\/poteto-mode/);
}

test("SessionStart emits routing mandate by default for claude, codex, and agy", () => {
  const tmpHome = makeTempDir("gbstack-home-");
  const tmpWork = makeTempDir("gbstack-work-");
  const baseEnv = { HOME: tmpHome, USERPROFILE: tmpHome };

  try {
    for (const runtime of ["claude", "codex"]) {
      const res = runHook({
        runtime,
        event: "SessionStart",
        cwd: tmpWork,
        env: baseEnv,
      });
      assert.equal(res.status, 0, res.stderr);
      assertRoutingMandate(res.stdout);
    }

    const agyRes = runHook({
      runtime: "agy",
      event: "SessionStart",
      cwd: tmpWork,
      env: baseEnv,
    });
    assert.equal(agyRes.status, 0, agyRes.stderr);
    const parsed = JSON.parse(agyRes.stdout);
    const msg = parsed?.injectSteps?.[0]?.systemMessage?.systemMessage;
    assert.equal(typeof msg, "string");
    assertRoutingMandate(msg);
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
    fs.rmSync(tmpWork, { recursive: true, force: true });
  }
});

test("GBSTACK_SESSION_HOOK=off suppresses SessionStart across runtimes and overrides project on", () => {
  const tmpHome = makeTempDir("gbstack-home-");
  const tmpRepo = makeTempDir("gbstack-repo-");
  initGitRepo(tmpRepo);
  writeFile(
    path.join(tmpRepo, ".agents", "gbstack-agents.md"),
    "## Defaults\n\n- session-hook: on\n"
  );
  const env = {
    HOME: tmpHome,
    USERPROFILE: tmpHome,
    GBSTACK_SESSION_HOOK: "off",
  };

  try {
    for (const runtime of ["claude", "codex"]) {
      const res = runHook({
        runtime,
        event: "SessionStart",
        cwd: tmpRepo,
        env,
      });
      assert.equal(res.status, 0, res.stderr);
      assert.equal(res.stdout, "");
    }

    const agyRes = runHook({
      runtime: "agy",
      event: "SessionStart",
      cwd: tmpRepo,
      env,
    });
    assert.equal(agyRes.status, 0, agyRes.stderr);
    assert.equal(agyRes.stdout, "{}\n");
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }
});

test("user config session-hook: off suppresses SessionStart for claude, codex, and agy", () => {
  const tmpHome = makeTempDir("gbstack-home-");
  const tmpWork = makeTempDir("gbstack-work-");
  const claudeDir = path.join(tmpHome, "custom-claude");
  const codexDir = path.join(tmpHome, "custom-codex");

  writeFile(
    path.join(claudeDir, "gbstack", "gbstack-agents.md"),
    "## Defaults\n\n- auto-merge: off\n- session-hook: off\n"
  );
  writeFile(
    path.join(codexDir, "gbstack", "gbstack-agents.md"),
    "## Defaults\n\n- session-hook: off\n"
  );
  writeFile(
    path.join(tmpHome, ".gemini", "gbstack", "gbstack-agents.md"),
    "## Defaults\n\n- session-hook: off\n"
  );

  const env = {
    HOME: tmpHome,
    USERPROFILE: tmpHome,
    CLAUDE_CONFIG_DIR: claudeDir,
    CODEX_HOME: codexDir,
  };

  try {
    const claudeRes = runHook({
      runtime: "claude",
      event: "SessionStart",
      cwd: tmpWork,
      env,
    });
    assert.equal(claudeRes.status, 0, claudeRes.stderr);
    assert.equal(claudeRes.stdout, "");

    const codexRes = runHook({
      runtime: "codex",
      event: "SessionStart",
      cwd: tmpWork,
      env,
    });
    assert.equal(codexRes.status, 0, codexRes.stderr);
    assert.equal(codexRes.stdout, "");

    const agyRes = runHook({
      runtime: "agy",
      event: "SessionStart",
      cwd: tmpWork,
      env,
    });
    assert.equal(agyRes.status, 0, agyRes.stderr);
    assert.equal(agyRes.stdout, "{}\n");
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
    fs.rmSync(tmpWork, { recursive: true, force: true });
  }
});

test("project config overrides user config and resolves from git subdirectory", () => {
  const tmpHome = makeTempDir("gbstack-home-");
  const tmpRepo = makeTempDir("gbstack-repo-");
  const nestedDir = path.join(tmpRepo, "packages", "app");
  fs.mkdirSync(nestedDir, { recursive: true });
  initGitRepo(tmpRepo);

  const claudeDir = path.join(tmpHome, ".claude");
  const userConfig = path.join(claudeDir, "gbstack", "gbstack-agents.md");
  const projectConfig = path.join(tmpRepo, ".agents", "gbstack-agents.md");
  const env = { HOME: tmpHome, USERPROFILE: tmpHome, CLAUDE_CONFIG_DIR: claudeDir };

  try {
    // User on, project off -> suppressed from nested dir
    writeFile(userConfig, "## Defaults\n\n- session-hook: on\n");
    writeFile(projectConfig, "## Defaults\n\n- session-hook: off\n");
    const offRes = runHook({
      runtime: "claude",
      event: "SessionStart",
      cwd: nestedDir,
      env,
    });
    assert.equal(offRes.status, 0, offRes.stderr);
    assert.equal(offRes.stdout, "");

    // User off, project on -> enabled via payload cwd
    writeFile(userConfig, "## Defaults\n\n- session-hook: off\n");
    writeFile(projectConfig, "## Defaults\n\n- session-hook: on\n");
    const onRes = runHook({
      runtime: "agy",
      event: "SessionStart",
      input: JSON.stringify({ cwd: nestedDir }),
      cwd: tmpHome,
      env: { HOME: tmpHome, USERPROFILE: tmpHome },
    });
    assert.equal(onRes.status, 0, onRes.stderr);
    const parsed = JSON.parse(onRes.stdout);
    assertRoutingMandate(parsed?.injectSteps?.[0]?.systemMessage?.systemMessage);

    // User off, project has only roles -> falls back to user off
    writeFile(projectConfig, "## Roles\n\n- lead: inherit-parent\n");
    const fallbackRes = runHook({
      runtime: "claude",
      event: "SessionStart",
      cwd: nestedDir,
      env,
    });
    assert.equal(fallbackRes.status, 0, fallbackRes.stderr);
    assert.equal(fallbackRes.stdout, "");
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }
});

test("existing UserPromptSubmit and PreToolUse behavior remains unchanged", () => {
  const gbRes = runHook({
    runtime: "claude",
    event: "UserPromptSubmit",
    input: JSON.stringify({ prompt: "/gb-agent fix the bug" }),
  });
  assert.equal(gbRes.status, 0, gbRes.stderr);
  assert.match(gbRes.stdout, /<gb-agent-context>/);
  assert.match(gbRes.stdout, /gb-agent hook active/);

  const orchRes = runHook({
    runtime: "codex",
    event: "UserPromptSubmit",
    input: JSON.stringify({ prompt: "/orchestrate ship feature" }),
  });
  assert.equal(orchRes.status, 0, orchRes.stderr);
  assert.match(orchRes.stdout, /orchestrate hook active/);

  const agyGbRes = runHook({
    runtime: "agy",
    event: "UserPromptSubmit",
    input: JSON.stringify({ prompt: "$gb-agent do work" }),
  });
  assert.equal(agyGbRes.status, 0, agyGbRes.stderr);
  const agyParsed = JSON.parse(agyGbRes.stdout);
  assert.match(
    agyParsed?.injectSteps?.[0]?.systemMessage?.systemMessage ?? "",
    /gb-agent hook active/
  );

  const noopClaude = runHook({
    runtime: "claude",
    event: "UserPromptSubmit",
    input: JSON.stringify({ prompt: "just a normal question" }),
  });
  assert.equal(noopClaude.status, 0, noopClaude.stderr);
  assert.equal(noopClaude.stdout, "");

  const noopAgy = runHook({
    runtime: "agy",
    event: "UserPromptSubmit",
    input: JSON.stringify({ prompt: "just a normal question" }),
  });
  assert.equal(noopAgy.status, 0, noopAgy.stderr);
  assert.equal(noopAgy.stdout, "{}\n");

  const preToolRes = runHook({
    runtime: "claude",
    event: "PreToolUse",
    input: JSON.stringify({ tool_input: { skill: "gbstack:gb-agent" } }),
  });
  assert.equal(preToolRes.status, 0, preToolRes.stderr);
  const preToolParsed = JSON.parse(preToolRes.stdout);
  assert.equal(preToolParsed?.hookSpecificOutput?.hookEventName, "PreToolUse");
  assert.match(
    preToolParsed?.hookSpecificOutput?.additionalContext ?? "",
    /gb-agent hook active/
  );
});

test("hook manifests are valid JSON and wire SessionStart alongside UserPromptSubmit", () => {
  const agyHooks = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, "hooks.json"), "utf8")
  );
  assert.equal(
    agyHooks["gb-agent-activation"].SessionStart[0].command,
    "node ./hooks/gb-agent-start.mjs agy SessionStart"
  );
  assert.equal(
    agyHooks["gb-agent-activation"].UserPromptSubmit[0].command,
    "node ./hooks/gb-agent-start.mjs agy UserPromptSubmit"
  );

  const claudeHooks = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, "hooks", "hooks.json"), "utf8")
  );
  assert.equal(
    claudeHooks.hooks.SessionStart[0].hooks[0].command,
    'node "${CLAUDE_PLUGIN_ROOT}/hooks/gb-agent-start.mjs" claude SessionStart'
  );
  assert.ok(claudeHooks.hooks.UserPromptSubmit.length > 0);

  const codexHooks = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, "hooks", "codex-hooks.json"), "utf8")
  );
  assert.equal(
    codexHooks.hooks.SessionStart[0].hooks[0].command,
    'node "${CLAUDE_PLUGIN_ROOT}/hooks/gb-agent-start.mjs" codex SessionStart'
  );
  assert.equal(
    codexHooks.hooks.SessionStart[0].hooks[0].commandWindows,
    'node "${CLAUDE_PLUGIN_ROOT}/hooks/gb-agent-start.mjs" codex SessionStart'
  );
  assert.ok(codexHooks.hooks.UserPromptSubmit.length > 0);
});
