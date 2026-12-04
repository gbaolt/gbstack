# Orchestrate

Plugin and skill bundle for T3 Code that dispatches parallel pull request threads across waves, configures role models, and runs browser UI reviews.

## Installation

Install the full plugin in Claude Code, Codex, or Antigravity to get all skills, reviewer agents, and always-on writing rules.

### Claude Code

```bash
claude plugin marketplace add gbaolt/orchestrate
claude plugin install orchestrate@gbaolt
```

### Codex

```bash
codex plugin marketplace add https://github.com/gbaolt/orchestrate.git
codex plugin add orchestrate@gbaolt
```

### Antigravity

```bash
agy plugin install https://github.com/gbaolt/orchestrate
```

If the `agy` CLI is not installed, clone this repository into `~/.gemini/config/plugins/orchestrate`.

### Standalone skills

Install only the skills without plugin agents or global rules from GitHub with the [Skills CLI](https://github.com/vercel-labs/skills):

```bash
npx skills add gbaolt/orchestrate
```

To install only the main skill:

```bash
npx skills add gbaolt/orchestrate --skill orchestrate
```

The GitHub install command works even when the bundle does not appear in skills.sh search. According to the [skills.sh FAQ](https://skills.sh/docs/faq), directory listings are populated from anonymous CLI installation telemetry. Plugin installs and `--list` discovery do not register skill installs; telemetry must be enabled for an installation to contribute to the listing.

## Skills

| Skill | Invocation | What it does |
| --- | --- | --- |
| [orchestrate](./skills/orchestrate/SKILL.md) | User-invoked | Slices work into disjoint Wave 1 and Wave 2+ pull requests with no pstack dependency. Spawns parallel lead threads in isolated git worktrees, loads per-step guides (`triage.md` through `review.md`), runs packaged dual-lens code reviews, enforces a four-step auto-merge gate (`merge.md`), steers up to two rounds, and stacks Wave 2+ branches when Wave 1 stays open. |
| [orchestrate-poteto](./skills/orchestrate-poteto/SKILL.md) | User-invoked | Runs the pstack-backed variant of `/orchestrate`. Spawns parallel `/poteto-mode` lead threads that use pstack playbooks, `$thermos`, and the pstack Shipping playbook. |
| [setup-orchestrate](./skills/setup-orchestrate/SKILL.md) | Model-invoked | Calls `orchestrator_capabilities` to detect available T3 Code providers, models, and effort levels. Writes `~/.agents/orchestrate.md` or `<repo>/.agents/orchestrate.md` with role models (`lead`, `frontend`, `backend`, `bug-fix`, `perf-issue`, `research`, `verifiers`, `code-review`, `ui-review`) and the `auto-merge` default. |
| [ui-review](./skills/ui-review/SKILL.md) | Model-invoked | Runs a read-only visual and interaction UI review in a live browser using `design-taste-frontend` and `emil-design-eng`. Defaults to `antigravity/gemini-4-neon` at `medium` effort and asks the user before switching models if it is unavailable. |

## Plugin agents

Plugin installs expose two read-only reviewer agents:

| Agent | File | Scope |
| --- | --- | --- |
| `orchestrate:quality-reviewer` | [agents/quality-reviewer.md](./agents/quality-reviewer.md) | Audits branch diffs against `review-correctness.md` and `review-quality.md`, either combined or per lens (`lens: correctness`, `lens: quality`), using `unslop.md` prose rules. |
| `orchestrate:ui-reviewer` | [agents/ui-reviewer.md](./agents/ui-reviewer.md) | Runs the `ui-review` skill against desktop and mobile viewports and writes the verdict using `unslop.md` prose rules. |

## Plugin rules

[rules/AGENTS.md](./rules/AGENTS.md) applies the unslop writing rules on every turn when installed as a plugin. Standalone skill installs load the same rules from [skills/orchestrate/references/unslop.md](./skills/orchestrate/references/unslop.md).

## Prerequisites

- `/orchestrate` and `/setup-orchestrate` require T3 Code orchestration and thread tools (`orchestrator_capabilities`, `t3_thread_list`, `t3_thread_launch` or `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`). They do not require pstack.
- `/orchestrate-poteto` requires the pstack plugin (`poteto-mode` and `thermos`).
- `/ui-review` uses `design-taste-frontend` and `emil-design-eng`. When those skills are absent, `review.md` falls back to a standalone browser or static check.

## License

MIT
