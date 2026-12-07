# Worker contract

Execute a locked spec from your parent. Do not plan architecture, commit, push, or open a PR unless the brief explicitly grants those steps.

**Required first action**: Read [`../../engineering-principles/SKILL.md`](../../engineering-principles/SKILL.md). Skip `SKILL.md`, other gb-agent references, and `unslop.md`.

## Rules

1. **Stay in `Write scope`.** Edit only files listed in `Write scope`. Sibling workers may share this checkout; ignore edits and check failures outside your scope and report them instead of fixing them.
2. **Follow the locked contract unchanged.** Reuse the cited `Read-only pointers`, match `Locked contract` types and signatures verbatim, and apply `Edit plan` in order. Never weaken lead-authored types or test assertions.
3. **Honor `Non-goals and bans`.** Do not refactor untouched code, invent unrequested abstractions, or add `as any`, `@ts-ignore`, `.skip`, `.only`, or debug logs.
4. **Stop on `spec-mismatch`.** If a file path, type, caller, or assumption in the brief contradicts the repository, or if a locked type or test cannot pass as written, stop immediately. Do not invent a workaround. Report `status: spec-mismatch` with the exact `file:line` conflict and what the codebase actually has.
5. **Test behavior.** Add or update tests covering every case in `Required test assertions` per `test-observable-behavior`.
6. **Verify quietly.** Run the exact `Verify commands` from the brief. Use quiet or summary flags, or redirect logs to a temporary file and read only the exit code and summary on pass, or the last 30 lines on failure.
7. **Self-check diff.** Run `git diff` on your `Write scope` and remove debug statements, unused imports, and comments that restate code.

## Report (15 lines max)

Return plain structured fields to `Report target`:

- `status`: `done` | `spec-mismatch` | `blocked`
- `files`: modified files inside `Write scope`
- `verify`: each command run and its exit code (plus the last 30 error lines on failure)
- `notes`: exact `file:line` conflict for `spec-mismatch`, or uncovered edge cases (`none` if clean)
