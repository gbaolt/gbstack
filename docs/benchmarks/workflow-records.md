# Workflow run records

`scripts/workflow/record.mjs` writes run events to a local JSON Lines file. `scripts/workflow/summarize.mjs` reads that file and prints one summary for each run. `scripts/workflow/run-events.mjs` defines and validates the schema.

Only `record.mjs begin` requires `--baseline-dir <dir>`. The caller supplies a directory with `tasks.json` and a `tasks/` folder. The JSON file contains `baselineRevision`, an `environment` object, and a `tasks` array. Each task has an `id` and a `taskClass`. The recorder includes both the file and the folder in the task digest.

## Run event

A span is one interval of work or waiting. Each line holds one run event. The recorder writes a line with a null `end` when a span starts and a complete line when the span ends. The reader keeps the complete line. If that line changes a field that the start recorded, the reader reports a problem and leaves the span open.

| Field | Value |
| --- | --- |
| `runId` | The ID that `begin` prints |
| `taskClass` | The task class from `tasks.json` |
| `phase` | `run`, `triage`, `plan`, `implement`, `verify`, `pr`, or `review` |
| `owner` | The role or agent that does the work |
| `start` | An ISO 8601 UTC timestamp with milliseconds |
| `end` | The same format, or null while the span is open |
| `outcome` | `pass`, `fail`, `stale`, `inconclusive`, `not-applicable`, or null while the span is open |
| `attempt` | A positive integer that starts at 1 |
| `spanId` | The ID that `begin` or `start` prints |
| `kind` | `run`, `phase`, `agent`, `check`, `human-wait`, or `ci-wait` |
| `reason` | One line of text. Required when `outcome` is `not-applicable` |
| `check` | The check result. Present only when `kind` is `check` |
| `run` | The run inputs. Present only when `kind` is `run` |

## Check result

The `check` object has these fields. Its `owner` and `outcome` match the run event.

| Field | Value |
| --- | --- |
| `checkId` | A stable name for the check |
| `owner` | The one owner of the check |
| `revision` | The full commit SHA that the check ran on |
| `inputDigest` | `sha256:` and 64 hexadecimal digits, from `record.mjs digest` |
| `command` | The command, without environment variable assignments |
| `outcome` | The same values as the run event |
| `evidencePath` | The path to the check output. Required for `pass` and `fail` |

## Run inputs

The `run` object ties the measurements to the inputs that produced them.

| Field | Value |
| --- | --- |
| `workflow` | `current` or `proposed` |
| `workflowRevision` | The full commit SHA of the workflow. For `current`, it equals `baselineRevision` |
| `taskDigest` | The digest of the supplied `tasks.json` and `tasks/` |
| `environment` | `node`, `platform`, `arch`, and `harness` |
| `environmentDrift` | The fields that differ from `environment` in `tasks.json` |

The recorder does not observe which models the harness uses.

## Summary metrics

| Metric | Meaning |
| --- | --- |
| `outcome` | The outcome of the run, or null if the run has no end |
| `complete` | False if the run event or any `end` is missing |
| `wallMs` | The time from the start to the end of the run |
| `elapsedMs` | The time that at least one closed span covers. Two concurrent checks of three and five seconds add five seconds |
| `humanWaitMs` | The time that `human-wait` spans cover |
| `ciWaitMs` | The time that `ci-wait` spans cover |
| `overlapMs.agent` | The time during which two or more agents run |
| `overlapMs.check` | The time during which two or more checks run |
| `agentStarts` | The number of `agent` spans |
| `checkRuns` | The number of `check` spans |
| `repeatedChecks` | Checks that ran more than once with the same `checkId`, `revision`, and `inputDigest` |
| `reviewRounds` | The number of `phase` spans in the `review` phase |
| `failures` | Every span with the outcome `fail` |
| `rework` | The number of `phase` spans with an `attempt` above 1, and the time they cover |
| `missingEnds` | Every span without an `end` |

`elapsedMs` includes both waits. A wait can overlap work, so `elapsedMs` minus the waits is not the working time. Open spans add no time, so the times of an incomplete run are lower bounds.

`problems` lists each invalid line with its number. The reader keeps the other lines.

## Exit codes

| Command | 0 | 1 | 2 |
| --- | --- | --- | --- |
| `record.mjs` | The command succeeded | Not used | The input is invalid and the log did not change |
| `summarize.mjs` | Every run is complete and every line is valid | A run is incomplete or a line is invalid | The command cannot read the log |

## Privacy

The schema rejects unknown fields, text longer than 300 characters, and text with line breaks. It also rejects a check command that assigns an environment variable. It cannot recognize a secret inside an allowed field, so do not put one in a command, an owner, a reason, or a path.
