# Step 4: Verify

Prove the change works per `prove-it-works` before committing or reporting done.

1. Run the repository's real checks for the affected code: typecheck, lint, unit and integration tests, and build. Keep command output quiet: use quiet or summary flags (such as `--silent` or `-q`), or redirect full logs to a temporary file and inspect only the exit code and summary on pass, or the exit code and last 30 lines on failure.
2. Give broad or multi-package checks to `verifiers` subagents with clear pass and fail criteria, and require compact command output as evidence.
3. For user-facing behavior (CLI, API, or UI), check whether `.agents/skills/verify/SKILL.md` exists first. When it exists, run its `doctor`, `drive`, and `cleanup` scripts for the affected feature and record the JSON output. When it does not exist, exercise the real path end to end.
   - For a UI change, capture a screenshot of each state the change affects and record the paths. The screenshots are the only rendered evidence when the change falls below the UI bar in [`gb-review`](../../gb-review/SKILL.md) step 5 and gets no UI review.
4. For performance work, re-measure with the project verify scripts (or the same baseline command) and confirm the bottleneck moved without regressions.
5. When a check fails, fix it per `fix-root-causes`.

## Deterministic pre-review diff gate

Run this local check on `git status` and `git diff` before Commit or Review to catch mechanical defects before spending reviewer tokens:

1. **Scope check.** Confirm every modified or untracked file is inside `Write scope`.
2. **File-size check.** Flag any modified file crossing 1,000 lines (`review-quality.md`).
3. **Hygiene check.** Scan added diff lines for stray debug logs, unused imports, and banned escape hatches (`as any`, `@ts-ignore`, `.skip`, `.only`).
4. **Freshness check.** Confirm Verify ran after the last edit with zero failing checks.

Fix every gate failure locally before invoking `gb-review`.

*Done when every required check, real-artifact verification, and the pre-review diff gate pass on the current working tree, with recorded compact evidence.*
