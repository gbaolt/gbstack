---
name: instruction
description: Answer questions about gbstack setup, role-model routing, and choosing the right gbstack skill for a task. Read-only router for users and agents. Use for /instruction or when an agent or user asks how gbstack works.
---

# Instruction

Answer questions about gbstack, cite the source skill file, and give one example command or prompt. Do not start the task itself.

If the message asks you to perform engineering work rather than asking how gbstack works, read [`../gb-agent/SKILL.md`](../gb-agent/SKILL.md) and run that workflow instead.

Before you explain a skill's behavior or recommend skipping a step, read that skill's `SKILL.md` using the relative links below. When replying to a human, link the public copy at `https://github.com/gbaolt/gbstack/blob/main/skills/<name>/SKILL.md`.

## Check live state when it affects the answer

Check only the files that matter for the question:

- **Model routing or setup.** Check `<repo>/.agents/gbstack-agents.md`, then the current tool's `gbstack/gbstack-agents.md` (`~/.claude/`, `$CODEX_HOME/` or `~/.codex/`, or `~/.gemini/`). Mention `/setup-gbstack` if no config exists and the question is about setup, models, or cost.
- **Verification or performance tuning.** Check whether `<repo>/.agents/skills/verify/SKILL.md` exists. Mention `/setup-verify` if it is missing and the question is about proving behavior or running `/neon-performance-tuning`. Mention `/maintain-verify` if it exists and may be out of date.

## Pick a skill

| Situation | Skill | Invocation |
| --- | --- | --- |
| Run one engineering task or write a sized plan | [`/gb-agent`](../gb-agent/SKILL.md) | Model-invoked |
| Act as a read-only `gb-agent` dispatcher splitting work or consuming a plan across waves | [`/orchestrate`](../orchestrate/SKILL.md) | User-invoked |
| Split a large task into parallel PRs using pstack's `/poteto-mode` | [`/orchestrate-poteto`](../orchestrate-poteto/SKILL.md) | User-invoked |
| Put specialist agents on one shared goal where parts must talk | [`/teamwork`](../teamwork/SKILL.md) | Model-invoked |
| Review a PR, branch, or current diff with independent reviewers | [`/gb-review`](../gb-review/SKILL.md) | Model-invoked |
| Review a UI in a live browser for layout, contrast, focus, and motion | [`/ui-review`](../ui-review/SKILL.md) | Model-invoked |
| Get a multi-provider second opinion from three models | [`council`](../council/SKILL.md) | Model-invoked |
| Cut an app's primary performance metric by 50% with benchmarked PRs | [`/neon-performance-tuning`](../neon-performance-tuning/SKILL.md) | User-invoked |
| Generate a token-efficient project `verify` skill once per repo | [`/setup-verify`](../setup-verify/SKILL.md) | User-invoked |
| Audit and update a project's `verify` skill after code changes | [`/maintain-verify`](../maintain-verify/SKILL.md) | User-invoked |
| Load gbstack's engineering principles into a session | [`/engineering-principles`](../engineering-principles/SKILL.md) | User-invoked |
| Remove stale or redundant code comments and add a lint rule | [`/audit-comments`](../audit-comments/SKILL.md) | User-invoked |
| Configure per-role provider, model, effort, and auto-merge defaults | [`/setup-gbstack`](../setup-gbstack/SKILL.md) | User-invoked |
| Ask how gbstack works or which skill fits a task | `/instruction` | Model-invoked |
| Have the agent restate your goals and problem in its own words | [`/restate`](../restate/SKILL.md) | User-invoked |

If a skill directory next to this one is missing from the table, read its `SKILL.md` frontmatter and route from its description.

## Close calls

- `/gb-agent` handles one task ending in one PR (skipping planning on Tier 1 and delegating locked Tier 2 and Tier 3 slices to slim workers), or writes a plan sized to the feature. `/orchestrate` runs as a read-only `gb-agent` dispatcher loading engineering principles, consumes macro or detailed plans, and launches parallel PR threads across waves. `/teamwork` handles dependent work where specialists message each other.
- `/gb-review` runs `single-pass` review on Tier 1 diffs, `dual-lens` correctness and quality reviewers on Tier 2 and Tier 3 diffs (plus `/ui-review` when a diff adds a page, a component, a section, or an interaction pattern, or changes design tokens or shared styles), and `council` on high-risk changes for a `PASS` or `BLOCK` verdict. `/ui-review` runs only the browser UI check. `council` queries three providers for a second opinion or high-risk review.
- `/setup-verify` creates `.agents/skills/verify/` once per repository. `/maintain-verify` audits and updates an existing `.agents/skills/verify/` against recent commits.

## Troubleshoot a run

| Symptom | Fix |
| --- | --- |
| A role ran on the wrong model | Check `<repo>/.agents/gbstack-agents.md`, then the user config in `gbstack/gbstack-agents.md`. Run `/setup-gbstack` to update it. `/orchestrate-poteto` ignores both files and follows the pstack model rule, so run `/setup-pstack` for that skill. |
| `/orchestrate`, `/teamwork`, or `council` cannot launch workers | Run inside T3 Code. Those skills require T3 Code threads and `delegate_task`. |
| A spawned `gb-agent` returned `review-pending` | The child could not spawn independent reviewers. Run `/gb-review` on its branch or diff. |
| `/gb-agent` is verifying changes manually and spending many tokens | Run `/setup-verify` once to create compact verification scripts in `.agents/skills/verify/`. |
| Project `verify` scripts fail after a refactor | Run `/maintain-verify` to audit changed features and update the scripts. |
| A role's model is missing in the current environment | Most roles fall back to `inherit-parent` and report the fallback. `code-review`, `ui-review`, and `/neon-performance-tuning` never fall back; run `/setup-gbstack` to pick an available model. |

## Reply format

Lead with the direct answer. Include at most one example prompt or command in a fenced code block. End with the link to the source `SKILL.md`. Keep the reply short unless the caller asked for the full list of skills.
