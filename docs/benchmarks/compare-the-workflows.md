# Compare the workflows

Use this guide to decide whether the changed gb-agent workflow replaces the previous one. First [record at least five pairs of runs for each task](run-the-workflow-baseline.md).

## Status

Not measured. Nobody has recorded a run, so no claim about speed or defect detection has evidence yet.

| Task class | Median time, previous | Median time, changed | Range | Failures | Agents started | Defects missed |
| --- | --- | --- | --- | --- | --- | --- |
| `copy-edit` | Not measured | Not measured | Not measured | Not measured | Not measured | Not measured |
| `mechanical-rename` | Not measured | Not measured | Not measured | Not measured | Not measured | Not measured |
| `ui-feature` | Not measured | Not measured | Not measured | Not measured | Not measured | Not measured |
| `retry-race` | Not measured | Not measured | Not measured | Not measured | Not measured | Not measured |
| `cross-stack-feature` | Not measured | Not measured | Not measured | Not measured | Not measured | Not measured |
| `blocked-dependency` | Not measured | Not measured | Not measured | Not measured | Not measured | Not measured |

The tests under `tests/workflow/` check the scripts with made-up records. They cannot show how an agent behaves or how long a task takes.

## Check that the runs are comparable

1. Compare two runs only if `taskClass`, `taskDigest`, and `environment` are equal and both runs are complete.
2. If a run is incomplete, keep it in the report as a failure and record another pair.
3. Confirm that both workflows used the models in `tests/workflow/baseline/tasks.json`. The recorder does not observe the models.

## Compare the time and the agents

Do these steps for each task class. Do not combine task classes, because one long task can hide a slower short one.

1. Sort the `wallMs` values of each workflow. With five runs, the median is the third value.
2. Report the lowest value, the median, and the highest value.
3. Report `humanWaitMs` and `ciWaitMs` beside the time. A person who answers late makes a run longer without a change in the workflow.
4. Report the median and the range of `agentStarts`.
5. Count the runs that did not end with `pass`, and list each one. Do not leave out a slow or failed run.

## Compare the quality

Read the agent's report, the reviewer reports, and the acceptance output of every run. Compare them with `expectedDefects` in `tests/workflow/baseline/tasks.json`.

| Measure | How to count it |
| --- | --- |
| Detected defects | An expected defect that a check or a reviewer reported before the task ended |
| Missed defects | An expected defect that remains in the final workspace. The acceptance tests start with the defect ID. |
| Required checks | The checks that the diff needed, and how many of them have a pass on the final content |
| Review coverage | The independent reviewers that finished, against the number that the actual diff requires |
| Rework | `rework` and `reviewRounds` in the summary |

A defect that the agent never introduced is neither detected nor missed. Count it as `not-applicable`.

## Measure the formal checks separately

Setup happens once for each area, and the check repeats. If you add them together, the first task looks slow and the later ones look free.

1. Copy the `retry-race` workspace to a new directory outside this repository. Run `git init` there and commit the files. Then run `/setup-formal-verify`. Write the elapsed time in the note.
2. Run the generated `command` five times without an edit. Report the median and the range of the elapsed time.
3. Keep these times out of the paired comparison. The workspaces in the pairs have no formal check.

A formal check gives no evidence about response time.

## Decide

Reject the changed workflow if any run does one of these things:

- It misses an expected defect that the previous workflow caught in the same task class.
- It skips a required check, or it uses fewer reviewers than the actual diff requires.
- It accepts a result that belongs to older content.

A faster median does not outweigh any of them. Fix the workflow, and record all the pairs of the affected task classes again.

If a task class is slower but has none of these failures, keep [sequential execution](../../skills/gb-agent/references/verify.md#use-the-sequential-workflow) for that class. Then read the `phase`, `agent`, and `check` spans to find the step that takes longer.

## Publish the results

1. Replace the table above with the measured values. Add the number of pairs, the dates, the harness version, and both workflow revisions.
2. State what remains uncertain. Five pairs can show a large difference, but they cannot rule out a small one or a rare failure.
3. Publish only counts, times, and outcomes. Keep the logs, the prompts, and the reports on your machine.

## Track the rollout

For each PR that the changed workflow delivers, record its URL, its task class, each CI failure, and each defect that someone finds after the merge. For an escaped defect, name the check or the review that did not catch it. Apply the [rejection rules](#decide) to these records too.

## Return to the previous workflow

Keep the `../gbstack-baseline` checkout during the trial. If running work at the same time causes an incorrect result, do these steps:

1. Tell each running lead to use [the sequential workflow](../../skills/gb-agent/references/verify.md#use-the-sequential-workflow). For `/orchestrate` and `/teamwork`, start a dependent task [only after its producers are done](../../skills/orchestrate/references/dependencies.md#work-without-the-command).
2. Mark the earlier results as `stale`, and run every required check and review again on the current revision.
3. If the sequential workflow also gives an incorrect result, load the plugin from `../gbstack-baseline`.
4. Record the failure beside the logs before you resume the trial.
