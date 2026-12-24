# gbstack

**gbstack** is a plugin and skill bundle for T3 Code. Its skills run coding tasks from triage to reviewed PRs, split work into parallel PRs, coordinate specialist agents, and verify app behavior with compact scripts.

## Installation

Install the full plugin in Claude Code, Codex, or Antigravity to get all skills, plugin agents and hooks.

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

Install only the skills without plugin agents or hooks:

```bash
npx skills add gbaolt/gbstack
```

## Getting started

1. Install gbstack using one of the commands in [Installation](#installation).
2. Run `/setup-gbstack` in a T3 Code thread to configure per-role models and load the writing rules into your instruction file.
3. Run `/setup-verify` once in a repository to generate compact verification scripts, then run `/gb-agent <task>`.

`/orchestrate`, `/orchestrate-poteto`, `/teamwork`, `council`, and cross-provider roles require T3 Code. `/orchestrate-poteto` also requires the `pstack` plugin, and `/ui-review` uses `design-taste-frontend` and `emil-design-eng` when installed.

## Usage

Pick a command by the shape of the work:

| The work | Command |
| --- | --- |
| One task that ends in one PR | `/gb-agent <task>` |
| A large task split into independent PRs | `/orchestrate <task>` |
| Dependent parts that need to coordinate | `/teamwork <task>` |
| A review of a branch or PR | `/gb-review [pr or branch]` |
| A second opinion from three providers | `council <question or review>` |
| One-time scripted verification for a repo | `/setup-verify` |
| Performance tuning against verify scripts | `/neon-performance-tuning` |
| Questions about setup or picking a skill | `/instruction <question>` |
| A check that the agent understood your goal | `/restate` |

Ask `/instruction <question>` for detailed rules, model checks, or troubleshooting.

## Skills

| Skill | Invocation | What it does |
| --- | --- | --- |
| [instruction](./skills/instruction/SKILL.md) | Model-invoked | Answers user and agent questions about gbstack setup, routing, and skills without starting work. |
| [setup-gbstack](./skills/setup-gbstack/SKILL.md) | User-invoked | Suggests role models from your live T3 Code catalog and saves your choices, with auto-merge defaults, in `gbstack-agents.md`. |
| [setup-verify](./skills/setup-verify/SKILL.md) | User-invoked | Generates a token-efficient project `verify` skill and scripts in `.agents/skills/verify/` once per repo. |
| [maintain-verify](./skills/maintain-verify/SKILL.md) | User-invoked | Audits and updates `.agents/skills/verify/` against recent commits. |
| [gb-agent](./skills/gb-agent/SKILL.md) | Model-invoked | Runs one task from triage to a reviewed PR, or writes a sized plan. |
| [orchestrate](./skills/orchestrate/SKILL.md) | User-invoked | Runs as a read-only `gb-agent` dispatcher loading engineering principles to slice or consume plans into parallel PR waves. |
| [orchestrate-poteto](./skills/orchestrate-poteto/SKILL.md) | User-invoked | Runs the `/orchestrate` workflow using pstack's `/poteto-mode` in each thread and the models from `/setup-pstack`. |
| [teamwork](./skills/teamwork/SKILL.md) | Model-invoked | Puts specialist agents on one shared goal where parts must coordinate directly. |
| [gb-review](./skills/gb-review/SKILL.md) | Model-invoked | Reviews a PR, branch, or diff with independent correctness, quality, and UI reviewers. |
| [ui-review](./skills/ui-review/SKILL.md) | Model-invoked | Reviews a UI in a live browser for layout, contrast, focus order, and motion. |
| [council](./skills/council/SKILL.md) | Model-invoked | Collects a second opinion from three providers and loops until they agree. |
| [neon-performance-tuning](./skills/neon-performance-tuning/SKILL.md) | User-invoked | Aims to cut an app's primary performance metric by at least 50% using Gemini 4 Neon. |
| [engineering-principles](./skills/engineering-principles/SKILL.md) | User-invoked | Loads the code principles that `/gb-agent` and `/gb-review` enforce. |
| [audit-comments](./skills/audit-comments/SKILL.md) | User-invoked | Removes stale or redundant code comments and adds a lint rule to block new ones. |
| [restate](./skills/restate/SKILL.md) | User-invoked | Restates the user's goals and the problem they are trying to solve. |

## License

Licensed under the [MIT license](./LICENSE).
