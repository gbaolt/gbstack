# Coverage record and adapter contract

## Coverage record

`coverage.json` sits beside the generated `SKILL.md`. `check.mjs` rejects a record with a missing field, an unknown `status` or `method`, or a `syncCommit` that is not a full SHA. It does not check that `symbols`, `assumptions`, or size limits are true. The trace table and the reviewer cover those.

| Field | Value |
| --- | --- |
| `area` | The skill directory name, in kebab-case. |
| `status` | `draft` or `active`. A draft never reports `pass`. |
| `property` | One sentence that says what must remain true. |
| `sourcePaths` | Every source file that the result depends on, relative to the repository root. Each entry is a regular file. A directory, a glob, or a symbolic link makes the check `stale`. |
| `modelProperties` | Required by the TLC adapter. The `.cfg` entries that state `property`, each as `INVARIANT <name>` or `PROPERTY <name>`. Use `INVARIANT` for a condition that must hold in every state, because TLC checks such a condition under `PROPERTY` only in the initial states. Use `PROPERTY` for a temporal formula. The adapter rejects a `.cfg` file that does not enable all of them. It also rejects a `.cfg` file that holds a `(* *)` comment, a non-ASCII character, or a property entry that is not a plain name. It does not judge definitions, overrides, or constraints in the model. List each constraint in `bounds`. |
| `symbols` | The covered functions, as `<path>#<name>`. |
| `assumptions` | Every condition that the check relies on but does not test. |
| `bounds` | An object that holds `timeBudgetSeconds` and every size limit, such as `workers`. |
| `method` | `model`, `bounded-code`, `code-proof`, or `generated-tests`. |
| `toolVersion` | The exact string that `tool.mjs` exports. |
| `command` | The one command that repeats the check from the repository root. |
| `syncCommit` | The full SHA of the last commit where someone confirmed that the check describes the code. |

## Check result

`check.mjs` prints one JSON object on every run. It accepts `--owner <name>`, which defaults to `lead`, and `--evidence-dir <path>`, which defaults to the system temporary directory. `check.mjs` rejects an evidence directory inside the skill directory.

| Field | Value |
| --- | --- |
| `checkId` | `formal:<area>`. |
| `owner` | The owner of this check. |
| `revision` | The SHA of `HEAD`. The checkout may also hold uncommitted edits. |
| `inputDigest` | A SHA-256 digest of the skill files and the covered files as they are on disk. |
| `command` | The `command` value from `coverage.json`. |
| `method` | The `method` value from `coverage.json`. |
| `outcome` | `pass`, `fail`, `stale`, or `inconclusive`. |
| `reason` | Why the check reached that outcome. |
| `evidencePath` | The tool log, or `null` when the tool did not run. |

A result applies only to its `inputDigest`. If the digest differs or is `null`, run the check again.

| Outcome | Exit code | Cause |
| --- | --- | --- |
| `pass` | 0 | The tool finished and found no violation, the skill is active, and the covered files match `syncCommit`. |
| `fail` | 1 | The tool found a violation. |
| `stale` | 2 | A covered file differs from `syncCommit`, `syncCommit` is missing from the repository, or an input changed during the run. |
| `inconclusive` | 2 | The tool is missing, ran out of budget, or stopped early, the record is invalid, or the skill is a draft. |

`check.mjs` never prints `not-applicable`. The agent that decides not to run the check records that outcome with a reason.

A `model` check with a stale record does not run the tool. The other methods run the tool on the changed code, so they can still report `fail`.

## Adapter contract

`scripts/tool.mjs` exports three names:

- `toolVersion` is a string that names the tool and its exact version.
- `prepare({ root, skillDir, evidenceDir, coverage })` returns `{ command, args, cwd }`. It throws an error when the tool is missing or is not the pinned version. It never downloads anything.
- `classify({ exitCode, output })` returns `{ outcome, reason }`, where `outcome` is `pass`, `fail`, or `inconclusive`.

An adapter follows these rules:

- `command` is a direct executable, not a shell, `npx`, or a `.cmd` file. `check.mjs` stops only the process that it starts when the budget runs out.
- `classify` returns `pass` only when the output shows a completed search. Exit code 0 alone is not enough.
- `classify` returns `fail` only for a property violation. A crash, a syntax error, or an unknown exit code is `inconclusive`.
- `prepare` throws an error when the tool configuration does not check the recorded property.
- Temporary files go to `evidenceDir`.
- `prepare` checks the version of the tool that is installed. Pin a downloaded file by its SHA-256 digest.
