# Step 4: Verify

Prove the change works against the real artifact before committing.

1. Run the repository's real checks for the affected surface: typecheck, lint, unit/integration tests, and build.
2. For broad or multi-package checks (for example, checking all workspace packages or running parallel test suites), delegate to `verifiers` subagents with clear pass/fail criteria and require command output as evidence.
3. For user-facing behavior (CLI, API, or UI), exercise the real path end-to-end rather than relying on compilation alone.
4. For performance work, re-measure with the same baseline harness and confirm the bottleneck moved without regressions.
5. If a check fails, trace the root cause and fix it; if two fixes sharing the same premise fail, stop and test the premise directly.

*Done when every required check and real-artifact verification passes on the current working tree, with recorded command evidence.*
