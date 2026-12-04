# gbstack

Plugin and skill bundle for T3 Code. It ships the `/gb-agent` lead workflow, parallel PR wave orchestration, collaborative specialist teams, multi-model `council` reviews, comment audits, role-model setup, and live-browser UI reviews.

## Installation

Install the full plugin in Claude Code, Codex, or Antigravity to get all skills, reviewer agents, the `/gb-agent` activation hook, and always-on writing rules.

### Claude Code

```bash
claude plugin marketplace add gbaolt/gbstack
claude plugin install gbstack@gbaolt
```

### Codex

```bash
codex plugin marketplace add https://github.com/gbaolt/gbstack.git
codex plugin add gbstack@gbaolt
```

### Antigravity

```bash
agy plugin install https://github.com/gbaolt/gbstack
```

If the `agy` CLI is not installed, clone this repository into `~/.gemini/config/plugins/gbstack`.

### Standalone skills

Install only the skills without plugin agents, hooks, or global rules:

```bash
npx skills add gbaolt/gbstack
```

To install `/orchestrate` standalone, include `gb-agent` so the shared lead, merge, and peer-teamwork references are available:

```bash
npx skills add gbaolt/gbstack --skill orchestrate --skill gb-agent
```

## Skills

| Skill | Invocation | What it does |
| --- | --- | --- |
| [gb-agent](./skills/gb-agent/SKILL.md) | Model-invoked | Autonomous lead engineering workflow covering `principles.md`, `unslop.md`, `triage.md` through `review.md`, `merge.md`, and `teamwork.md`. Runs in solo threads or inside `/orchestrate` and `/teamwork` leads. |
| [orchestrate](./skills/orchestrate/SKILL.md) | User-invoked | Slices work into disjoint Wave 1 and Wave 2+ pull requests with no pstack dependency. Spawns parallel `/gb-agent` lead threads in isolated git worktrees, supports peer sibling messaging, mid-flight steering (`steering.md`), high-stakes `council` reviews, auto-merge (`merge.md`), and stacked Wave 2+ branches. |
| [orchestrate-poteto](./skills/orchestrate-poteto/SKILL.md) | User-invoked | Runs the pstack-backed variant of `/orchestrate`. Spawns parallel `/poteto-mode` lead threads with pstack playbooks, `$thermos`, peer sibling messaging (`teamwork.md`), and mid-flight steering (`steering.md`). |
| [teamwork](./skills/teamwork/SKILL.md) | Model-invoked | Triggered by `/gbstack:teamwork`, `/teamwork`, or `"team work with..."`. Forms a roster of specialist threads on one shared goal with isolated worktrees per code writer, direct peer `t3_thread_send` messaging, high-stakes `council` reviews, and mid-flight steering. |
| [setup-orchestrate](./skills/setup-orchestrate/SKILL.md) | Model-invoked | Calls `orchestrator_capabilities` to detect available T3 Code providers, models, and effort levels. Writes `~/.agents/orchestrate.md` or `<repo>/.agents/orchestrate.md` with role models and the `auto-merge` default. |
| [ui-review](./skills/ui-review/SKILL.md) | Model-invoked | Runs a read-only visual and interaction UI review in a live browser using `design-taste-frontend` and `emil-design-eng`. Defaults to `antigravity/gemini-4-neon` at `medium` effort and asks the user before switching models if it is unavailable. |
| [audit-comments](./skills/audit-comments/SKILL.md) | Model-invoked | Audits code comments across a repository or scope. Deletes tautologies and stale comments, files issues for workarounds, records decisions in ADRs, and enforces a lint baseline. |
| [council](./skills/council/SKILL.md) | Model-invoked | Runs three flagship models across three providers in parallel for multi-model review, scoring, and tie-breaking. Copied from [tstack](https://github.com/t3dotgg/tstack). |

## Plugin hooks

[hooks/gb-agent-start.mjs](./hooks/gb-agent-start.mjs) runs only when `/gb-agent` is invoked. It is wired through [hooks/hooks.json](./hooks/hooks.json) for Claude Code, [hooks/codex-hooks.json](./hooks/codex-hooks.json) for Codex, and [hooks.json](./hooks.json) for Antigravity. It stays silent on normal sessions so it does not conflict with `pstack`'s `SessionStart` hook. When triggered, it injects the active `<repo>/.agents/orchestrate.md` or `~/.agents/orchestrate.md` role-model config and pipeline guardrails.

## Plugin agents

Plugin installs expose two read-only reviewer agents:

| Agent | File | Scope |
| --- | --- | --- |
| `gbstack:quality-reviewer` | [agents/quality-reviewer.md](./agents/quality-reviewer.md) | Audits branch diffs against `review-correctness.md` and `review-quality.md`, combined or per lens (`lens: correctness`, `lens: quality`), using `unslop.md` prose rules. |
| `gbstack:ui-reviewer` | [agents/ui-reviewer.md](./agents/ui-reviewer.md) | Runs the `ui-review` skill against desktop and mobile viewports and writes the verdict using `unslop.md` prose rules. |

## Plugin rules

[rules/AGENTS.md](./rules/AGENTS.md) applies the unslop writing rules on every turn when installed as a plugin. Standalone skill installs load the same rules from [skills/gb-agent/references/unslop.md](./skills/gb-agent/references/unslop.md).

## Prerequisites

- `/orchestrate`, `/teamwork`, and `/setup-orchestrate` require T3 Code orchestration and thread tools (`orchestrator_capabilities`, `t3_thread_list`, `t3_thread_launch` or `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`). They do not require pstack.
- `/orchestrate-poteto` requires the pstack plugin (`poteto-mode` and `thermos`).
- `/ui-review` uses `design-taste-frontend` and `emil-design-eng`. When those skills are absent, `review.md` falls back to a standalone browser or static check.
- The `/gb-agent` activation hook requires `node` on `PATH`.

## License

MIT
