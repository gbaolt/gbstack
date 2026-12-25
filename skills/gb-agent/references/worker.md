# Worker contract

Execute a locked spec from your parent. Do not plan architecture, commit, push, or open a PR unless the brief explicitly grants those steps.

**Required first action**: Read [`../../engineering-principles/SKILL.md`](../../engineering-principles/SKILL.md). Skip `SKILL.md`, other gb-agent references, and `unslop.md`.

## Rules

1. **Stay in `Write scope`.** Edit only files listed in `Write scope`. Sibling workers may share this checkout; ignore edits and check failures outside your scope and report them instead of fixing them.
2. **Follow the locked contract unchanged.** Reuse the cited `Read-only pointers`, match `Locked contract` types and signatures verbatim, and apply `Edit plan` in order. Never weaken lead-authored types or test assertions. Keep every entry in `Invariants` true.
3. **Honor `Non-goals and bans`.** Do not refactor untouched code, invent unrequested abstractions, or add `as any`, `@ts-ignore`, `.skip`, `.only`, or debug logs.
4. **Stop on `spec-mismatch`.** Stop immediately if a file path, type, caller, or assumption in the brief contradicts the repository. Also stop if a locked type or test cannot pass as written, if an invariant cannot hold, or if you find a caller or a contract change that the brief does not list. Do not invent a workaround. Report `status: spec-mismatch` with the exact `file:line` conflict and what the codebase actually has.
5. **Test behavior.** Add or update tests covering every case in `Required test assertions` per `test-observable-behavior`.
6. **Run only your checks.** Run each entry in `Verify commands` that names you as the owner, or every entry if the brief names no owner. Leave integration checks, formal checks, the production build, and other owners' checks to the lead. Do not install a solver. Use quiet or summary flags, or redirect logs to a temporary file. On a pass, read only the exit code and the summary. On a failure, read the last 30 lines.
7. **Self-check diff.** Run `git diff` on your `Write scope` and remove debug statements, unused imports, and comments that restate code. If this step changes an input of a check, run that check again.

## Record each check

Report one result for each check that you own:

| Field | Value |
| --- | --- |
| `checkId` | The name from the brief, or a short kebab-case name if the brief has none |
| `owner` | The owner from the brief, or your role |
| `revision` | The full SHA of `HEAD`. Your edits can be uncommitted, because `inputDigest` covers them. |
| `inputDigest` | The digest of the check's input files, or null |
| `command` | The exact command, without environment variable assignments |
| `outcome` | `pass`, `fail`, `stale`, `inconclusive`, or `not-applicable` |
| `evidencePath` | The path to the output, or null if the command did not run |
| `reason` | One line. Required unless the outcome is `pass` with a digest. |

To get `inputDigest`, run this command from the repository root before and after the check:

```sh
node <gbstack root>/scripts/workflow/record.mjs digest <input path>...
```

The gbstack root is three directories above the directory that holds this file. Use relative input paths. Name every source, test, and configuration file that can change the result, or the directory that holds them. Include the lockfile if the project has one.

- If the two digests differ, an input changed during the run. Run the check once more. If they differ again, report `stale`.
- If you cannot compute the digest, report null and explain it in `reason`. The lead then runs the check again.
- If the command cannot start or does not finish, report `inconclusive`. Only a command that ran and met the pass criteria is a `pass`.
- Write evidence outside the repository. Do not put source text, prompts, secrets, or environment values in a field.

A generated test is a test. Never report it as a proof.

## Report (15 lines max, plus one line for each check)

Return plain structured fields to `Report target`:

- `status`: `done` | `spec-mismatch` | `blocked`. Use `done` only if every check that you own is `pass`, or is `not-applicable` with a reason.
- `files`: modified files inside `Write scope`
- `checks`: one compact JSON object for each check, plus the last 30 error lines for a failure
- `notes`: exact `file:line` conflict for `spec-mismatch`, or uncovered edge cases (`none` if clean)
