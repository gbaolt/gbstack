# Step 5: Review

Run this step at the same time as the checks in [`verify.md`](verify.md), on the same frozen candidate.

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
2. Combine the findings and the check failures. Merge duplicates, and plan all the fixes before the first edit.
3. Fix every blocking finding (apply 1 to 2 file fixes directly in the lead; spawn a fresh subagent only for broad reworks).
4. Check the diff and repeat [candidate preparation](verify.md#2-freeze-the-candidate), including the local commit when applicable. Then [match formal coverage](verify.md#3-match-formal-coverage) again. Update `required`. Every earlier result is now stale, except for a check whose `inputs` still match and a review that you carry forward as item 6 describes.
5. Run the stale checks again. Also run a formal check again if the fix changes code that its covered files call. Always run `verify:integrated` again.
6. Run `gb-review` again at the same time. On Round 2, pass `Review range: <round 1 tree> <new tree>` and the round 1 findings, so reviewers check only the fix. Then choose the reviewers:
   - If the fix stays inside the files of the original findings, also pass `Re-review lens: <blocking lens>`. Carry the other lens forward with [`carry`](../../gb-review/references/candidate.md#carry-a-review-forward).
   - If the fix changes any other file, run every lens of the gate.
   - If the fix adds a risk, a contract change, or a caller that round 1 did not cover, select the gate again and review the full diff.
7. **Cap: 2 fix rounds.** Stop and report `blocked` with exact findings if blockers remain.
8. When all results are in, run the [delivery gate](verify.md#6-run-the-delivery-gate). When it reports `ready`, continue with [`pr.md`](pr.md) only for a requested commit, push, or PR that you own. Then send the final report per `SKILL.md` step 4.

A PR that is already open follows the same loop. Do not push a fix until the gate passes for it. The `head` SHA in your report must be the commit whose tree passed `candidate.mjs gate --committed`, because [`merge.md`](merge.md) compares the PR with that SHA.
