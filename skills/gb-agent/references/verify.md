# Step 4: Verify

Prove the change works per `prove-it-works` before publishing or reporting done. Round 1 runs checks and reviews together on one frozen candidate. [The candidate reference](../../gb-review/references/candidate.md) defines `candidate.mjs` and the manifest schema.

## 1. Check the diff

Read `git status` and the full diff before running checks or reviewers. Fix failures first:

1. **Scope**: keep every modified or untracked file inside `Write scope`, and move temporary files outside the repo. Use a separate worktree if unrelated edits must stay in the checkout.
2. **File size**: flag any modified file over 1,000 lines (`review-quality.md`).
3. **Hygiene**: remove debug logs, unused imports, and banned escape hatches (`as any`, `@ts-ignore`, `.skip`, `.only`).
4. **Shared fakes and fixtures**: for any edited shared fake, fixture, or test helper, list its consumers and run their tests before freezing.
5. **New UI contrast**: measure text contrast in every new or restyled UI state, including mid-animation frames such as shimmers.

If you own only Implement and Verify in a shared checkout, run your focused checks and report them; the parent runs the rest on the integrated result.

## 2. Freeze the candidate

- For an isolated commit, push, or PR request, [commit locally](pr.md#local-commit) on the feature branch, let hooks finish, and inspect any hook edits. Keep the commit local.
- Keep edits uncommitted when you lack commit authority, the user wants uncommitted work, the checkout is shared, or slow hooks duplicate integrated checks. Wait for all writers to finish first.
- Reuse an existing clean commit. Never create an empty commit to start a review.

Run `node <gbstack skills>/gb-review/scripts/candidate.mjs freeze` and record `revision`, `tree`, and `inputDigest` (for a commit, confirm `tree` matches `git rev-parse HEAD^{tree}`). Keep generated files outside the checkout. Do not edit the checkout until every check and review ends.

## 3. Match formal coverage

If `formalCoverage` is `none` and no `.agents/skills/*/coverage.json` exists, record `not-applicable` and continue to step 4. Otherwise:

1. List changed paths with `git diff --name-status --no-renames <base commit> <tree>` and compare them with `sourcePaths` and `syncCommit` in every `.agents/skills/*/coverage.json`.
2. Treat a record as `stale` if a change outside `sourcePaths` (a called helper, new state writer, or lockfile bump) can affect its property.
3. Add each active match as `formal:<area>` in `required`. Set `state` to `covered` for `model`, `bounded-code`, or `code-proof`, or `gap` for `generated-tests`. Never install a solver for an unrelated change.
4. If `requirement` is `required` and no active proof check covers it, report `blocked` and do not start Review.
5. If a check or step 2 reports `stale`, wait for running lanes to finish, reconcile with [maintain-formal-verify](../../maintain-formal-verify/SKILL.md), update `syncCommit` to the commit holding the covered code, and restart at step 1.

## 4. Plan the checks

Write the check manifest outside the repo. Give each check one owner, list exclusive `resources` (`database:test`, `browser`, `port:3000`, `build-output`, `host:heavy`), and list every needed check in `required`:

- **`verify:integrated`**: repo checks on the integrated tree (typecheck, lint, unit and integration tests, build). Always run it. Use quiet flags or external logs; read exit code and summary on pass, or last 30 lines on failure.
- **`verify:<name>`**: standalone or reusable checks (delegate broad checks to `verifiers`).
- **`verify:behavior`**: required for user-facing CLI, API, or UI changes. Run `.agents/skills/verify/SKILL.md` (`doctor`, `drive`, `cleanup`) if present; otherwise exercise the real path end to end. For UI changes, capture screenshots of each changed state and share a resource (such as `ui-screenshots`) with `review:ui` so `verify:behavior` finishes first.
- **`formal:<area>`** and **reviews** ([`review.md`](review.md)).

Give competing heavy suites (such as server tests and browser E2E) the shared `host:heavy` resource, listing faster server suites first. Run performance measurements alone after other checks end.

### Reuse a worker result

Reuse a focused worker check only when its `command`, `inputs` (source, tests, config, lockfile), tool versions, and environment all match the candidate. Rerun if `inputDigest` is null, any input is unknown, or the check reads mutable external state.

## 5. Run the checks and reviews together

1. Run `candidate.mjs lanes <manifest>`.
2. In Round 1, start every lane at once and run checks inside each lane in order. Do not wait for tests before starting Round 1 reviewers. Tell `gb-review` if `review:ui` shares a lane with another check. After a fix, follow [the fix loop](review.md#2-fix-loop-and-gate), which runs checks to green before Round 2 reviewers.
3. Record each outcome (`pass`, `fail`, `stale`, `inconclusive`, or `not-applicable` with a reason). Timeouts, crashes, and missing tools are `inconclusive`, never `pass`.
4. If a check fails, let other lanes finish and fix everything together in [the fix loop](review.md#2-fix-loop-and-gate).

## 6. Run the delivery gate

Run `candidate.mjs gate --committed <manifest>` for a local commit, or `candidate.mjs gate <manifest>` for uncommitted edits.

- Only `pass` satisfies a required check. If the user told you to skip a check, follow the user, keep its real outcome, and name the skipped check in the report and PR.
- When the user explicitly waives Round 2 re-review, add `reReviewWaiver` ([`candidate.md`](../../gb-review/references/candidate.md#waive-round-2-re-review)) so the gate evaluates `deliverable` while keeping `ready: false`.
- If you do not own Review and only reviews are missing, return `review-pending` with the manifest path.

*Done when the gate reports `deliverable: true` (`ready: true`, or a valid `reReviewWaiver`), or the report names each user-skipped check.*

## Exceptions

### Use the sequential workflow

When the user requests sequential runs or a reviewer cannot read the frozen candidate: run checks and fix failures, commit locally if needed (re-checking if hooks edit files), pass the exact commit to reviewers (never push local-only work without permission; return `review-pending` if inaccessible), run reviews and [the fix loop](review.md#2-fix-loop-and-gate), then run the delivery gate.

### Work without Node.js

Without Node.js 22+, follow the sequential workflow on a clean local commit (report `blocked` if you cannot commit): confirm `git status --porcelain --untracked-files=all` is empty, record `HEAD` and `git rev-parse HEAD^{tree}`, run checks and reviews in sequence without reusing worker results, and manually verify that every required check in [`candidate.md`](../../gb-review/references/candidate.md#check-manifest) passed with an evidence file for that exact tree.
