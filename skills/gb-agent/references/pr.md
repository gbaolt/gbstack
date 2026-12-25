# Step 6: Commit, Push, and PR

Skip Push and PR when your prompt marks the task local-only.

Start this step only when the [delivery gate](verify.md#6-run-the-delivery-gate) reports `ready`. Three cases need a commit before the gate:

- The [sequential workflow](verify.md#use-the-sequential-workflow).
- An update to [stale formal coverage](verify.md#3-match-formal-coverage).
- An early [contract publication](teamwork.md#publish-a-contract), when another task consumes your contract. Commit only the types, the fixtures, and the contract checks. Push that commit only if a consumer runs on another machine.

In every case, open the PR only after the gate reports `ready` for the complete change. A published contract is not a delivery. Its files are part of the final candidate, so the checks and the reviews cover them again.

## 1. Commit

1. Confirm you are on a feature branch, never the default branch. Create a feature branch first if needed.
2. Inspect `git status` and `git diff` to ensure no stray files, temporary artifacts, secrets, or unrelated edits are staged.
3. Stage only files inside this PR's write scope.
4. Write concise, declarative commit messages explaining **why** the change exists and what changed (follow the repo's commit convention if one exists).
5. Confirm `git status` is clean after committing.
6. Run the delivery gate again with `--committed`. It confirms that the committed tree matches the candidate that passed. If a commit hook changed a file or the commit left one out, the gate reports a blocker. Return to [the fix loop](review.md#2-fix-loop-and-gate) with the new tree.

## 2. Push

1. Confirm you are on a dedicated feature branch (never push directly to the default branch).
2. Push with upstream tracking: `git push -u origin <branch>`.
3. If the branch already exists remotely and was rebased during a fix round, use `--force-with-lease` only on your own feature branch; never force-push to shared or default branches.
4. Record the pushed `branch` name and `head` commit SHA (`git rev-parse HEAD`) for the PR and the report.

## 3. Open or update the PR

1. Confirm the target base branch:
   - Wave 1 or independent PR: target the repo's default branch.
   - Wave 2+ stacked PR: target the upstream Wave 1 branch and note the stack dependency (`Stacked on <parent PR URL> / <upstream-branch>`) at the top of the PR body.
2. Open or update the PR, ready for review, with the tool that [Pick the PR tool for the host](#pick-the-pr-tool-for-the-host) chooses. Give it a concise, high-signal description:
   - **Why**: one-sentence user goal.
   - **What changed**: concise bullet list of concrete changes.
   - **Verification**: exact commands run and observed results. List each check that was skipped, with its reason. If the user told you to skip a required check, say so. Never report it as a pass.
   - **Review**: the verdict of each reviewer. For `council`, add the `## Council review` table.
3. Link the PR if a PR-linking tool is available, and record the PR URL for the report.
4. Never merge or enable auto-merge. The user decides merges, or the orchestrator does when one launched you.

*Done when all intended changes are committed, pushed, and opened as a ready-for-review PR on the right base branch with its URL and `head` SHA recorded.*

## Pick the PR tool for the host

gbstack works on any Git host. "PR" also means a GitLab merge request. For each PR operation, use the first tool that can do it:

1. T3 Code's `pull_request_create`, `pull_request_read`, `pull_request_update`, and `pull_request_merge`. They work across the hosts T3 Code supports.
2. The host's CLI: `gh` for GitHub, `glab` for GitLab, or the CLI your host documents.
3. The host's REST API.

If no tool can do the operation, escalate. Never guess a PR's state.

| Operation | T3 Code | `gh` | `glab` |
| --- | --- | --- | --- |
| Open a PR | `pull_request_create` | `gh pr create --base <base> --title <title> --body <body>` | `glab mr create --target-branch <base> --title <title> --description <body>` |
| Read base, head SHA, state, and checks | `pull_request_read` with `include: ["checks"]`. Its `headSha` is the value `pull_request_merge` takes as `expectedHeadSha`. | `gh pr view <pr> --json baseRefName,headRefName,headRefOid,state,mergeable,statusCheckRollup,commits` | `glab mr view <mr> --output json` |
| Read comments | `pull_request_read` with `include: ["comments"]` | `gh pr view <pr> --comments` | `glab mr view <mr> --comments` |
| Find unresolved review threads | `pull_request_read` with `include: ["threads"]` | `gh api graphql` on `pullRequest.reviewThreads { isResolved }` | `glab api projects/:id/merge_requests/<mr>/discussions`, filtered to notes where `resolvable` is true and `resolved` is false |
| Fetch the PR head | `git fetch origin <head branch>` | `git fetch origin pull/<pr>/head` | `git fetch origin merge-requests/<mr>/head` |
| Merge | See [`merge.md`](merge.md). | See [`merge.md`](merge.md). | See [`merge.md`](merge.md). |

A fork's head branch isn't on `origin`. For a PR from a fork, fetch the host's PR ref from the `gh` or `glab` column even when you use T3 Code.
