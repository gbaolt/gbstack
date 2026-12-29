# Auto-merge safety gate

Run this gate only when the user explicitly opted into auto-merge and the lead thread reported `done` with `high` confidence and clean reviews.

Pick the PR tool for the host as [`pr.md`](pr.md#pick-the-pr-tool-for-the-host) describes. Never merge a PR you could not read.

## Steps

1. **Read the PR.** Record its base branch, head SHA, state, mergeability, check status, and unresolved review threads. Fetch the base and the head, then count its commits with `git rev-list --count origin/<base>..<head-sha>`.
2. **Check the base branch.** It must be the repository's default branch. Never auto-merge a stacked PR whose base is another feature branch. Leave it open until its parent merges and the PR is retargeted.
3. **Check the head SHA.** It must match the verified and reviewed `head` SHA from the lead thread's report. If the head moved after review, stop, and escalate or steer the lead to verify and review again.
4. **Check checks and reviews.** Every required check must pass, and a pending check is not a pass. Wait, or stack later waves instead of forcing the merge. No blocking review thread or failed review gate may remain open. Never auto-merge a PR whose Round 2 re-review was waived (`ready: false`); leave it for a human to merge.
5. **Pick the merge method.** Use a merge commit. Use a squash merge only when the PR has exactly one commit. If the repository doesn't allow the method you picked, stop and escalate instead of switching methods.
6. **Merge with a head guard.** Pass the verified head SHA, so the host refuses the merge if the head moved. Delete the source branch after the merge. Never bypass branch protection, as `gh pr merge --admin` does.
   - With T3 Code, call `pull_request_merge` with `expectedHeadSha: <verified-head>` and `method: "merge"`, or `"squash"` for a one-commit PR. Don't pass `auto` or `stack`, since `auto` also merges later pushes. Then delete the branch with `git push origin --delete <head-branch>`, unless the PR comes from a fork.
   - With `gh`, run `gh pr merge <pr> --merge --match-head-commit <verified-head> --delete-branch`. Use `--squash` in place of `--merge` for a one-commit PR.
   - With `glab`, run `glab mr merge <mr> --sha <verified-head> --remove-source-branch`. Add `--squash` for a one-commit MR. Without `--rebase` or `--squash`, GitLab uses the project's merge method. If that method is fast-forward, stop and escalate.
   - With a tool that has no head guard, read the head SHA again right before you merge, and stop if it moved.
7. **Read the PR back.** Confirm that its state is merged and its base is the default branch. A merge queue can accept a merge command before the PR lands, so a successful command alone doesn't prove the merge.
8. **Fetch the default branch.** Run `git fetch origin` before you launch unblocked later waves from `origin/<default>`.

If any check fails, is pending, or contradicts the verified state, leave the PR open and keep the ledger accurate. Then either launch later waves stacked on the upstream branch, or escalate to the user.

*Done when the PR reads back as merged on the default branch and `origin/<default>` is fetched, or the PR is left open with the reason recorded in the ledger.*
