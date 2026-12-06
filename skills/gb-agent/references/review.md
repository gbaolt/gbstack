# Step 8: Review

## 1. Run gb-review

Read [`../../gb-review/SKILL.md`](../../gb-review/SKILL.md) and run it on your branch. Pass the `Review gate` from your prompt, if it has one.

When gb-review returns `review-pending` or `needs-decision`, report that status with the branch, `head` SHA, and Verify output. For `needs-decision`, escalate as `SKILL.md` describes.

When the gate was `council`, put gb-review's `## Council review` score table in your report. If you own PR and a PR is open, also write the table into the PR description.

## 2. Fix loop and gate

- Fix every blocking finding and re-run Verify ([`verify.md`](verify.md)). Then re-run Commit and Push, each only if `SKILL.md` step 2 says to run it, and run gb-review again.
- **Cap: 2 fix rounds.** If blocking findings remain after 2 rounds, stop and report `blocked` with the exact findings.
- Once gb-review returns `PASS`, send the report as `SKILL.md` step 4 describes.

*Done when gb-review returns `PASS` on the reviewed `head` SHA, or on the working-tree diff when you don't own Commit, and the report reaches its target.*
