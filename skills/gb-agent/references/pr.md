# Step 7: PR

Open a ready-for-review pull request. Skip this step when the task shape is research only or the brief marks the task local-only.

1. Confirm the target base branch:
   - Wave 1 / independent PR: target the repo's default branch.
   - Wave 2+ stacked PR: target the upstream Wave 1 branch and note the stack dependency (`Stacked on #<n> / <upstream-branch>`) at the top of the PR body.
2. Open (or update) the PR via `gh pr create` (or the host PR tool) with a concise, high-signal description:
   - **Why**: one-sentence user goal.
   - **What changed**: concise bullet list of concrete changes.
   - **Verification**: exact commands run and observed results.
3. Link the PR if a PR-linking tool is available, and record the PR URL for the callback.
4. Never merge or enable auto-merge. The user decides merges, or the orchestrator does when one launched you.

*Done when a ready-for-review PR exists on the correct base branch and its URL is recorded.*
