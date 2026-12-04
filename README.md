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
| [gb-agent](./skills/gb-agent/SKILL.md) | Model-invoked | Runs a task end to end as the lead engineer, from triage to merged PR. |
| [orchestrate](./skills/orchestrate/SKILL.md) | User-invoked | Splits a large task into parallel PRs, each built by its own agent in a separate worktree. |
| [orchestrate-poteto](./skills/orchestrate-poteto/SKILL.md) | User-invoked | Same as `orchestrate`, but each agent runs pstack's `/poteto-mode`. |
| [teamwork](./skills/teamwork/SKILL.md) | Model-invoked | Puts several specialist agents on one shared goal and lets them message each other. |
| [setup-orchestrate](./skills/setup-orchestrate/SKILL.md) | Model-invoked | Picks which model and effort each role uses and saves the choice to `.agents/orchestrate.md`. |
| [ui-review](./skills/ui-review/SKILL.md) | Model-invoked | Reviews a UI in a live browser for layout, contrast, focus order, and motion. |
| [audit-comments](./skills/audit-comments/SKILL.md) | Model-invoked | Finds stale or redundant code comments and removes or replaces them. |
| [council](./skills/council/SKILL.md) | Model-invoked | Asks several models from different providers the same question and loops until they share an agreement. |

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

- gbstack requires T3 Code to run `/orchestrate` and `/orchestrate-poteto`.
- `/orchestrate-poteto` requires the pstack plugin (`poteto-mode` and `thermos`).
- `/ui-review` uses `design-taste-frontend` and `emil-design-eng`. When those skills are absent, `review.md` falls back to a standalone browser or static check.

## License

Licensed under the [MIT license](./LICENSE).
