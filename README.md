# Orchestrate Skills

Agent skills for orchestrating parallel PR threads in T3 Code — standalone (zero pstack dependency) or backed by `/poteto-mode` — plus role-model setup and real-browser UI reviews.

## Installation

Install via [skills.sh](https://skills.sh/gbaolt/orchestrate):

```bash
npx skills add gbaolt/orchestrate
```

Or install as a plugin (Claude Code, Codex, and Antigravity manifests are bundled in `.claude-plugin/`, `.codex-plugin/`, and `.antigravity-plugin/`):

```bash
# Claude Code
/plugin marketplace add gbaolt/orchestrate
/plugin install orchestrate@gbaolt

# Antigravity
agy plugin install https://github.com/gbaolt/orchestrate
```

## Skills

### User-invoked

- **[orchestrate](./skills/orchestrate/SKILL.md)**: Self-contained, pstack-free lead-of-leads dispatcher for T3 Code. Slices work into disjoint Wave 1 and Wave 2+ PRs, spawns parallel lead threads in isolated git worktrees with per-step reference guides (`triage.md` through `review.md`), packaged dual-lens code review rubrics, a self-contained auto-merge safety gate (`merge.md`), autonomous `t3_thread_send` callbacks, steering (capped at 2 rounds), and automatic Wave 2+ branch stacking.
- **[orchestrate-poteto](./skills/orchestrate-poteto/SKILL.md)**: The pstack-backed variant of `/orchestrate`. Spawns parallel `/poteto-mode` lead threads using pstack playbooks, `$thermos`, and pstack's Shipping playbook.

### Model-invoked

- **[setup-orchestrate](./skills/setup-orchestrate/SKILL.md)**: Detects available T3 Code providers, models, and effort options via `orchestrator_capabilities` and writes `~/.agents/orchestrate.md` (or `<repo>/.agents/orchestrate.md`) for role-based model routing (`lead`, `frontend`, `backend`, `bug-fix`, `perf-issue`, `research`, `verifiers`, `code-review`, `ui-review`) and `auto-merge` defaults.
- **[ui-review](./skills/ui-review/SKILL.md)**: Read-only visual and interaction UI reviewer combining `design-taste-frontend` (App Screen vs. Marketing Page + live-browser `inspect.mjs` / `lint.mjs`) and `emil-design-eng` (motion, transitions, tactile feedback, and `Before | After | Why` fixes). Defaults to `antigravity/gemini-4-neon` (`medium` effort) and asks the user before switching models if unavailable.

## Plugin agents

Available when installed as a Claude Code plugin:

- **[quality-reviewer](./agents/quality-reviewer.md)** (`orchestrate:quality-reviewer`): Read-only branch reviewer loading `review-correctness.md` and `review-quality.md` (combined or per-lens via `lens: correctness` / `lens: quality`) with `unslop.md` response style.
- **[ui-reviewer](./agents/ui-reviewer.md)** (`orchestrate:ui-reviewer`): Read-only live-browser UI reviewer backed by `ui-review` and `unslop.md`.

## Plugin rules

- **[rules/AGENTS.md](./rules/AGENTS.md)**: Always-on unslop writing rules applied to every chat turn when installed as a plugin.

## Prerequisites

- `/orchestrate` and `/setup-orchestrate` expect **T3 Code** orchestration and thread tools (`orchestrator_capabilities`, `t3_thread_list`, `t3_thread_launch` / `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`). No pstack plugin is required.
- `/orchestrate-poteto` additionally requires the **pstack** plugin (`poteto-mode`, `thermos`).
- `/ui-review` pairs with [`design-taste-frontend`](https://skills.sh) and [`emil-design-eng`](https://skills.sh) (when absent, `/orchestrate`'s `review.md` falls back cleanly to a standalone browser or static check).

## License

MIT
