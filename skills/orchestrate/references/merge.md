# Auto-Merge Safety Gate

Read and execute this gate only when the user explicitly opted into auto-merge AND the lead thread reported `done` with `high` confidence and clean reviews.

## Steps

1. **Verify target base branch**:
   - Inspect the PR metadata (`gh pr view <pr> --json baseRefName,headRefOid,state,mergeable,statusCheckRollup`).
   - Confirm `baseRefName` is the repository's default branch. Never auto-merge a stacked PR whose base is another feature branch; leave it open or wait until its parent merges and the PR is retargeted.
2. **Verify reviewed head SHA**:
   - Confirm `headRefOid` on GitHub matches the verified/reviewed `head` SHA reported in the lead thread's callback. If the head moved after review, stop and escalate or steer for a fresh verification and review.
3. **Verify green checks and clean review state**:
   - Confirm all required CI checks are passing (pending checks are not green; wait or stack Wave 2+ instead of forcing).
   - Confirm no unresolved blocking review comments or failed review gates exist.
4. **Merge with head guard and read back**:
   - Run: `gh pr merge <pr> --squash --match-head-commit <verified-head> --delete-branch` (or the repository's required merge strategy if squash is disallowed). Never use `--admin`.
   - Immediately read back `gh pr view <pr> --json state,mergedAt,baseRefName` to confirm `state` is `MERGED` and `baseRefName` is the default branch (a merge queue can accept a merge command without landing yet).
   - Fetch updated `origin/<default>` (`git fetch origin`) before launching unblocked Wave 2+ threads from `origin/<default>`.

If any check fails, is pending, or contradicts the verified state, leave the PR open, keep the ledger accurate, and either launch Wave 2+ stacked on the upstream branch or escalate to the user.

*Done when the PR reads back `MERGED` on the default branch and `origin/<default>` is fetched, or the PR is safely left open with the reason recorded in the ledger.*
