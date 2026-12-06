# Step 7: PR

Open a ready-for-review pull request.

1. Confirm the target base branch:
   - Wave 1 / independent PR: target the repo's default branch.
   - Wave 2+ stacked PR: target the upstream Wave 1 branch and note the stack dependency (`Stacked on <parent PR URL> / <upstream-branch>`) at the top of the PR body.
2. Open or update the PR with the tool that [Pick the PR tool for the host](#pick-the-pr-tool-for-the-host) chooses. Give it a concise, high-signal description:
   - **Why**: one-sentence user goal.
   - **What changed**: concise bullet list of concrete changes.
   - **Verification**: exact commands run and observed results.
3. Link the PR if a PR-linking tool is available, and record the PR URL for the report.
4. Never merge or enable auto-merge. The user decides merges, or the orchestrator does when one launched you.

*Done when a ready-for-review PR exists on the correct base branch and its URL is recorded.*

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
