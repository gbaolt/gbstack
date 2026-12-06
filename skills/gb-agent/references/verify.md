# Step 4: Verify

Prove the change works per `prove-it-works` before you commit or report done.

1. Run the repository's real checks for the affected code: typecheck, lint, unit and integration tests, and build.
2. Give broad or multi-package checks to `verifiers` subagents with clear pass and fail criteria, and require command output as evidence.
3. For user-facing behavior (CLI, API, or UI), check whether `.agents/skills/verify/SKILL.md` exists first. When it exists, run its `doctor`, `drive`, and `cleanup` scripts for the affected feature and record the JSON output. When it does not exist, exercise the real path end to end.
4. For performance work, re-measure with the project verify scripts (or the same baseline command) and confirm the bottleneck moved without regressions.
5. When a check fails, fix it per `fix-root-causes`.

*Done when every required check and real-artifact verification passes on the current working tree, with recorded command evidence.*
