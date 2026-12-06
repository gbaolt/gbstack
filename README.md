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

## Getting started

In this section, you set the model for each role and run one task from a prompt to a reviewed PR.

`/gb-agent`, `/gb-review`, and `/ui-review` run in any harness. A role that runs on another provider needs T3 Code's `delegate_task`, so run gbstack in T3 Code to use every role. `/orchestrate`, `/orchestrate-poteto`, `/teamwork`, and `council` start their agents as T3 Code threads and delegates, so they don't run outside T3 Code. With the default roles, UI reviews and council reviews also need T3 Code. In `/gb-agent`, a role whose model is missing runs on the parent model, except the reviewer roles.

1. Install gbstack with one of the commands in [Installation](#installation).
2. In a T3 Code thread, run `/setup-gbstack`.

   It lists the providers and models T3 Code can reach, and it asks which model and effort each role uses. It writes your answers to `gbstack/gbstack-agents.md` in the harness's home directory. After you confirm, it loads that file and the gbstack writing rules into the harness's `CLAUDE.md`, `AGENTS.md`, or `GEMINI.md`.

   To set roles for one repository only, pick the project scope. It writes `<repo>/.agents/gbstack-agents.md`, which overrides the user config in that repository for every harness.
3. Give `/gb-agent` a small task:

   ```text
   /gb-agent fix the failing test in src/parser.test.ts
   ```

   The agent classifies the task as a bug fix and reproduces the failure before it edits anything. It verifies the fix, commits, pushes, opens a PR, and runs `/gb-review` on it. Its last message is a report with the status, each check it ran with the output, the PR URL, and the review verdict.

Each harness keeps its own config, so run `/setup-gbstack` once in each harness you use. Run it again after you update gbstack, so your instruction file picks up the new writing rules.

If you skip `/setup-gbstack`, the skills use built-in defaults.

Two skills need other plugins:

- `/orchestrate-poteto` needs the pstack plugin for `poteto-mode` and `thermos`.
- `/ui-review` uses the `design-taste-frontend` and `emil-design-eng` skills. Without them, it falls back to a standalone browser check or a static review.

## Usage

Pick the skill by the shape of the work:

| The work | Skill |
| --- | --- |
| One task that ends in one PR | `/gb-agent` |
| A large task that splits into independent PRs | `/orchestrate` |
| Parts that depend on each other and need to talk | `/teamwork` |
| A review of a branch or PR you already have | `/gb-review` |
| A second opinion from three providers | `council` |
| Generate scripted verification once per repo | `/setup-verify` |
| Ask how gbstack works or which skill fits | `/gbstack-help` |

### Run one task end to end

```text
/gb-agent add rate limiting to the /api/login route
```

The agent works in the current checkout. Triage picks the task shape, and the shape decides which steps run:

- A bug fix starts with a reproduction. It's done when the reproduction fails before the fix and passes after it.
- A perf issue starts with a baseline number. It's done when the same command shows the gain.
- A research-only question stops after Investigate. It ends with an answer that cites `file:line` or command output, and it commits nothing.

Every task that changes code ends with `/gb-review`, and the agent never approves its own work. It stops to ask only before an irreversible action, such as a force-push to a shared branch, a deploy, or a data deletion. To keep a task off the remote, say `local-only` in the prompt. The agent then skips Push and PR.

### Hand a task to a gb-agent subagent

Any session or skill can spawn the `gbstack:gb-agent` agent, with or without a `/gb-agent` lead above it. Its brief names the task. The brief can also name the write scope, the acceptance bar, the steps the agent owns, and where to send the report:

```text
Read <absolute path to skills/gb-agent/SKILL.md> and work as a spawned gb-agent.
Task: make the date parser accept ISO week dates
Write scope: src/parser/
Steps you own: Triage through Commit
```

With no steps named, the agent triages, investigates, implements, and verifies. It then hands back the uncommitted diff with its check output. It never runs a step the brief didn't grant. Its report starts with one of these statuses:

- `done` means every step it owned passed.
- `blocked` means it can't finish, such as when a review still blocks after 2 fix rounds.
- `needs-decision` means it needs a call it can't make, such as a contradictory brief, a product question, or a missing model.
- `review-pending` means it owns Review but can't spawn reviewers. Run `/gb-review` on its change.

### Split a large task into parallel PRs

```text
/orchestrate migrate the settings pages from Redux to Zustand
```

The orchestrator doesn't edit files. It splits the task into PRs with separate write scopes, groups them into waves, and shows you a plan table. After you approve the plan, it starts one `/gb-agent` thread per PR, each in its own worktree. It starts each later wave when the PRs that wave depends on are done. With auto-merge off, the later PRs stack on the open branches they depend on.

To skip the approval, add `just launch` to the prompt. Auto-merge stays off unless you turn it on in the plan or in `/setup-gbstack`.

`/orchestrate-poteto` works the same way, but each thread runs pstack's `/poteto-mode`.

### Put a team on one shared goal

```text
/teamwork build the billing page with a backend endpoint and the UI that calls it
```

Use `/teamwork` when the parts can't ship as independent PRs. Each specialist owns its own write scope, and the specialists message each other directly. Before launch, you approve a roster that lists each role, its model, and whether the team lands one PR or linked PRs.

### Review a branch or PR

```text
/gb-review 42
```

Pass a PR number, a branch name, or nothing to review the current branch. Two read-only reviewers run in parallel. One checks correctness and security, and the other checks structure against `engineering-principles`. A change that touches UI also gets `/ui-review`. The reviewers never edit files. You get one `PASS` or `BLOCK` verdict, and each finding has a `file:line` and a fix.

For a change that adds an unexpected high-risk boundary, such as auth, a data migration, or a public API break, gb-review runs `council` in place of the two reviewers.

### Review a UI in a browser

```text
/ui-review the /dashboard route
```

The reviewer opens the page in a real browser, captures desktop and mobile screenshots, and checks layout, contrast, focus order, and motion. It returns `PASS` or `BLOCK` with a fix for each finding and never edits files.

### Get reviews from three providers

```text
council review the auth changes on this branch
```

The word `council` starts three read-only delegates, one strong model from each of three providers. For a code review, each delegate scores the change out of 10. If the work ends in a PR, the results go in the PR description.

### Tune app performance

```text
/neon-performance-tuning
```

The skill hands the goal to the `perf-issue` model, `gemini-4-neon` by default, which cuts the app's primary performance metric (wire bytes for web apps, latency or payload bytes for APIs, wall time or peak memory for CLIs and libraries) by at least 50%. Every change follows `engineering-principles` and passes gb-agent's review. It measures with the project's `.agents/skills/verify/` scripts and runs `/setup-verify` first if that skill is missing. Each win gets its own PR with these items:

- A before and after metric table from five runs of the project verify script.
- Before and after screenshots for visual apps, or before and after JSON summaries for non-web apps.
- The command that reproduces the numbers.

The skill never merges.

### Generate and maintain project verification

```text
/setup-verify
```

Run `/setup-verify` once per repository to create a compact `.agents/skills/verify/` skill (with a `.claude/skills/verify/SKILL.md` reference) and executable `doctor`, `drive`, and `cleanup` scripts that return compact JSON summaries. `/gb-agent` and `/neon-performance-tuning` reuse those scripts automatically.

```text
/maintain-verify
```

Run `/maintain-verify` as the app changes to diff from the last verified commit SHA, audit only affected features (or all features with `--full`), and update the verification scripts.

### Ask questions about gbstack

```text
/gbstack-help which skill should I use for two dependent PRs?
```

`/gbstack-help` is a read-only router for both users and agents. It checks local config state when relevant, answers the question, links the matching `SKILL.md`, and returns one example prompt without starting the task.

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
| [neon-performance-tuning](./skills/neon-performance-tuning/SKILL.md) | User-invoked | Cuts an app's primary performance metric by 50% using the project's verify scripts and Gemini 4 Neon. |
| [setup-verify](./skills/setup-verify/SKILL.md)             | User-invoked  | Generates a token-efficient project `verify` skill and scripts in `.agents/skills/verify/` once per repo. |
| [maintain-verify](./skills/maintain-verify/SKILL.md)       | Model-invoked | Audits and updates a project's `.agents/skills/verify/` skill against recent commits.                   |
| [gbstack-help](./skills/gbstack-help/SKILL.md)             | Model-invoked | Read-only router that answers user and agent questions about gbstack setup and skills.                  |
| [orchestrate](./skills/orchestrate/SKILL.md)               | User-invoked  | Splits a large task into parallel PRs, each built by its own agent in a separate worktree.              |
| [orchestrate-poteto](./skills/orchestrate-poteto/SKILL.md) | User-invoked  | Same as `orchestrate`, but each agent runs pstack's `/poteto-mode`.                                     |
| [teamwork](./skills/teamwork/SKILL.md)                     | Model-invoked | Puts several specialist agents on one shared goal and lets them message each other.                     |
| [setup-gbstack](./skills/setup-gbstack/SKILL.md)           | Model-invoked | Picks which model and effort each role uses, saves it to `gbstack-agents.md`, and loads it into your instruction file. |
| [ui-review](./skills/ui-review/SKILL.md)                   | Model-invoked | Reviews a UI in a live browser for layout, contrast, focus order, and motion.                           |
| [audit-comments](./skills/audit-comments/SKILL.md)         | Model-invoked | Finds stale or redundant code comments and removes or replaces them.                                    |
| [council](./skills/council/SKILL.md)                       | Model-invoked | Asks several models from different providers the same question and loops until they share an agreement. |

## License

Licensed under the [MIT license](./LICENSE).
