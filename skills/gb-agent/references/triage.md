# Step 1: Triage

Confirm the goal, scope, and workspace before exploring or editing.

1. Restate the user outcome and the smallest change that satisfies the acceptance bar.
2. Verify workspace state: confirm current branch, base commit, and clean working tree (`git status`, `git branch --show-current`).
3. Check the assigned disjoint write scope against the starting pointers. If the task genuinely requires modifying files outside your assigned scope, report `needs-decision` to the orchestrator instead of crossing another thread's scope.
4. Classify the task shape (feature, frontend/backend split, bug-fix, perf-issue, refactor, or research-only) to plan which Delegation Roles you will use.

*Done when the goal, branch base, write scope, and task classification are verified with zero ambiguity.*
