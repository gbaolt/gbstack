---
name: gb-review
description: Independent read-only review of a PR, a branch, or the current diff, by separate correctness and code-quality reviewers, plus a live UI review when the change adds or reshapes UI. Returns one PASS or BLOCK verdict. Use for /gb-review, for gb-agent's Review step, or when asked to review a branch or PR with gbstack.
---

# GB Review

Run independent reviewers on a change and merge their reports into one verdict. You coordinate the review. You never edit files, and you never approve a change you didn't have reviewed.

**Required first action**: Read [`../engineering-principles/SKILL.md`](../engineering-principles/SKILL.md). Read [`../gb-agent/references/unslop.md`](../gb-agent/references/unslop.md) only if the gbstack writing rules are not already loaded in your instructions. Apply `unslop.md` to every brief and to the final report.

## Steps

### 1. Resolve the target

- **A PR number or URL.** Read its base branch and head SHA with the tool that [gb-agent's `pr.md`](../gb-agent/references/pr.md#pick-the-pr-tool-for-the-host) picks for your host. Review exactly that commit. If the current checkout is not on the PR head, or if `git status --porcelain --untracked-files=all` lists any change, fetch the head and run `git worktree add` on it. The user's checkout then stays untouched, and local edits stay out of the review.
- **A branch name.** Review its head commit against the default branch. Use a clean checkout, as for a PR.
- **A candidate `tree` from the caller.** Review that tree against the base commit. gb-agent passes one while its checks run.
- **No target.** Review the current branch against its base, plus any uncommitted changes.
- **A `Review range` from the caller.** Review only the difference between the two trees or commits, as a Round 2 re-review. If the caller names fix files instead of a range, review only those files. Record the earlier findings the caller passes with either one.

If the caller did not pass a `tree`, run `node <this skill>/scripts/candidate.mjs freeze` in the checkout under review. The tree includes staged, unstaged, and untracked files. [The candidate reference](references/candidate.md) defines it. If Node.js 22 or later is not available, review a commit in a clean checkout and use `git rev-parse HEAD^{tree}` as the `tree`.

Record the base commit, the `head` SHA, the `tree`, the review range, and the list of files changed in that range. The base commit is the merge base of the base branch and `HEAD`. Reviewers need the full checkout, not only the diff, so they can trace callers. If a reviewer cannot read the checkout, return `needs-decision` and say so, so the caller can commit first.

*Done when the base commit, the `head` SHA, the `tree`, the review range, and the changed files are recorded.*

### 2. Resolve the reviewer models

Follow [gb-agent's role rules](../gb-agent/SKILL.md#1-resolve-roles-when-needed) for each required reviewer. Resolve `ui-review` only when step 5 requires it.

Assign strictly one model to each reviewer slot: one for `single-pass`, one for `lens: correctness` and one for `lens: quality` under `dual-lens`, and one for `ui-review` when required. Never spawn extra reviewers for the same lens or role just because a role lists multiple models.

When `code-review` or `ui-review` lists multiple candidate models, pick one available model per required reviewer slot:

- Prioritize models from providers other than the author of the code under review.
- Under `dual-lens`, prefer two different non-author providers across `correctness` and `quality` when available. If only one candidate model is configured or available, run both lenses on that model.
- Only `council` fans out across three providers.

If no configured model for a required role is available, return `needs-decision` instead of switching to an unlisted model.

If your harness can't spawn subagents, as with a Claude Code subagent, stop here and return `review-pending`. No independent reviewer can run from here.

### 3. Pick the review gate

Select the gate from the actual diff, not from the size tier of the task. If the caller passes a gate, treat it as a minimum and use the stricter one. From least to most strict, the gates are:

- **`single-pass`**: diffs with 2 or fewer files, 100 or fewer changed lines, and none of these risks: auth or another security check, stored data or a migration, concurrency, retries or state transitions, a public API or shared contract, a design token, a global style, or a shared UI component.
- **`dual-lens`**: every other diff.
- **`council`**: replaces `dual-lens` when requested or when the change adds a high-risk boundary (auth, data migration, public API break). Run the review part of [`../council/SKILL.md`](../council/SKILL.md) with three providers, skip its edits and PR update, and return `## Council review`. Return `needs-decision` if fewer than three providers exist.

### 4. Run the code reviewers

Pick the transport per gb-agent's [spawn section](../gb-agent/SKILL.md#spawn-gb-agent-subagents-for-code), using `gbstack:quality-reviewer` instead of `gbstack:gb-agent`. Give every reviewer:

- The absolute rubric paths.
- The base commit, the `head` SHA, the `tree`, the review range, and the changed-file list from step 1, so reviewers do not work them out again. Give the exact diff command, such as `git diff <base commit> <tree>`.
- Any locked spec, invariants, or PR slice from the caller, so reviewers check spec compliance and respect non-goals.
- This instruction: do not edit or create files in the checkout, and do not run builds or tests, because other checks can be running there.
- On a Round 2 re-review, the earlier findings and this instruction: review only the review range and the direct consumers of the code it changes.

Start the code reviewers and the UI reviewer from step 5 at the same time. If the caller says that the UI reviewer shares a resource with a running check, start the UI reviewer after that check ends, and do not hold back the code reviewers. Run the reviewers that the gate calls for:

- **`single-pass`**: strictly one reviewer on `code-review` with no lens specified, reading both [`references/review-correctness.md`](references/review-correctness.md) and [`references/review-quality.md`](references/review-quality.md) plus `../engineering-principles/SKILL.md`.
- **`dual-lens`**: strictly two parallel reviewers on `code-review`, one per lens (never spawn two reviewers on the same lens):
  - **`lens: correctness`**: [`references/review-correctness.md`](references/review-correctness.md) (bugs, security, breaking changes, devex regressions).
  - **`lens: quality`**: [`references/review-quality.md`](references/review-quality.md) and `../engineering-principles/SKILL.md` (structure and maintainability).
- **Round 2 re-review**: when the caller passes `Re-review lens: correctness` or `quality` for a fix inside the original finding files, run only that one blocking lens. When the caller passes a `Review range` without a `Re-review lens`, apply the step 3 gate rules to the fix range: run one `single-pass` combined reviewer for a small, risk-free fix range, or `dual-lens` otherwise.

### 5. Run the UI reviewer when the change crosses the UI bar

A live UI review costs far more than a code review. The UI reviewer loads about 160 KB of design rules before it reads any code, then drives a browser and reads screenshots. Run it only when the diff crosses the UI bar. The bar measures how many screens a change can affect, not how many lines it has.

Run the UI reviewer when the diff does any of these:

- Adds a route, page, or screen.
- Adds a component file or a page section.
- Adds an interaction pattern, such as drag and drop, a gesture, or an animation.
- Changes design tokens, theme values, global styles, or a shared UI-library component. A one-line change there reaches every screen that uses it.
- Comes with `UI review: required` from the caller or the user.

Skip the UI reviewer for any other UI change. Examples are copy edits, class or style tweaks inside one existing component, and logic-only edits in UI files. The code reviewers still review these changes. gb-agent's Verify step records a screenshot of each changed state ([`verify.md`](../gb-agent/references/verify.md)). The caller can add a UI review below the bar but cannot skip one above it. Record the decision and its reason for the report.

To run the UI reviewer:

1. Name the UI surfaces that the changed files render. Pass them, the `tree`, the review range, and the changed-file list as the review scope. Also pass the routes, the steps that reproduce each affected state, the screenshots from Verify, and the resources that other checks use.
2. Start [`/ui-review`](../ui-review/SKILL.md) on the `ui-review` model. Pick the transport per gb-agent's [spawn section](../gb-agent/SKILL.md#spawn-gb-agent-subagents-for-code). The `gbstack:ui-reviewer` agent pins no model, so it runs on your model. Use it only when the `ui-review` role resolves to your model or to `inherit-parent`. Otherwise use `delegate_task` with the `ui-review` provider and model.
3. If the `ui-review` model is unavailable, return `needs-decision` instead of switching models.

If `/ui-review` or its companion skills (`design-taste-frontend`, `emil-design-eng`) are not installed, start a read-only reviewer that checks layout, overflow, contrast, responsive viewports, keyboard focus, and interactive states in a live browser. With no runnable app, it marks the verdict `degraded: static-only`.

On a Round 2 re-review, run the UI reviewer again if it returned a blocking finding in round 1, or if the fix changes a surface that it reviewed or crosses the UI bar. Scope it to the review range. This rule applies even when the fix is below the UI bar.

### 6. Merge the reports

If a reviewer can't start or never reports, return `needs-decision`. Never write its review yourself.

1. Run `candidate.mjs freeze` again. Without Node.js, confirm that the checkout is still clean and read `git rev-parse HEAD^{tree}` again. If the `tree` changed since step 1, the reports are stale. Return `needs-decision` and name the changed files. Do not return `PASS`.
2. Merge duplicate findings. Rank a finding that two reviewers raised above one that only one reviewer raised.
3. Check each finding against the code before you keep it. Drop a finding the code doesn't support, and record why.
4. Return `BLOCK` if any blocking finding holds. Otherwise return `PASS`.

*Done when every reviewer has reported and each finding is kept or dropped with a reason, or you returned `needs-decision`.*

## Report

Return the report to the caller. When the user ran `/gb-review`, the reply is the report.

- The verdict: `PASS`, `BLOCK`, `review-pending`, or `needs-decision`.
- The `head` SHA and the `tree` you reviewed.
- Each reviewer that ran, with its lens, its model, and its own verdict after step 6.
- The UI review decision: run, or skipped with the reason from step 5.
- The kept findings, highest priority first. Each one has a `file:line`, its evidence, and a concrete fix.
- The dropped findings, each with the reason.

Post the report to the PR only when the user asks.
