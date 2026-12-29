# Step 5: Review

Run Round 1 at the same time as the checks in [`verify.md`](verify.md), on the same frozen candidate. Run one review cycle per deliverable PR or branch, not once per intermediate commit. Use tests between internal commits on the same branch.

## 1. Run Round 1 via gb-review

1. Confirm that [the diff check](verify.md#1-check-the-diff) passed and the candidate is frozen.
2. Pick the strictest gate among the actual diff ([`gb-review`](../../gb-review/SKILL.md#3-pick-the-review-gate)), `reviewGate` in the routing record, and `Review gate` in your prompt. Size tier never lowers it.
3. Add the required review entries to the check manifest before computing lanes. Always include `review:ui`: add it to `required` if the diff crosses the UI bar, or record `not-applicable` with a reason.
4. Follow [`../../gb-review/SKILL.md`](../../gb-review/SKILL.md) and pass the gate, base commit, candidate `tree` (plus exact `head` SHA when committed), locked spec or invariants, and UI routes, reproduction steps, screenshots, and shared resources.
5. If `gb-review` returns `review-pending` or `needs-decision`, stop and report it with `branch`, `head` SHA, `tree`, and Verify results.
6. For `council`, include `## Council review` in your report and PR description.

## 2. Fix loop and gate

1. **Wait.** Let every running check and review finish before editing any file.
2. **Write a fix ledger** outside the repository. Add one row for every blocking finding, non-blocking finding, and check failure: root cause, disposition (`fix now`, `reject` with evidence, or `defer` with reason), planned files, affected consumers, and proof. Never defer a blocking finding.
3. **Fix once.** Apply all `fix now` rows in one batch (1 to 2 file fixes on the lead; fresh subagent for broad reworks). Search for the same defect elsewhere in the diff. For any edited shared file, fake, or fixture, run every consumer's tests.
4. **Prove each row.** Rerun each failed check, or reproduce each finding and confirm it is gone. For a UI finding, repeat the reviewer's measurement in the same state.
5. **Freeze again.** Repeat [diff check and freeze](verify.md#2-freeze-the-candidate), including the local commit when applicable. Re-check [formal coverage](verify.md#3-match-formal-coverage) and update `required`.
6. **Verify to green before Round 2.** Run every stale check, full `verify:integrated`, and any affected formal check. Serialize heavy suites with `host:heavy` (server tests before browser E2E). If any check fails, add a row to the ledger and return to step 3 without spending a review round.
7. **Choose the Round 2 action** on the green tree:

| Condition | Action |
| --- | --- |
| User explicitly waived re-review ("one review pass", "no re-review") | Never suggest or infer a waiver. Stop and ask once if the fix raises the gate or adds an uncovered risk or contract. Otherwise keep Round 1 outcomes unchanged, add `reReviewWaiver` to the manifest ([`candidate.md`](../../gb-review/references/candidate.md#waive-round-2-re-review)), skip Round 2, and keep auto-merge off. |
| Fix stays inside original blocking-finding files | Pass `Review range: <last reviewed tree> <new tree>`, `Re-review lens: <blocking lens>`, the fix ledger, and earlier findings. Carry passing lenses forward with [`carry`](../../gb-review/references/candidate.md#carry-a-review-forward). |
| Fix touches other files with no new risk, contract, or uncovered caller | Pass `Review range: <last reviewed tree> <new tree>`, the fix ledger, and earlier findings. `gb-review` sizes code re-review from the fix range (`single-pass` or `dual-lens`) and runs `review:ui` if UI blocked or a reviewed surface changed. |
| Fix adds a new risk, contract change, or uncovered caller | Re-select the gate and review the full diff. |

8. **Cap: 2 review rounds.** Do not edit the tree for deferred notes after Round 2 passes; report them as follow-ups. If blockers remain after Round 2, stop and report `blocked` with exact findings.
9. **Run the [delivery gate](verify.md#6-run-the-delivery-gate).** When `deliverable` is `true`, continue to [`pr.md`](pr.md) only for a requested commit, push, or PR that you own, then report per `SKILL.md` step 4.

An open PR follows the same loop. Never push a fix before its gate passes, and report the exact `head` SHA that passed `candidate.mjs gate --committed`.
