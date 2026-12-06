# PR tools for any Git host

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
| Find unresolved review threads | `pull_request_read` with `include: ["threads"]` | `gh api graphql` on `pullRequest.reviewThreads { isResolved }` | `blocking_discussions_resolved` in `glab mr view <mr> --output json` |
| Fetch the PR head | `git fetch origin <head branch>` | `git fetch origin pull/<pr>/head` | `git fetch origin merge-requests/<mr>/head` |
| Merge | See [`merge.md`](merge.md). | See [`merge.md`](merge.md). | See [`merge.md`](merge.md). |

A fork's head branch isn't on `origin`. For a PR from a fork, fetch the host's PR ref from the `gh` or `glab` column even when you use T3 Code.
