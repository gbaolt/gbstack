# Step 7: PR

Open a ready-for-review pull request.

1. Confirm the target base branch:
   - Wave 1 / independent PR: target the repo's default branch.
   - Wave 2+ stacked PR: target the upstream Wave 1 branch and note the stack dependency (`Stacked on <parent PR URL> / <upstream-branch>`) at the top of the PR body.
2. Open or update the PR with the tool [`pr-tools.md`](pr-tools.md) picks for your host. Give it a concise, high-signal description:
   - **Why**: one-sentence user goal.
   - **What changed**: concise bullet list of concrete changes.
   - **Verification**: exact commands run and observed results.
3. Link the PR if a PR-linking tool is available, and record the PR URL for the report.
4. Never merge or enable auto-merge. The user decides merges, or the orchestrator does when one launched you.

*Done when a ready-for-review PR exists on the correct base branch and its URL is recorded.*
