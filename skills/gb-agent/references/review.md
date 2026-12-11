# Step 6: Review

## 1. Run pre-review gate and gb-review

1. Confirm the pre-review diff gate in [`verify.md`](verify.md) passed on the current `HEAD` SHA (or working tree when not owning Commit).
2. Read [`../../gb-review/SKILL.md`](../../gb-review/SKILL.md) and pass:
   - Your prompt's `Review gate`, or `single-pass` for Tier 1 diffs, `dual-lens` for Tier 2 and Tier 3, or `council` for high-risk boundaries.
   - Your locked local spec or PR plan slice (if one exists) for spec-aware auditing.
3. If `gb-review` returns `review-pending` or `needs-decision`, report that status with `branch`, `head` SHA, and Verify output (escalate on `needs-decision`).
4. For `council`, include the `## Council review` score table in your report and PR description.

## 2. Fix loop and gate

- Fix every blocking finding (apply 1 to 2 file fixes directly in the lead; spawn a fresh subagent only for broad reworks).
- Re-run Verify ([`verify.md`](verify.md)), then Commit and Push (`pr.md`) if owned.
- Re-run `gb-review`. On Round 2, pass `Review range: <SHA reviewed in round 1>..HEAD` and the round 1 findings, so reviewers check only the fix commits. Also pass `Re-review lens: <blocking lens>` unless the fix touched files outside the original finding scope. If you do not own Commit, name the fix files instead of a range.
- **Cap: 2 fix rounds.** Stop and report `blocked` with exact findings if blockers remain.
- On `PASS`, send the final report per `SKILL.md` step 4.
