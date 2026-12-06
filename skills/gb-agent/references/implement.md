# Step 3: Implement

Make the smallest clean change that meets the acceptance bar.

1. **Shape, then subtract**: name the data shape (`data-shape-first`) and delete dead code in scope (`smallest-change`) before you add logic.
2. **Decide whether to delegate.** Implement a small change yourself. Delegate when the work is large enough to repay a subagent's brief: it splits into parts with disjoint files that can run in parallel, or reading and editing it would fill your context. When the whole task is fewer bytes over the wire, escalate with a recommendation to run `/neon-performance-tuning` instead. When you delegate:
   - Use `frontend` for UI components, pages, styles, and client state.
   - Use `backend` for server code, APIs, services, DB, and background jobs.
   - Use `bug-fix` for root-cause bug fixes and `perf-issue` for performance work.
   - Split separable cross-stack work into parallel `frontend` and `backend` subagents with disjoint write scopes.
   - Spawn each one as a gb-agent subagent, as `SKILL.md` describes. After every subagent reports, run Verify on the combined change yourself.
3. **Stay in scope**: edit only files inside your assigned write scope. Add or update tests per `test-observable-behavior`.
4. Read your full `git diff` and remove debug code, unused imports, and comments that restate the code.

*Done when all planned changes and behavioral tests are written, strictly within write scope, and self-inspected via `git diff`.*
