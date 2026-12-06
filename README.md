# gbstack

**gbstack** is a plugin and skill bundle for T3 Code. Its skills run a coding task from triage to a reviewed PR, split a large task into parallel PRs, and put several agents on one shared goal. Other skills collect reviews from models by three providers, review a UI in a live browser, clean up code comments, and set the model each role uses.

## Installation

Install the full plugin in Claude Code, Codex, or Antigravity to get all skills, the `gb-agent` and reviewer agents, and the `/gb-agent` activation hook.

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

`gb-agent` reads its principles from `engineering-principles` and runs its reviews through `gb-review`, so install the three together. `gb-review` reads the role config and writing rules from `gb-agent`, so it needs the same three:

```bash
npx skills add gbaolt/gbstack --skill gb-agent --skill gb-review --skill engineering-principles
```

To install `/orchestrate` standalone, add it to that list so the shared lead, merge, and peer-teamwork references are available:

```bash
npx skills add gbaolt/gbstack --skill orchestrate --skill gb-agent --skill gb-review --skill engineering-principles
```

## Getting started

gbstack runs in T3 Code. `/orchestrate`, `/orchestrate-poteto`, `/teamwork`, and `council` start their agents with T3 Code's thread and delegate tools, so they DO NOT work in a plain Claude Code or Codex session.

