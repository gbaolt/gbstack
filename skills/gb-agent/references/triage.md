# Step 1: Triage

Confirm the goal, scope, and workspace before exploring or editing.

1. Restate the user outcome and the smallest change that meets the acceptance bar.
2. Check the workspace: current branch, base commit, and a clean working tree (`git status`, `git branch --show-current`).
3. Check the write scope against the starting pointers. If the task needs files outside your write scope, report `needs-decision` to your report target instead of crossing into another thread's scope. When you run solo, ask the user.
4. Classify the task shape from the table below, and plan which roles you will use.

## Task shapes

The shape decides which steps run and when the task counts as done. Run a step only when the shape needs it and you own it.

| Shape | Steps that run | Done when |
| --- | --- | --- |
| Feature | All | The new behavior works on the real path: the CLI, API, or UI the user touches. |
| Bug fix | All. Investigate reproduces the bug before Implement starts. | The reproduction fails before the fix and passes after it. |
| Perf issue | All. Investigate records a baseline and the command that produced it. | The same command shows the gain and no regression elsewhere. |
| Refactor | All. Verify runs the same checks before and after the change. | Every check that passed before still passes, and no behavior changed. |
| Research only | Triage and Investigate | The answer cites `file:line` or command output for each claim. Nothing is committed. |

A task that splits into frontend and backend work is still one shape. Implement splits it by role.

*Done when the goal, branch base, write scope, and task shape are confirmed.*
