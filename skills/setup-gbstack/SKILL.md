---
name: setup-gbstack
description: Configure T3 Code provider, model, effort, auto-merge, and SessionStart routing hook defaults per role for /orchestrate, /teamwork, and /gb-agent, and load the gbstack config and writing rules into the running harness's user-level CLAUDE.md, AGENTS.md, or GEMINI.md. Use for /setup-gbstack, "setup gbstack", changing gbstack model choices, toggling the SessionStart hook, or removing gbstack from instruction files.
disable-model-invocation: true
---

# Setup gbstack

Detect available T3 Code providers, models, and effort options, then write `gbstack-agents.md`, the role-model config that `/orchestrate`, `/teamwork`, and `/gb-agent` use. Then load that config and the gbstack writing rules into the instruction file of the harness this skill runs in.

Each harness keeps its own gbstack folder and its own role values. A run configures only the harness it runs in. To configure another harness, run `/setup-gbstack` there.

If the user asks only to remove gbstack from instruction files, skip to [Remove injection](#remove-injection).

## Paths

The running harness is the `driverKind` of the `inheritedProviderInstanceId` that `orchestrator_capabilities` reports.

| Harness | `driverKind` | Installed when this directory exists | gbstack folder | Instruction file |
| --- | --- | --- | --- | --- |
| Claude Code | `claudeAgent` | `~/.claude/` | `~/.claude/gbstack/` | `~/.claude/CLAUDE.md` |
| Codex | `codex` | `$CODEX_HOME/`, or `~/.codex/` when `CODEX_HOME` is unset | `<codex dir>/gbstack/` | `<codex dir>/AGENTS.md` |
| Antigravity | `antigravity` | `~/.gemini/` | `~/.gemini/gbstack/` | `~/.gemini/GEMINI.md` |

Each gbstack folder holds `gbstack-agents.md` (the active user config), `gbstack-presets.md` (named presets loaded on demand, never injected into instruction files), and `unslop.md`, a copy of the writing rules from `../gb-agent/references/unslop.md` relative to this file.

The project config is `<repo>/.agents/gbstack-agents.md` (with optional `<repo>/.agents/gbstack-presets.md`). Every harness shares it, and it overrides the user config inside that repository.

The legacy config is `orchestrate.md` in `~/.agents/` or `<repo>/.agents/`.

## Steps

### 1. Detect the harness and available models

1. Call `orchestrator_capabilities` to list every available `providerInstanceId`, `model`, and valid reasoning or effort option key and values in this environment.
2. Find the running harness from the [Paths](#paths) table. If its `driverKind` is not in the table, stop and tell the user that this harness has no gbstack instruction file.
3. Treat `inherit-parent` as always valid. It means the role runs on the calling agent's own provider and model.
4. Never write a provider, model, or effort level that `orchestrator_capabilities` did not confirm.

*Done when the running harness and the available providers, models, and effort options are known.*

### 2. Migrate the legacy user config

Skip this step if `~/.agents/orchestrate.md` does not exist.

1. Read the role values from `~/.agents/orchestrate.md`.
2. For each installed harness whose gbstack folder has no `gbstack-agents.md`, write one from the [Config template](#config-template) with those values.
3. Delete `~/.agents/orchestrate.md`.

*Done when no `~/.agents/orchestrate.md` remains and every installed harness that had no config now has one.*

### 3. Choose scope and load current config

1. Ask whether to configure the user config of the running harness or the project config.
2. Load the starting values from the first file that exists at the chosen scope. For user scope, use the running harness's `gbstack-agents.md`. For project scope, use `<repo>/.agents/gbstack-agents.md`, then `<repo>/.agents/orchestrate.md`. Offer to start from current values (when a file exists) or switch to one of two presets based on models confirmed by `orchestrator_capabilities`:
   - **Token-efficient**: keeps `lead`, `code-review`, and `ui-review` on strong reasoning models, keeps `verifiers` on `inherit-parent`, and routes `frontend`, `backend`, `implementer`, and `research` to fast worker models from the catalog at `high` effort.
   - **Max quality** (built-in defaults):
     - `lead`: `claudeAgent/claude-opus-5-5 @medium`
     - `frontend`: `inherit-parent`
     - `backend`: `inherit-parent`
     - `implementer`: `inherit-parent`
     - `bug-fix`: `antigravity/gemini-4-neon @medium`
     - `perf-issue`: `antigravity/gemini-4-neon @high`
     - `research`: `inherit-parent`
     - `verifiers`: `inherit-parent`
     - `code-review`: `inherit-parent`
     - `ui-review`: `antigravity/gemini-4-neon @medium`
     - `auto-merge`: `off`
     - `session-hook`: `on`
3. Flag any loaded or default model that is missing from the `orchestrator_capabilities` catalog as needing a replacement.

*Done when the target config path and starting role values are resolved.*

### 4. Confirm role models and defaults

Present the role list with current or default values and the detected options, ask whether to enable or disable the `SessionStart` routing hook, and ask the user to accept or change any item:

- `lead`: `<value>` (planning, contract locking, and spawned wave lead threads)
- `frontend`: `<value>` (UI components, pages, styles, client state)
- `backend`: `<value>` (APIs, services, database, background jobs)
- `implementer`: `<value>` (general worker fallback for bounded code slices outside frontend or backend)
- `bug-fix`: `<value>` (debugging and root-cause fixes)
- `perf-issue`: `<value>` (performance profiling and optimization)
- `research`: `<value>` (read-only codebase exploration and recon)
- `verifiers`: `<value>` (parallel or multi-package checks)
- `code-review`: `<value>` (parallel correctness, security, and code-quality reviewers)
- `ui-review`: `<value>` (visual and interaction browser UI review)
- `auto-merge`: `<value>` (confidence-gated auto-merge, `off` or `on`)
- `session-hook`: `<value>` (automatic `SessionStart` routing to `gb-agent` for non-trivial tasks, `on` or `off`; set `GBSTACK_SESSION_HOOK=off` in the environment to suppress injection for a single session or cloud run)

*Done when the user confirms every role value, `auto-merge`, and `session-hook`.*

### 5. Validate and write config

1. Check that every role value is `inherit-parent` or a `<providerInstanceId>/<model>`, optionally followed by `@<effort>`, that exists in the `orchestrator_capabilities` output. If a choice is invalid or unavailable, stop and ask the user to pick an available model and effort.
2. Overwrite `gbstack-agents.md` at the chosen scope with the [Config template](#config-template).
3. Write `gbstack-presets.md` at the chosen scope using the [Presets template](#presets-template) with validated `token-efficient` and `max-quality` role tables (saving any custom edits under the selected preset and keeping the other preset from an existing `gbstack-presets.md` or catalog defaults).
4. For project scope, delete `<repo>/.agents/orchestrate.md` if it exists.

*Done when the validated config file is written and no legacy file remains at that scope.*

### 6. Load gbstack into the instruction file

1. If the running harness's gbstack folder has no `gbstack-agents.md`, write it from the [Config template](#config-template) with the built-in defaults. A project-scope run can reach this case.
2. Copy `../gb-agent/references/unslop.md` to the gbstack folder as `unslop.md`, replacing any older copy.
3. Show the user the instruction file path and the exact block from [Instruction blocks](#instruction-blocks). Ask them to confirm. If they decline, skip the rest of this step.
4. Create the instruction file if it is missing. If it already has a `<!-- gbstack:start -->` to `<!-- gbstack:end -->` block, replace that block. Otherwise append the block at the end. Leave every other line unchanged.
5. Report the written config path, the active role summary, and whether you changed the instruction file.
6. Tell the user to run `/setup-gbstack` in each other harness they use. Tell them to run it again after a gbstack update, so the `unslop.md` copy and the Codex block pick up the new rules.
7. If the working directory is a git repository and `.agents/skills/verify/SKILL.md` does not exist, mention `/setup-verify` once as a one-time command to generate scripted verification for the repository.
8. If the working directory is a git repository and no `.agents/skills/*/coverage.json` exists, mention `/setup-formal-verify` once as optional. Say that it checks one costly property that involves concurrency, retries, or state transitions, and that `/maintain-formal-verify` keeps the check current after the code changes. Do not run either skill, search for a property, or install a solver from here.
9. If `node --version` is below 22 or fails, or if `../../scripts/workflow/record.mjs` does not exist relative to this file, tell the user which workflow scripts cannot run. Point to [the install limits](../instruction/SKILL.md#requirements-and-install-limits). This does not block setup.

*Done when the running harness's instruction file holds exactly one current gbstack block, or the user declined it.*

## Remove injection

1. Find the running harness from the [Paths](#paths) table.
2. If its instruction file has a `<!-- gbstack:start -->` to `<!-- gbstack:end -->` block, delete the block and both markers. Leave every other line unchanged.
3. Leave the gbstack folder in place, because `/gb-agent`, `/orchestrate`, and `/teamwork` still read it when the block is missing.
4. Report whether you changed the file, and tell the user to run this in each other harness they want cleaned.

## Config template

```markdown
# gbstack configuration

Role-to-model routing for `/orchestrate`, `/teamwork`, and `/gb-agent` threads.
Written by `/setup-gbstack` to the harness's `gbstack/gbstack-agents.md` or to `<repo>/.agents/gbstack-agents.md`.
Format: `<providerInstanceId>/<model> @<effort>` or `inherit-parent`.

## Roles

- lead: <provider/model @effort or inherit-parent>
- frontend: <provider/model @effort or inherit-parent>
- backend: <provider/model @effort or inherit-parent>
- implementer: <provider/model @effort or inherit-parent>
- bug-fix: <provider/model @effort or inherit-parent>
- perf-issue: <provider/model @effort or inherit-parent>
- research: <provider/model @effort or inherit-parent>
- verifiers: <provider/model @effort or inherit-parent>
- code-review: <provider/model @effort or inherit-parent>
- ui-review: <provider/model @effort or inherit-parent>

## Defaults

- auto-merge: off
- session-hook: on
```

Set `session-hook: off` to disable the `SessionStart` routing hook at the chosen scope, or export `GBSTACK_SESSION_HOOK=off` to suppress it per session without editing `gbstack-agents.md`. Project config (`<repo>/.agents/gbstack-agents.md`) overrides the harness user config when present.

## Presets template

Saved as `gbstack-presets.md` beside `gbstack-agents.md`. Never inject this file into `CLAUDE.md`, `GEMINI.md`, or `AGENTS.md`; `/gb-agent`, `/orchestrate`, and `/teamwork` read it only when a user prompt explicitly names a preset.

```markdown
# gbstack presets

Named role-model presets loaded on demand when a prompt requests a preset (for example "run in token-efficient preset").

## token-efficient

- lead: <provider/model @effort or inherit-parent>
- frontend: <provider/model @effort or inherit-parent>
- backend: <provider/model @effort or inherit-parent>
- implementer: <provider/model @effort or inherit-parent>
- bug-fix: <provider/model @effort or inherit-parent>
- perf-issue: <provider/model @effort or inherit-parent>
- research: <provider/model @effort or inherit-parent>
- verifiers: <provider/model @effort or inherit-parent>
- code-review: <provider/model @effort or inherit-parent>
- ui-review: <provider/model @effort or inherit-parent>

## max-quality

- lead: <provider/model @effort or inherit-parent>
- frontend: <provider/model @effort or inherit-parent>
- backend: <provider/model @effort or inherit-parent>
- implementer: <provider/model @effort or inherit-parent>
- bug-fix: <provider/model @effort or inherit-parent>
- perf-issue: <provider/model @effort or inherit-parent>
- research: <provider/model @effort or inherit-parent>
- verifiers: <provider/model @effort or inherit-parent>
- code-review: <provider/model @effort or inherit-parent>
- ui-review: <provider/model @effort or inherit-parent>
```

## Instruction blocks

Claude Code imports a file with an `@` line, which must stay outside code fences. Relative paths resolve from `CLAUDE.md`. Write this block to `~/.claude/CLAUDE.md`:

```markdown
<!-- gbstack:start -->
## gbstack

@./gbstack/unslop.md
@./gbstack/gbstack-agents.md

If `<repo>/.agents/gbstack-agents.md` exists, its values override the gbstack configuration above.
<!-- gbstack:end -->
```

Antigravity inlines a file only through a labeled `@[label](path)` include. Relative paths resolve from `GEMINI.md`. Write this block to `~/.gemini/GEMINI.md`:

```markdown
<!-- gbstack:start -->
## gbstack

@[gbstack writing rules](./gbstack/unslop.md)
@[gbstack configuration](./gbstack/gbstack-agents.md)

If `<repo>/.agents/gbstack-agents.md` exists, its values override the gbstack configuration above.
<!-- gbstack:end -->
```

Codex has no import syntax in `AGENTS.md`, so its block holds the full text of both files. Re-running this skill refreshes the text. Write this block to `<codex dir>/AGENTS.md`:

```markdown
<!-- gbstack:start -->
## gbstack

<full text of <codex dir>/gbstack/unslop.md>

<full text of <codex dir>/gbstack/gbstack-agents.md>

If `<repo>/.agents/gbstack-agents.md` exists, its values override the gbstack configuration above.
<!-- gbstack:end -->
```