1. Install gbstack with one of the commands in [Installation](#installation).
2. Run `/setup-gbstack` in a T3 Code thread. It lists the providers and models that T3 Code can reach, asks which model and effort each role uses, and writes your choices to `gbstack/gbstack-agents.md` in the running harness's home directory: `~/.claude/`, `$CODEX_HOME/` or `~/.codex/`, or `~/.gemini/`. It also copies the gbstack writing rules there as `unslop.md`, and after you confirm, it loads both files into that harness's `CLAUDE.md`, `AGENTS.md`, or `GEMINI.md`. Pick the project scope instead to write `<repo>/.agents/gbstack-agents.md`, which overrides the user config in that repository for every harness.

   Each harness keeps its own config, so run `/setup-gbstack` once in each harness you use. Run it again after you update gbstack, so the writing rules copy picks up the new rules.
3. Give `/gb-agent` a small task to check the setup:

   ```text
   /gb-agent fix the failing test in src/parser.test.ts
   ```

   The lead triages, implements, verifies, commits, pushes, opens a PR, and reviews it. You see a PR link when it finishes.

If you skip step 2, the skills use built-in defaults. Leads run on Claude Opus 5.5 at medium effort. The `bug-fix`, `perf-issue`, and `ui-review` roles run on `antigravity/gemini-4-neon` at medium effort. Every other role runs on the parent thread's model, and auto-merge stays off.

Two skills need other plugins:

- `/orchestrate-poteto` needs the pstack plugin for `poteto-mode` and `thermos`.
- `/ui-review` uses the `design-taste-frontend` and `emil-design-eng` skills. Without them, it falls back to a standalone browser check or a static review.

## Usage

Pick the skill by the shape of the task. One task with one PR goes to `/gb-agent`. Several independent PRs go to `/orchestrate`. Parts that depend on each other go to `/teamwork`.

### Run one task end to end

```text
/gb-agent add rate limiting to the /api/login route
```

The lead works in the current checkout. It stops to ask only before an irreversible action, such as a force-push to a shared branch, a deploy, or a data deletion.

The task shape decides which steps run. A research-only question ends with a cited answer and no commit. A bug fix starts with a reproduction, and a perf issue starts with a baseline number.

### Spawn gb-agent from another agent

Any session or skill can spawn the `gbstack:gb-agent` agent, with or without a `/gb-agent` lead above it. Give it a brief that names the task. The brief can also name the write scope, the acceptance bar, the steps it owns, and where to send the report:

```text
Read <absolute path to skills/gb-agent/SKILL.md> and work as a spawned gb-agent.
Task: make the date parser accept ISO week dates
Write scope: src/parser/
Steps you own: Triage through Commit
```

With no steps named, the agent triages, investigates, implements, and verifies. It then hands back the uncommitted diff with its check output. It never runs a step the brief didn't grant. If it owns Review but can't spawn reviewers, it reports `review-pending` instead of approving its own work.

### Split a large task into parallel PRs

```text
/orchestrate migrate the settings pages from Redux to Zustand
```

The orchestrator does not edit files. It splits the task into PRs with separate write scopes, groups them into waves, and shows you a plan table. After you approve the plan, it starts one `/gb-agent` thread per PR, each in its own worktree, and starts each later wave when the PRs it depends on are done. With auto-merge off, the later PRs stack on the open branches they depend on. Add `just launch` to the prompt to skip the approval. Auto-merge stays off unless you turn it on in the plan or in `/setup-gbstack`.

`/orchestrate-poteto` works the same way, but each thread runs pstack's `/poteto-mode`.

### Put a team on one shared goal

```text
/teamwork build the billing page with a backend endpoint and the UI that calls it
```

Use `/teamwork` when the parts cannot ship as independent PRs. Each specialist owns its own write scope, and the specialists message each other directly. Before launch, you approve a roster that lists each role, its model, and whether the team lands one PR or linked PRs.

### Get reviews from three providers

```text
council review the auth changes on this branch
```

The word `council` starts three read-only delegates, one strong model from each of three providers. For a code review, each delegate scores the change out of 10. If the work ends in a PR, the results go in the PR description.

### Review a branch or PR

```text
/gb-review 42
```

Pass a PR number, a branch name, or nothing to review the current branch. Two read-only reviewers run in parallel. One checks correctness and security, and the other checks structure against `engineering-principles`. A change that touches UI also gets `/ui-review`. You get one `PASS` or `BLOCK` verdict, and each finding comes with a `file:line` and a fix. `/gb-agent` runs the same review as its last step.

### Review a UI in a browser

```text
/ui-review the /dashboard route
```

The reviewer opens the page in a real browser, captures desktop and mobile screenshots, and checks layout, contrast, focus order, and motion. It returns `PASS` or `BLOCK` with a fix for each finding and never edits files.

### Cut the bytes an app sends over the wire

```text
/neon-performance-tuning
```

The skill hands the goal to the `perf-issue` model, `gemini-4-neon` by default, which decides how to cut the bytes by at least 50%. Every change follows `engineering-principles` and passes gb-agent's independent review. Each win gets its own PR with a before and after byte table from `scripts/wire-bytes.mjs`, before and after screenshots, and the command that reproduces the numbers. It never merges.

### Clean up code comments

```text
/audit-comments src/server
```

The skill deletes redundant and stale comments, files issues for workarounds, and moves design rationale into ADRs. It then adds a lint rule that rejects new comments and writes a `delete-comment` skill for the project.

### Change role models

Run `/setup-gbstack` again in the same harness. It loads the current file and lets you change any role. To take gbstack out of a harness's instruction file, ask `/setup-gbstack` to remove it.

## Skills

| Skill                                                      | Invocation    | What it does                                                                                            |
| ---------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------- |
| [gb-agent](./skills/gb-agent/SKILL.md)                     | Model-invoked | Runs a task from triage to a reviewed PR, or runs only the steps a parent's brief grants.               |
| [gb-review](./skills/gb-review/SKILL.md)                   | Model-invoked | Reviews a PR, a branch, or the current diff with independent correctness, quality, and UI reviewers.    |
| [engineering-principles](./skills/engineering-principles/SKILL.md) | User-invoked | Lists the code principles that gb-agent and its reviewers apply. Run it to load them into any session. |
| [neon-performance-tuning](./skills/neon-performance-tuning/SKILL.md) | User-invoked | Hands the `perf-issue` model, at high effort, a goal of cutting the bytes an app sends and receives by at least 50%, with one benchmarked PR per win. |
| [orchestrate](./skills/orchestrate/SKILL.md)               | User-invoked  | Splits a large task into parallel PRs, each built by its own agent in a separate worktree.              |
| [orchestrate-poteto](./skills/orchestrate-poteto/SKILL.md) | User-invoked  | Same as `orchestrate`, but each agent runs pstack's `/poteto-mode`.                                     |
| [teamwork](./skills/teamwork/SKILL.md)                     | Model-invoked | Puts several specialist agents on one shared goal and lets them message each other.                     |
| [setup-gbstack](./skills/setup-gbstack/SKILL.md)           | Model-invoked | Picks which model and effort each role uses, saves it to `gbstack-agents.md`, and loads it into your instruction file. |
| [ui-review](./skills/ui-review/SKILL.md)                   | Model-invoked | Reviews a UI in a live browser for layout, contrast, focus order, and motion.                           |
| [audit-comments](./skills/audit-comments/SKILL.md)         | Model-invoked | Finds stale or redundant code comments and removes or replaces them.                                    |
| [council](./skills/council/SKILL.md)                       | Model-invoked | Asks several models from different providers the same question and loops until they share an agreement. |

## License

Licensed under the [MIT license](./LICENSE).
