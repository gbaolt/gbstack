# Step 5: Review

Run this step at the same time as the checks in [`verify.md`](verify.md), on the same frozen candidate. Run one review cycle per deliverable PR or branch, not once per intermediate task commit. Use tests between internal commits on the same branch.

## 1. Select the gate and run gb-review

1. Confirm that the diff check in [`verify.md`](verify.md#1-check-the-diff) passed and that the candidate is frozen.
2. Select the review gate from the actual diff with the rules in [`gb-review`](../../gb-review/SKILL.md#3-pick-the-review-gate). Compare it with `reviewGate` in the routing record and with the `Review gate` in your prompt. Use the strictest of the three. The size tier never lowers it.
3. Add the reviews to the check manifest before you compute the lanes. The gate names them, and `review:ui` is always present. If the change crosses the UI bar, add `review:ui` to `required`. Otherwise, record `review:ui` as `not-applicable` with the reason.
4. Read [`../../gb-review/SKILL.md`](../../gb-review/SKILL.md) and pass:
   - The review gate, the base commit, and the candidate `tree`. For a committed candidate, include its exact head SHA. Reviewers can use a clean worktree at that commit.
   - The locked spec or PR plan slice, if one exists, and the invariants from the routing record.
   - For a UI review, the routes, the steps that reproduce each affected state, the screenshots, and the resources that other checks use.
5. If `gb-review` returns `review-pending` or `needs-decision`, report that status with `branch`, `head` SHA, `tree`, and the Verify results (escalate on `needs-decision`).
6. For `council`, include the `## Council review` score table in your report and PR description.

## 2. Fix loop and gate

1. Wait for every running check and review to end. An edit while one still runs makes its result stale.
2. Write a fix ledger outside the repository before you edit. Add one row for every blocking finding, every non-blocking finding, and every check failure. Record the root cause, the disposition (`fix now`, `reject` with evidence, or `defer` with a reason), the planned files, the affected consumers, and the proof. Never defer a blocking finding.
3. Fix all `fix now` rows in one batch (apply 1 to 2 file fixes directly on the lead; spawn a fresh subagent only for broad reworks). Search for the same defect elsewhere in the diff. For each edited shared file, including fixtures and fakes, list its consumers and run their tests.
4. Prove each fixed row. Rerun the failed check, or reproduce the finding and confirm that the defect is gone. For a UI finding, repeat the reviewer's measurement in the same state.
5. Check the diff and repeat [candidate preparation](verify.md#2-freeze-the-candidate), including the local commit when applicable. Then [match formal coverage](verify.md#3-match-formal-coverage) again and update `required`. Every earlier result is now stale, except for a check whose `inputs` still match and a review that you carry forward as item 7 describes.
6. Run every stale check, including full `verify:integrated` and any affected formal check, before you start a Round 2 reviewer. Give heavy suites the shared `host:heavy` resource so server tests fail fast before browser E2E runs. If any check fails, add a row to the ledger and return to item 3 without spending a review round.
7. Once every required check passes on the frozen tree, run `gb-review` on that green tree unless the user explicitly waived re-review for this run (for example, "one review pass" or "no re-review"). Never suggest or infer a waiver.
   - **When the user explicitly waived re-review**: stop and ask once if the fix raises the review gate or adds a risk or contract that Round 1 did not cover. Otherwise keep Round 1 outcomes unchanged, record `reReviewWaiver` (`reviewedTree`, the user's exact `request`, and `fixLedgerPath`) in the manifest, and skip Round 2. Keep auto-merge off.
   - **Otherwise (default)**: pass `Review range: <last reviewed tree> <new tree>`, the fix ledger, and the earlier findings:
     - If the fix stays inside the files of the original blocking findings, pass `Re-review lens: <blocking lens>` and carry passing lenses forward with [`carry`](../../gb-review/references/candidate.md#carry-a-review-forward).
     - If the fix changes other files but adds no new risk, contract change, or uncovered caller, size the code re-review from the fix range using [the gate rules](../../gb-review/SKILL.md#3-pick-the-review-gate). A small, risk-free fix range uses one `single-pass` combined reviewer. Any other fix range uses `dual-lens`. Run `review:ui` whenever UI blocked or a reviewed surface changed.
     - If the fix adds a new risk, a contract change, or a caller that Round 1 did not cover, select the gate again and review the full diff.
8. **Cap: 2 review rounds.** Do not edit the tree for deferred non-blocking notes after Round 2 passes. Report them as follow-ups. Stop and report `blocked` with exact findings if blockers remain after Round 2.
9. When all results are in, run the [delivery gate](verify.md#6-run-the-delivery-gate). When `deliverable` is `true` (`ready`, or `reReviewWaiver` covers every remaining review entry), continue with [`pr.md`](pr.md) only for a requested commit, push, or PR that you own. Then send the final report per `SKILL.md` step 4.

A PR that is already open follows the same loop. Do not push a fix until the gate passes for it. The `head` SHA in your report must be the commit whose tree passed `candidate.mjs gate --committed`, because [`merge.md`](merge.md) compares the PR with that SHA.
