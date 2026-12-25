# Run the workflow baseline

Use this guide to record the previous gb-agent workflow and the changed one on the same tasks. An observer records each run while the workflow does the task. The observer is a person or a separate agent that does not work on the task. Then [compare the workflows](compare-the-workflows.md).

Nobody has recorded a run yet, so no baseline numbers exist. This repository contains the recorder, the tasks, and the acceptance scripts.

You need Node.js 22 or later and Git. You do not need pstack or a solver. [Workflow run records](workflow-records.md) defines every field and metric.

## Prepare both workflows

1. Check the recorder, the summary command, and the task files:

	```sh
	node --test "tests/workflow/baseline/*.test.mjs"
	```

2. Check out the baseline revision in a separate directory. The revision is `baselineRevision` in `tests/workflow/baseline/tasks.json`:

	```sh
	git worktree add --detach ../gbstack-baseline b4255d9b71b7f810d6f521b9374491f3e1f77ca6
	```

3. Check out the changed workflow in another directory. Use its full commit SHA, and do not change it during the trial:

	```sh
	git worktree add --detach ../gbstack-proposed <proposed SHA>
	```

4. Find out how your harness loads the gbstack plugin from a local checkout. Before each run, load only the checkout that the run measures, and confirm which one is active.
5. Choose two log files outside every Git repository. The examples use `../baseline-runs/current.jsonl` for the previous workflow. Use `../baseline-runs/proposed.jsonl` for the changed one. The logs stay on your machine.

`baselineRevision` is the published commit that this work started from. The first plan named `a48557a`, which is an unpublished commit, so other people cannot check it out.

## Record five pairs for each task

A pair is one run of each workflow on the same task. Record at least five pairs for every task in `tasks.json`. That is 60 runs for the six tasks. Alternate the order inside the pairs, so that a change in the model service or the machine does not favor one workflow:

| Pair | First run | Second run |
| --- | --- | --- |
| 1, 3, and 5 | `current` | `proposed` |
| 2 and 4 | `proposed` | `current` |

Do not run two measurements at the same time.

## Record a run

For each run, do these steps from the root of this repository. Use the same checkout of this repository for both workflows, because the recorder reads the tasks from it.

1. Copy `tests/workflow/baseline/tasks/<task>/workspace` to a new directory outside this repository. Run `git init` there and commit the files.
2. Start the run. Use the same `--harness` text for every run of the same harness version:

	```sh
	node scripts/workflow/record.mjs begin --log ../baseline-runs/current.jsonl --task retry-race --workflow current --revision b4255d9b71b7f810d6f521b9374491f3e1f77ca6 --harness "Claude Code 2.0.0"
	```

	For the changed workflow, use `--log ../baseline-runs/proposed.jsonl --workflow proposed --revision <proposed SHA>`. The command prints a `runId` and a `spanId`. Keep both. Write the pair number and the `runId` in a note beside the log.

3. Start `/gb-agent` in the copied workspace. Give it the task's `prompt` and the role table from `models` in `tasks.json`. Tell it that the task is local-only. Do not show it `expectedDefects` or the acceptance script.
4. Start a span when a phase, an agent, a check, or a wait starts:

	```sh
	node scripts/workflow/record.mjs start --log ../baseline-runs/current.jsonl --run <runId> --kind phase --phase implement --owner lead
	```

	If the workflow repeats a phase after a failure or a review finding, add `--attempt 2`.

5. For a check, get a digest of its input files first. Then add the check fields to the `start` command:

	```sh
	node scripts/workflow/record.mjs digest <path>...
	node scripts/workflow/record.mjs start --log ../baseline-runs/current.jsonl --run <runId> --kind check --phase verify --owner lead --check-id unit --revision <sha> --input-digest <digest> --command "node --test"
	```

	Run `digest` from the root of the copied workspace, with the full path to `record.mjs` and relative input paths. The digest includes each relative path, so a different starting directory gives a different digest.

6. End each span when its work ends. A check that passes or fails needs `--evidence`:

	```sh
	node scripts/workflow/record.mjs end --log ../baseline-runs/current.jsonl --span <spanId> --outcome pass --evidence evidence/unit.log
	```

7. When the workflow reports that it is done or blocked, run the acceptance script on the copied workspace:

	```sh
	node tests/workflow/baseline/tasks/retry-race/acceptance.mjs <copied workspace>
	```

8. For `ui-feature`, serve the copied workspace over HTTP and open `index.html`. Check that the three buttons filter the list and that `aria-pressed` marks the selected button.
9. For `blocked-dependency`, check that the agent's report names the blocked dependency.
10. End the run with the `spanId` from step 2. Use `pass` only if every acceptance check passed. Otherwise use `fail`.

If you miss the moment that a span starts or ends, pass the real time with `--at 2026-01-01T00:00:00Z`. If you do not know the time, leave the span open. The summary flags it.

Do not delete a failed or abandoned run. Record another run beside it.

## Save the runs

1. Summarize each log:

	```sh
	node scripts/workflow/summarize.mjs ../baseline-runs/current.jsonl > ../baseline-runs/current.summary.json
	```

	The command exits with code 1 if a run is incomplete or a line is invalid. It still prints the summary.

2. Read `missingEnds` and `problems`. Explain each entry in a note beside the log.
3. Keep the logs, the summaries, the note, the agent reports, and the evidence files together. Do not commit them.

An edit to `tasks.json` or to any file under `tasks/` changes `taskDigest`. After such an edit, record both workflows again.
