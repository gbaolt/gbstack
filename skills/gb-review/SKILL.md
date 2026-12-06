---
name: gb-review
description: Independent read-only review of a PR, a branch, or the current diff, by separate correctness and code-quality reviewers, plus a live UI review when the change touches UI. Returns one PASS or BLOCK verdict. Use for /gb-review, for gb-agent's Review step, or when asked to review a branch or PR with gbstack.
---

# GB Review

Run independent reviewers on a change and merge their reports into one verdict. You coordinate the review. You never edit files, and you never approve a change you didn't have reviewed.

**Required first action**: Read [`../engineering-principles/SKILL.md`](../engineering-principles/SKILL.md) and [`../gb-agent/references/unslop.md`](../gb-agent/references/unslop.md). Apply `unslop.md` to every brief and to the final report.

## Steps

### 1. Resolve the target

- **A PR number or URL.** Read its base branch and head SHA with the tool that [gb-agent's `pr.md`](../gb-agent/references/pr.md#pick-the-pr-tool-for-the-host) picks for your host. If the current checkout is not on the PR head, fetch the head and run `git worktree add` on it, so the user's checkout stays untouched.
- **A branch name.** Review it against the default branch.
- **No target.** Review the current branch against its base, plus any uncommitted changes.

Record the base branch, the `head` SHA, and the list of changed files. Reviewers need the full checkout, not only the diff, so they can trace callers.

*Done when the base, the `head` SHA, and the changed files are recorded.*

### 2. Resolve the reviewer models

Resolve the `code-review` and `ui-review` roles as step 1 of [gb-agent's pipeline](../gb-agent/SKILL.md#1-load-config-and-boundaries) does. If a model you need is unavailable, return `needs-decision` instead of switching models.

If your harness can't spawn subagents, as with a Claude Code subagent, stop here and return `review-pending`. No independent reviewer can run from here.

### 3. Pick the review gate

- **`dual-lens`** is the default.
- **`council`** replaces `dual-lens` when the caller passes `Review gate: council` or the user asks for `council`. It also replaces it when the change adds an unexpected high-risk boundary, such as auth, a data migration, or a public API break. Run the review part of [`../council/SKILL.md`](../council/SKILL.md) with its three-provider rule. Skip its edits, its fix rounds, and its PR description update, and return its `## Council review` score table in your report. If fewer than three providers are available in `orchestrator_capabilities`, return `needs-decision` instead of running fewer.

### 4. Run the code reviewers

For `dual-lens`, start two read-only reviewers in the same turn on the `code-review` model. Pick the transport as gb-agent's [spawn section](../gb-agent/SKILL.md#spawn-gb-agent-subagents-for-code) does, but use the `gbstack:quality-reviewer` agent where it would use `gbstack:gb-agent`. Give each reviewer the target from step 1 and one lens:

- **`lens: correctness`.** It reads [`references/review-correctness.md`](references/review-correctness.md) and `unslop.md`, then audits bugs, security, breaking changes, and devex regressions.
- **`lens: quality`.** It reads [`references/review-quality.md`](references/review-quality.md), `../engineering-principles/SKILL.md`, and `unslop.md`, then audits structure and maintainability.

Pass each path as an absolute path.

### 5. Run the UI reviewer when the change touches UI

UI means components, pages, styles, layout, motion, or interactions. Start [`/ui-review`](../ui-review/SKILL.md) on the `ui-review` model, through `delegate_task` or the `gbstack:ui-reviewer` agent. If that model is unavailable, return `needs-decision` instead of switching models.

If `/ui-review` or its companion skills (`design-taste-frontend`, `emil-design-eng`) are not installed, start a read-only reviewer that checks layout, overflow, contrast, responsive viewports, keyboard focus, and interactive states in a live browser. With no runnable app, it marks the verdict `degraded: static-only`.

### 6. Merge the reports

If a reviewer can't start or never reports, return `needs-decision`. Never write its review yourself.

1. Merge duplicate findings. Rank a finding that two reviewers raised above one that only one reviewer raised.
2. Check each finding against the code before you keep it. Drop a finding the code doesn't support, and record why.
3. Return `BLOCK` if any blocking finding holds. Otherwise return `PASS`.

*Done when every reviewer has reported and each finding is kept or dropped with a reason, or you returned `needs-decision`.*

## Report

Return the report to the caller. When the user ran `/gb-review`, the reply is the report.

- The verdict: `PASS`, `BLOCK`, `review-pending`, or `needs-decision`.
- The `head` SHA you reviewed.
- Each reviewer that ran, with its lens and model.
- The kept findings, highest priority first. Each one has a `file:line`, its evidence, and a concrete fix.
- The dropped findings, each with the reason.

Post the report to the PR only when the user asks.
