---
name: setup-orchestrate
description: Configure T3 Code provider, model, effort, and auto-merge defaults per role for /orchestrate. Use for /setup-orchestrate, "setup orchestrate", or changing orchestrate model choices.
---

# Setup Orchestrate

Detect available T3 Code providers, models, and effort options, then write the role-model configuration file that `/orchestrate` and its spawned lead threads use.

## Steps

### 1. Detect available models

1. Call `orchestrator_capabilities` to enumerate every available `providerInstanceId`, `model`, and valid reasoning/effort option key and values in this environment.
2. Treat `inherit-parent` as always valid (meaning the role runs on the calling agent's own provider/model without overriding it).
3. Never write a provider/model slug or effort level that was not confirmed by `orchestrator_capabilities`.

*Done when the available providers, models, and effort options are collected from `orchestrator_capabilities`.*

### 2. Choose scope and load current config

1. Ask whether to configure:
   - **User config** (`~/.agents/orchestrate.md`) — applies across all repositories.
   - **Project config** (`<repo>/.agents/orchestrate.md`) — overrides the user config inside the current repository only.
2. If the chosen file already exists, read it and treat its values as the current selections. Otherwise start from the built-in defaults:
   - `lead`: `claudeAgent/claude-opus-5-5 @medium`
   - `frontend`: `inherit-parent`
   - `backend`: `inherit-parent`
   - `bug-fix`: `antigravity/gemini-4-neon @medium`
   - `perf-issue`: `antigravity/gemini-4-neon @medium`
   - `research`: `inherit-parent`
   - `verifiers`: `inherit-parent`
   - `code-review`: `inherit-parent`
   - `ui-review`: `antigravity/gemini-4-neon @medium`
   - `auto-merge`: `off`
3. Flag any existing or default model slug that is not present in the detected `orchestrator_capabilities` catalog as needing a replacement choice.

*Done when the target config path and starting role values are resolved.*

### 3. Confirm role models and auto-merge

Present the role table with current/default values and detected options, then ask the user to accept or change any row:

| Role | Purpose | Current / Default |
| --- | --- | --- |
| `lead` | Spawned wave lead threads | `<value>` |
| `frontend` | UI components, pages, styles, client state | `<value>` |
| `backend` | APIs, services, database, background jobs | `<value>` |
| `bug-fix` | Debugging and root-cause fixes | `<value>` |
| `perf-issue` | Performance profiling and optimization | `<value>` |
| `research` | Read-only codebase exploration and recon | `<value>` |
| `verifiers` | Parallel or multi-package checks (e.g., "Check all 12 packages and report failures with evidence") | `<value>` |
| `code-review` | Parallel correctness/security and code-quality reviewers | `<value>` |
| `ui-review` | Visual and interaction browser UI review | `<value>` |
| `auto-merge` | Confidence-gated auto-merge (`off` or `on`) | `<value>` |

*Done when the user confirms every role value and the `auto-merge` default.*

### 4. Validate and write config

1. Verify every role value is either `inherit-parent` or a `<providerInstanceId>/<model>` (optionally followed by `@<effort>`) that exists in the `orchestrator_capabilities` output. If any choice is invalid or unavailable, stop and ask the user to pick an available model/effort.
2. Overwrite the target file (`~/.agents/orchestrate.md` or `<repo>/.agents/orchestrate.md`) idempotently using the [Config template](#config-template).
3. Report the written file path and active role summary to the user.

*Done when the validated config file is written and confirmed.*

## Config template

```markdown
# Orchestrate Configuration

Role-to-model routing for `/orchestrate` and spawned lead threads.
Loaded on demand by `/orchestrate` (`<repo>/.agents/orchestrate.md` overrides `~/.agents/orchestrate.md`).
Format: `<providerInstanceId>/<model> @<effort>` or `inherit-parent`.

## Roles

- lead: <provider/model @effort or inherit-parent>
- frontend: <provider/model @effort or inherit-parent>
- backend: <provider/model @effort or inherit-parent>
- bug-fix: <provider/model @effort or inherit-parent>
- perf-issue: <provider/model @effort or inherit-parent>
- research: <provider/model @effort or inherit-parent>
- verifiers: <provider/model @effort or inherit-parent>
- code-review: <provider/model @effort or inherit-parent>
- ui-review: <provider/model @effort or inherit-parent>

## Defaults

- auto-merge: off
```
