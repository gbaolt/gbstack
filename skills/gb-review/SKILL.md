---
name: gb-review
description: Independent read-only review of a PR, a branch, or the current diff, by separate correctness and code-quality reviewers, plus a live UI review when the change adds or reshapes UI. Returns one PASS or BLOCK verdict. Use for /gb-review, for gb-agent's Review step, or when asked to review a branch or PR with gbstack.
---

# GB Review

Coordinate independent read-only reviewers and merge their reports into one verdict. Never edit repository files, and never self-approve a change.

**Required first action**: Read [`../engineering-principles/SKILL.md`](../engineering-principles/SKILL.md). Read [`../gb-agent/references/unslop.md`](../gb-agent/references/unslop.md) only if the gbstack writing rules are not already loaded. Apply `unslop.md` to every brief and to the final report.

## Steps

### 1. Resolve the target

| Target | Action |
| --- | --- |
| PR number or URL | Read base branch and head SHA per [`pr.md`](../gb-agent/references/pr.md#pick-the-pr-tool-for-the-host). Review in a clean `git worktree add` checkout if local status is dirty or on another commit. |
| Branch name | Review its head commit against the default branch in a clean checkout. |
| Candidate `tree` from caller | Review that `tree` against the base commit. |
| No target | Review the current branch against its base, plus uncommitted changes. |
| `Review range` from caller | Round 2 re-review: review only the diff between the two trees (or named fix files) and record the earlier findings. |

If the caller passed no `tree`, run `node <this skill>/scripts/candidate.mjs freeze` ([`candidate.md`](references/candidate.md)); without Node.js 22+, review a clean commit and use `git rev-parse HEAD^{tree}`. Record base commit (merge base), `head` SHA, `tree`, review range, and changed files. If reviewers cannot read the checkout, return `needs-decision`.

### 2. Resolve the reviewer models

Follow [gb-agent's role rules](../gb-agent/SKILL.md#1-resolve-roles-when-needed) for each required reviewer (resolve `ui-review` only when step 5 requires it). If your harness cannot spawn subagents, stop and return `review-pending`.

Assign strictly one model per reviewer slot: 1 for `single-pass`, 1 for `lens: correctness` and 1 for `lens: quality` under `dual-lens`, and 1 for `ui-review` when required. Never spawn extra reviewers for the same lens or role when a role lists multiple models.

When `code-review` or `ui-review` lists multiple candidate models:

- Prioritize models from providers other than the code author.
- Under `dual-lens`, prefer two different non-author providers across `correctness` and `quality` when available. If only one candidate model is configured or available, run both lenses on it.
- Only `council` fans out across three providers.

If no configured model for a required role is available, return `needs-decision` instead of switching to an unlisted model.

### 3. Pick the review gate

Select from the actual diff, never from size tier. Keep the strictest gate between the diff and any gate passed by the caller:

| Gate | Applies when |
| --- | --- |
| `single-pass` | 2 or fewer files, 100 or fewer changed lines, and no listed risk: auth or security, stored data or migration, concurrency, retries or state transitions, public API or shared contract, design token, global style, or shared UI component. |
| `dual-lens` | Every other diff. |
| `council` | Requested, or adds a high-risk boundary (auth, data migration, public API break). Run the review part of [`../council/SKILL.md`](../council/SKILL.md) with three providers, skip edits and PR updates, and return `## Council review`. Return `needs-decision` if fewer than three providers exist. |

### 4. Run the code reviewers

Use gb-agent's [spawn rules](../gb-agent/SKILL.md#spawn-gb-agent-subagents-for-code) with `gbstack:quality-reviewer`. Give every reviewer:

- Absolute rubric paths, base commit, `head` SHA, `tree`, review range, changed-file list, and exact `git diff` command.
- Any locked spec, invariants, or PR slice.
- Read-only rule: do not edit files or run builds or tests.
- On Round 2, the earlier findings and fix ledger, scoped to the review range and direct consumers of changed code.

Start code reviewers and the step 5 UI reviewer together (delay only `review:ui` if it shares a resource with a running check):

| Mode | Reviewers to spawn |
| --- | --- |
| `single-pass` | Strictly 1 reviewer on `code-review` with both [`references/review-correctness.md`](references/review-correctness.md) and [`references/review-quality.md`](references/review-quality.md) plus `../engineering-principles/SKILL.md`. |
| `dual-lens` | Strictly 2 parallel reviewers on `code-review`: 1 on `lens: correctness` (`review-correctness.md`) and 1 on `lens: quality` (`review-quality.md` + `engineering-principles/SKILL.md`). Never spawn two on the same lens. |
| Round 2 with `Re-review lens` | Strictly 1 reviewer on the named blocking lens (`correctness` or `quality`). |
| Round 2 with `Review range` only | Apply step 3 gate rules to the fix range: 1 `single-pass` combined reviewer for a small, risk-free fix range, or `dual-lens` otherwise. |

### 5. Run the UI reviewer when the change crosses the UI bar

Run `review:ui` only when the diff adds a route, page, screen, component file, page section, or interaction pattern (drag and drop, gesture, animation), changes design tokens, theme values, global styles, or a shared UI component, or carries `UI review: required`. Skip it for copy edits, one-component style tweaks, or logic-only UI edits, and record the reason.

To run it:

1. Pass rendered UI surfaces, `tree`, review range, changed files, routes, reproduction steps, Verify screenshots, and shared resources.
2. Start [`/ui-review`](../ui-review/SKILL.md) on `ui-review` (`gbstack:ui-reviewer` only when `ui-review` matches your model or `inherit-parent`; otherwise `delegate_task`). Return `needs-decision` if unavailable.
3. If `/ui-review` or its companion skills are missing, run a read-only browser reviewer checking layout, overflow, contrast, viewports, keyboard focus, and states (`degraded: static-only` if no app can run).
4. On Round 2, rerun `review:ui` scoped to the review range if it blocked Round 1, or if the fix changes a reviewed surface or crosses the UI bar.

### 6. Merge the reports

If a reviewer fails to start or never reports, return `needs-decision`. Never write its review yourself.

1. Run `candidate.mjs freeze` again (or re-verify clean `HEAD^{tree}`). If `tree` changed since step 1, return `needs-decision` and name the changed files.
2. Deduplicate findings and rank findings raised by two reviewers higher.
3. Verify each finding against the code; drop unsupported findings with a reason.
4. Return `BLOCK` if any blocking finding holds; otherwise return `PASS`.

## Report

Return: verdict (`PASS`, `BLOCK`, `review-pending`, or `needs-decision`), `head` SHA and `tree`, each reviewer (lens, model, verdict), UI review decision and reason, kept findings (priority order, `file:line`, evidence, concrete fix), and dropped findings with reasons. Post to the PR only when asked.
