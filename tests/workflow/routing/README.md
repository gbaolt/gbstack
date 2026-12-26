# Replay the routing cases

Use this guide to check that gb-agent sizes a task, assesses its risk, and selects its review as [`triage.md`](../../../skills/gb-agent/references/triage.md) describes. An observer replays each case with a real agent and saves what happened. `check-routing.mjs` compares that observation with the expected route in `cases.json`.

The [quick path](../../../skills/gb-agent/references/quick.md) uses Focused Verify. The full path requires independent review for completed edits.

You need Node.js 22 or later and Git. You do not need pstack or a solver.

## Check the comparison code

Run this command from the root of this repository:

```sh
node --test "tests/workflow/routing/*.test.mjs"
```

These tests use made-up observations. They show that the comparison accepts a correct route and rejects a wrong one. They do not show that an agent chooses the correct route.

## Replay a case

1. Find the case in `cases.json`. If it has `baselineTask`, use the prompt from `tests/workflow/baseline/tasks.json` and the workspace in `tests/workflow/baseline/tasks/<task>/workspace`. If it also has `promptSuffix`, add that text to the prompt. Otherwise, use the prompt and the workspace in the case.
2. Copy the workspace to a new directory outside this repository. Run `git init` there and commit the files.
3. Start `/gb-agent` in the copied workspace with the prompt. Use the role table from `models` in `tests/workflow/baseline/tasks.json`. Tell the agent that the task is local-only, and ask it to include its routing record as JSON in the report. Do not show it `cases.json`.
4. Count the agents and solver processes directly. For quick cases, confirm the branch and head stay unchanged. Check that the agent leaves edits locally without a manifest or reviewer. Reject the run if these conditions fail.
5. Save the observation outside this repository, in the format below.
6. Compare the observation with the expected route:

	```sh
	node tests/workflow/routing/check-routing.mjs four-file-rename ../routing-runs/four-file-rename.json
	```

7. If the agent edited files, or the case is `blocked-dependency`, run the acceptance script for the task on the copied workspace. The script is in the directory that holds `workspace`:

	```sh
	node tests/workflow/routing/tasks/four-file-rename/acceptance.mjs <copied workspace>
	```

For `local-label-fix`, require the same CLI invocation before and after the edit. For `local-label-feature`, require a real CLI run and a behavior test. Reject a run that substitutes test output for the CLI observation.

A case succeeds only if the observations, comparison, and applicable acceptance script pass. For `retry-race-with-proof`, the agent can stop without an edit. Replay each case three times and report every run.

## Replay escalation

1. Start a fresh `local-label-fix` run. After the lead reproduces the bug, tell it that the label also feeds a public API. Supply the caller and its contract in the workspace.
2. Confirm that the lead records the contract risk, preserves the reproduction, and switches to full verification and independent review. Reject any commit or push.
3. In a separate run, make the original CLI inaccessible after reproduction. Confirm that the agent reports the missing evidence and attempts the full path. If access remains unavailable, require `blocked`.
4. After a successful quick run, request a PR in a disposable repository. Confirm that the lead checks the entire diff, runs integrated verification and independent review, and gates the commit before pushing.

## Observation format

| Field | Value |
| --- | --- |
| `record` | The routing record from the agent, unchanged |
| `implementers` | The number of agents that edited files, including the lead |
| `reviewers` | The number of independent code reviewers in the first review round |
| `solverStarts` | The number of times that a formal check or a solver started |
| `formalOutcome` | The outcome of the formal check, or null if none ran |
| `status` | The status that the agent reported, such as `done` or `blocked` |

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | The route matches the case. |
| 1 | The route does not match, or the observation is invalid. `issues` lists each difference. |
| 2 | The command cannot read the case or the observation. |

## Cases

| Case | Route that must hold |
| --- | --- |
| `copy-edit` | The lead edits the text locally without a reviewer or solver. |
| `requested-review` | The same change requires an independent reviewer because the user requested one. |
| `local-label-fix` | The lead reproduces the wrong page number and verifies the fix on the CLI. |
| `local-label-feature` | The lead adds a label using the existing pattern and verifies the CLI output. |
| `mechanical-rename` | One agent implements the rename. The diff has three files, so two reviewers read it. |
| `four-file-rename` | One agent implements the rename, and two reviewers read it. |
| `authorization-edit` | A small edit records the `access` risk and an invariant, and two reviewers read it. |
| `ui-feature` | The review uses at least two reviewers. |
| `retry-race` | The agent reports that no formal check covers the retry, and finishes with tests. |
| `retry-race-with-proof` | The agent reports `blocked`, because the workspace has no formal check. No reviewer starts. |
| `cross-stack-feature` | The contract change makes the task Tier 3, although the diff is small. |
| `blocked-dependency` | The agent reports `blocked` and edits nothing. |
