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

This install leaves out the plugin's `scripts/` directory. Without it, the delivery gate cannot reuse a focused check or accept a formal check, and a producer cannot compute a contract digest. To get every script, install the full plugin. If your tool cannot install plugins, clone the repository. Then give the agent the absolute path of the clone as the gbstack root, and tell it to run every workflow script from there:

```bash
git clone https://github.com/gbaolt/gbstack.git
```

## Requirements

- The workflow scripts need Node.js 22 or later and Git. Without Node.js 22, the full path follows [a sequential procedure](./skills/gb-agent/references/verify.md#work-without-nodejs), and `/orchestrate` starts dependent work [only after its producers finish](./skills/orchestrate/references/dependencies.md#work-without-the-command).
- `/orchestrate`, `/orchestrate-poteto`, `/teamwork`, `council`, and cross-provider roles need T3 Code.
- `/orchestrate-poteto` needs the `pstack` plugin. No other skill needs it.
- `/ui-review` uses `design-taste-frontend` and `emil-design-eng` when they are installed.
- A formal check needs only the tool that its own project skill names. gbstack never installs a solver during a routine task.

## Getting started

1. Install gbstack using one of the commands in [Installation](#installation).
2. Run `/setup-gbstack` in a T3 Code thread to configure per-role models and load the writing rules into your instruction file.
3. Run `/setup-verify` once in a repository to generate compact verification scripts, then run `/gb-agent <task>`.

Steps 2 and 3 are optional. Without them, `/gb-agent` uses the default models and the repository's own checks.

## Usage

Pick a command by the shape of the work:

| The work | Command |
| --- | --- |
| A local fix or feature | `/gb-agent <task>` |
| A reviewed pull request | `/gb-agent <task> and open a PR` |
| A large task split into independent PRs | `/orchestrate <task>` |
| Dependent parts that need to coordinate | `/teamwork <task>` |
| A review of a branch or PR | `/gb-review [pr or branch]` |
| A second opinion from three providers | `council <question or review>` |
| One-time scripted verification for a repo | `/setup-verify` |
| A repeatable formal check of one costly property | `/setup-formal-verify [area]` |
| An update to formal checks after the code changed | `/maintain-formal-verify [area]` |
| Performance tuning against verify scripts | `/neon-performance-tuning` |
| Questions about setup or picking a skill | `/instruction <question>` |
| A check that the agent understood your goal | `/restate` |

Ask `/instruction <question>` for detailed rules, model checks, or troubleshooting.

## How a task is sized, checked, and reviewed

Solo `/gb-agent` requests leave edits uncommitted by default. Ask for a commit, a push, or a PR to change where the agent stops. A request for thorough review keeps the same delivery limit.

The [quick path](./skills/gb-agent/references/quick.md) applies to small local changes with known callers and no identified risk. Focused Verify exercises the real behavior and runs scoped checks without independent review. If evidence is missing or the scope grows beyond the limits, the lead switches to the [full path](./skills/gb-agent/SKILL.md#full-path). Push and PR requests always use the full path.

`/gb-agent` sizes the implementation and assesses the risk separately. The size decides how much to plan. The review gate comes from the actual diff, so a one-line change to an authorization rule still gets two reviewers. A plan or a prompt can raise the gate but cannot lower it.

For an isolated PR, the lead commits locally before running checks and reviews in parallel. Reviewers inspect the same commit that the checks cover. The lead pushes the completed change and opens the PR only after the delivery gate passes.

On the full path, for a shared checkout or work that must stay uncommitted, the lead [freezes the working tree](skills/gb-agent/references/verify.md#2-freeze-the-candidate). Slow hooks that duplicate checks can also justify deferring the commit. If a hook changes the reviewed content, the lead reruns affected checks and reviews before publication.

Nobody has measured yet whether this workflow is faster than the previous one. [Compare the workflows](./docs/benchmarks/compare-the-workflows.md) gives the procedure and the rules for rejecting a change.

## Formal checks

Formal checks are optional, and each one belongs to a single repository.

- **Create one** with `/setup-formal-verify` when a failure is costly and tests rarely reach it. Typical causes are concurrency, retries, and state transitions. Run it once for each area.
- **Run it** with the `command` in `.agents/skills/<area>/coverage.json`. `/gb-agent` runs an active check when a change affects the covered code, and skips it for unrelated work.
- **Maintain it** with `/maintain-formal-verify` after the covered code changes, or when the check reports `stale`.

A pass covers only the recorded property, bounds, and assumptions. Generated tests are not proofs. If a task requires a proof and no check exists, `/gb-agent` reports `blocked` before it starts a review.

## Skills

| Skill | Invocation | What it does |
| --- | --- | --- |
| [instruction](./skills/instruction/SKILL.md) | Model-invoked | Answers user and agent questions about gbstack setup, routing, and skills without starting work. |
| [setup-gbstack](./skills/setup-gbstack/SKILL.md) | User-invoked | Suggests role models from your live T3 Code catalog and saves your choices, with auto-merge defaults, in `gbstack-agents.md`. |
| [setup-verify](./skills/setup-verify/SKILL.md) | User-invoked | Generates a token-efficient project `verify` skill and scripts in `.agents/skills/verify/` once per repo. |
| [maintain-verify](./skills/maintain-verify/SKILL.md) | User-invoked | Audits and updates `.agents/skills/verify/` against recent commits. |
| [setup-formal-verify](./skills/setup-formal-verify/SKILL.md) | User-invoked | Generates a project skill that formally checks one costly property, and proves that the check can fail. |
| [maintain-formal-verify](./skills/maintain-formal-verify/SKILL.md) | User-invoked | Compares formal checks with changed code and separates model errors, intended changes, and product bugs. |
| [gb-agent](./skills/gb-agent/SKILL.md) | Model-invoked | Handles local edits, reviewed delivery, and plans. |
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
