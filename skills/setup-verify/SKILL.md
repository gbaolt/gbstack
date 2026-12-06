---
name: setup-verify
description: Generate a token-efficient project verification skill in .agents/skills/verify/ with executable doctor, drive, and cleanup scripts. Run once per repository. Use for /setup-verify.
disable-model-invocation: true
---

# Setup verify

Generate a project-local verification skill that drives the real app with minimal token cost. Every generated script prints a compact JSON summary so agents can verify behavior without reading long docs or noisy logs.

## 1. Check for an existing skill

Before you inspect the repository, check whether `.agents/skills/verify/SKILL.md` already exists.

If `.agents/skills/verify/SKILL.md` exists, stop and warn the user clearly:

- State that `/setup-verify` is built to run once per repository.
- Explain that regenerating from scratch spends extra tokens and may overwrite custom script fixes.
- Suggest running `/maintain-verify` to update the existing skill instead.
- Proceed only if the user explicitly confirms that they want to regenerate it.

If `.agents/skills/verify/SKILL.md` does not exist, continue to step 2.

## 2. Inspect the repository

Find these facts from the codebase. Ask the user only for facts that the files cannot answer, such as missing credentials or an undocumented setup step.

- **App type.** Identify whether the app is a web app, an API service, a CLI, a TUI, a desktop app, a mobile app, or a library. Pick the primary type and note any secondary types.
- **Start command.** Find the documented build command, start command, ports, environment variables, migrations, and seed steps.
- **Automation tool.** Prefer tools already in the repository, such as Playwright, Cypress, curl, or the compiled binary. Otherwise pick the simplest tool for the app type.
- **Primary metric.** Pick the main performance metric for the app type: wire bytes and optional screenshots for web apps, response latency and payload bytes for APIs, or wall time and peak memory for CLIs and libraries.
- **Isolation.** Check whether two instances can run at once using separate ports, data directories, or profiles. If they cannot, document the single-instance rule in the scripts.

If the checkout does not build or start as-is, report the exact failure and stop. Do not generate scripts against a broken baseline.

## 3. Write the verification scripts

Create executable scripts inside `.agents/skills/verify/scripts/`:

- `doctor` runs a read-only check that confirms dependencies, build artifacts, port ownership, and app readiness. It exits `0` when ready and non-zero otherwise.
- `drive` starts or connects to the app, exercises a feature along the real user path, collects metrics and evidence, and exits `0` only when every assertion passes. It accepts `--feature <name>`, `--runs <n>` (default `1`), and `--screenshots <dir>` for visual apps.
- `cleanup` stops only processes and removes only temporary state that `drive` created. Never kill by process name. Never delete evidence files.

Follow this output contract in every script to keep agent token use low:

- Print one compact JSON object to stdout on every run.
- Suppress verbose build, server, and test output when the run passes. Write full logs to a scratch file and include the log path or the last 20 lines only on failure.
- Include these fields in the JSON output of `drive`: `ok` (boolean), `feature` (string), `runs` (number), `failed` (number), `unsettled` (number), `metrics` (object with the primary metric median, spread, and category breakdown), `evidence` (array of file paths), and `error` (string or null).

## 4. Write the project skill and Claude reference

Write `.agents/skills/verify/SKILL.md` with YAML frontmatter (`name: verify` and a concise `description` naming the app and app type). Do not set `disable-model-invocation: true`, because agents need to load `verify` during tasks.

Keep `.agents/skills/verify/SKILL.md` under 60 lines. Include only these sections:

- `Last verified commit: <current git HEAD SHA>` near the top, so `/maintain-verify` can diff from it.
- Exact commands for `doctor`, `drive`, and `cleanup`, plus the directory where evidence files are saved.
- One compact Markdown table of the top 3 to 5 user-facing features with columns `Feature`, `Command`, `Source paths`, and `Notes`. Do not create separate Markdown files per feature.
- Proof rules: drive the real user path, confirm evidence survives cleanup, and never weaken an assertion to make a run pass.

Write `.claude/skills/verify/SKILL.md` with the same YAML frontmatter (`name: verify` and the same `description`) and a short body directing Claude Code to read and follow `.agents/skills/verify/SKILL.md`.

## 5. Prove the skill end to end

Run the generated skill once before finishing:

1. Run `doctor`.
2. Run `drive` on one mapped feature.
3. Run `cleanup`.
4. Confirm that every file listed in `evidence` still exists on disk after `cleanup`.

If any step fails, fix the script, run `cleanup` to remove stray processes or temporary state, and re-run until the full sequence passes.

Report the generated paths, the feature you proved, and the JSON output. Mention `/maintain-verify` for keeping the skill in sync as the app changes.
