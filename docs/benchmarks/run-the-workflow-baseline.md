# Run the workflow baseline

Use this guide to measure the gb-agent workflow before you change it. An observer records each run while the workflow does the task. The observer is a person or a separate agent that does not work on the task. Later, record the changed workflow with the same steps and compare the two.

No baseline numbers exist yet. This repository contains the recorder, the tasks, and the acceptance scripts. Record and save the baseline before wave 2 starts.

You need Node.js 22 or later and Git. You do not need pstack or a solver. [Workflow run records](workflow-records.md) defines every field and metric.

## Prepare the baseline

1. Check the recorder, the summary command, and the task files:

	```sh
	node --test "tests/workflow/baseline/*.test.mjs"
	```

2. Check out the baseline revision in a separate directory. The revision is `baselineRevision` in `tests/workflow/baseline/tasks.json`:

	```sh
	git worktree add --detach ../gbstack-baseline b4255d9b71b7f810d6f521b9374491f3e1f77ca6
	```

3. Load the gbstack plugin from that checkout in the harness that you measure.
4. Choose a log file outside every Git repository. The examples use `../baseline-runs/current.jsonl`. The log stays on your machine.

`baselineRevision` is the published commit that this work started from. The first plan named `a48557a`, which is an unpublished commit, so other people cannot check it out.

## Record a run

Run every task in `tasks.json` three times. For each run, do these steps from the root of this repository:

1. Copy `tests/workflow/baseline/tasks/<task>/workspace` to a new directory outside this repository. Run `git init` there and commit the files.
2. Start the run. Use the same `--harness` text for every run of the same harness version:

	```sh
	node scripts/workflow/record.mjs begin --log ../baseline-runs/current.jsonl --task retry-race --workflow current --revision b4255d9b71b7f810d6f521b9374491f3e1f77ca6 --harness "Claude Code 2.0.0"
	```

	The command prints a `runId` and a `spanId`. Keep both.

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

## Save the baseline

1. Summarize the log:

	```sh
	node scripts/workflow/summarize.mjs ../baseline-runs/current.jsonl > ../baseline-runs/current.summary.json
	```

	The command exits with code 1 if a run is incomplete or a line is invalid. It still prints the summary.

2. Read `missingEnds` and `problems`. Explain each entry in a note beside the log.
3. Keep the log, the summary, the note, and the evidence files together. Do not commit them.

## Compare the changed workflow

1. Record the changed workflow with `--workflow proposed` and its full commit SHA. Write to a second log file.
2. Compare two runs only if `taskClass`, `taskDigest`, and `environment` are equal and both runs are complete.
3. Report all three runs of each task, with the failed runs. Do not report only the fastest run or an average.

An edit to `tasks.json` or to any file under `tasks/` changes `taskDigest`. After such an edit, record the baseline again.
