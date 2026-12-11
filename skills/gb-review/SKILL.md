---
name: gb-review
description: Independent read-only review of a PR, a branch, or the current diff, by separate correctness and code-quality reviewers, plus a live UI review when the change touches UI. Returns one PASS or BLOCK verdict. Use for /gb-review, for gb-agent's Review step, or when asked to review a branch or PR with gbstack.
---

# GB Review

Run independent reviewers on a change and merge their reports into one verdict. You coordinate the review. You never edit files, and you never approve a change you didn't have reviewed.

**Required first action**: Read [`../engineering-principles/SKILL.md`](../engineering-principles/SKILL.md). Read [`../gb-agent/references/unslop.md`](../gb-agent/references/unslop.md) only if the gbstack writing rules are not already loaded in your instructions. Apply `unslop.md` to every brief and to the final report.

## Steps

### 1. Resolve the target

- **A PR number or URL.** Read its base branch and head SHA with the tool that [gb-agent's `pr.md`](../gb-agent/references/pr.md#pick-the-pr-tool-for-the-host) picks for your host. If the current checkout is not on the PR head, fetch the head and run `git worktree add` on it, so the user's checkout stays untouched.
- **A branch name.** Review it against the default branch.
- **No target.** Review the current branch against its base, plus any uncommitted changes.
- **A `Review range` from the caller.** Review only the commits in `<last reviewed SHA>..HEAD`, as a Round 2 re-review. If the caller names fix files instead of a range, review only those files. Record the earlier findings the caller passes with either one.

Record the base branch, the `head` SHA, the review range, and the list of files changed in that range. Reviewers need the full checkout, not only the diff, so they can trace callers.

*Done when the base, the `head` SHA, the review range, and the changed files are recorded.*

### 2. Resolve the reviewer models

Resolve the `code-review` and `ui-review` roles as step 1 of [gb-agent's pipeline](../gb-agent/SKILL.md#1-load-config-and-boundaries) does. If a model you need is unavailable, return `needs-decision` instead of switching models.

If your harness can't spawn subagents, as with a Claude Code subagent, stop here and return `review-pending`. No independent reviewer can run from here.

### 3. Pick the review gate

- **`single-pass`**: Tier 1 diffs (2 or fewer files, 100 or fewer changed lines, and no auth, security, migration, public API, or UI changes).
- **`dual-lens`**: default for Tier 2 and Tier 3 diffs.
- **`council`**: replaces `dual-lens` when requested or when the change adds a high-risk boundary (auth, data migration, public API break). Run the review part of [`../council/SKILL.md`](../council/SKILL.md) with three providers, skip its edits and PR update, and return `## Council review`. Return `needs-decision` if fewer than three providers exist.

### 4. Run the code reviewers

Pick the transport per gb-agent's [spawn section](../gb-agent/SKILL.md#spawn-gb-agent-subagents-for-code), using `gbstack:quality-reviewer` instead of `gbstack:gb-agent`. Give every reviewer:

- The absolute rubric paths.
- The base branch, the `head` SHA, the review range, and the changed-file list from step 1, so reviewers do not work them out again.
- Any locked spec or PR slice from the caller, so reviewers check spec compliance and respect non-goals.
- On a Round 2 re-review, the earlier findings and this instruction: review only the review range and the direct consumers of the code it changes.

Run the reviewers that the gate calls for:

- **`single-pass`**: one reviewer on `code-review` with no lens specified, reading both [`references/review-correctness.md`](references/review-correctness.md) and [`references/review-quality.md`](references/review-quality.md) plus `../engineering-principles/SKILL.md`.
- **`dual-lens`**: two parallel reviewers on `code-review`:
  - **`lens: correctness`**: [`references/review-correctness.md`](references/review-correctness.md) (bugs, security, breaking changes, devex regressions).
  - **`lens: quality`**: [`references/review-quality.md`](references/review-quality.md) and `../engineering-principles/SKILL.md` (structure and maintainability).
- **Round 2 targeted re-review**: when the caller passes `Re-review lens: correctness` or `quality` after a focused fix inside the original finding files, run only that blocking lens.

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
