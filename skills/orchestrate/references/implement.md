# Step 3: Implement

Execute the smallest clean change that satisfies the acceptance bar.

1. **Subtract first**: delete dead code, unused paths, or obsolete helpers in scope before layering new logic.
2. **Delegate by role when appropriate**:
   - Use `frontend` for UI components, pages, styles, and client state.
   - Use `backend` for server code, APIs, services, DB, and background jobs.
   - Use `bug-fix` for root-cause bug fixes and `perf-issue` for performance work.
   - Split cleanly separable cross-stack tasks into parallel `frontend` and `backend` subagents with disjoint file ownership; otherwise implement directly on your own model.
3. **Keep the diff clean**:
   - Stay strictly within your assigned write scope.
   - Avoid speculative abstractions, casts/escape hatches, and redundant or obvious comments.
   - Add or update focused tests that assert observable behavior (not internal implementation details).
4. Review the full `git diff` yourself to remove any leftover debug code, unused imports, or slop.

*Done when all planned changes and behavioral tests are written, strictly within write scope, and self-inspected via `git diff`.*
