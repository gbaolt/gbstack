# Step 3: Implement

1. **Shape, then subtract.** Lock data shapes (`data-shape-first`) and delete dead code in scope (`smallest-change`) before adding logic.
2. **Choose who implements.** Keep cohesive work on the lead at any tier. File count alone does not justify delegation. Never delegate a Tier 1 task or a task with `Sub-delegation: off`. Do not delegate a small slice when its files are already in context, or when the brief rivals the edit. Delegate to `frontend`, `backend`, `implementer`, `bug-fix`, or `perf-issue` only when the slice justifies a cold start:
	- Two or more substantial slices have disjoint write scopes and locked contracts, so they can run in parallel.
	- One heavy slice has multi-file work or repeated test loops, so a worker protects the lead context.
3. **Keep design judgment on frontier models.** Follow the frontier list in [`plan.md`](plan.md#4-check-repository-guardrails-before-tagging-worker). After the lead locks the contract and spec, you may delegate a substantial slice when lint and tests verify it.
4. **Brief each worker.** Copy the fields of an approved detailed plan into the brief instead of planning again. Use [`worker.md`](worker.md) for `frontend`, `backend`, and `implementer`, and the autonomous brief for `bug-fix` and `perf-issue`. Add these fields to every brief:
	- `Invariants` holds the entries from the [routing record](triage.md#write-the-routing-record) that the slice can break.
	- `Verify commands` holds the focused checks that the worker owns, in the form that [`plan.md`](plan.md#3-plan-the-checks) defines. That section also lists the checks that stay with you.
5. **Integrate the work.** Read every worker diff. On `status: spec-mismatch`, inspect the cited `file:line`, fix the spec or the contract, and then repair or start the worker again. If the mismatch adds a caller, a contract, or a risk, update the routing record first. Run the checks that stay with you in Verify.
6. **Accept a worker check only while it is fresh.** Compute the digest of the same input paths in the integrated checkout with [the digest command](worker.md#record-each-check). Accept a `pass` if the digest and the command match. If they differ, or if `inputDigest` is null, run the check again. If you record the result, pass `reason` to `record.mjs end` as `--reason`. The recorder rejects it inside the check object.
7. **Stay in scope.** Edit only `Write scope`, add behavioral tests (`test-observable-behavior`), and self-inspect `git diff` to remove debug code, unused imports, and restating comments. Add a test for each planned check that does not exist yet.

## Brief templates

**Locked-spec worker brief (default for Tier 2 and Tier 3 slices):**

```text
Read <abs path to references/worker.md> and work as a locked-spec worker.
Read-only pointers: <2 to 5 file:line anchors and reusable helpers>
Locked contract: <exact types, signatures, or payloads not to alter>
Invariants: <what must remain true, what happens if it fails, and the source of each promise>
Edit plan and Write scope: <ordered files and exact behavior per file>
Non-goals and bans: <untouched areas; no as any, @ts-ignore, skipped tests, or scope creep>
Required test assertions: <concrete observable behaviors and edge cases>
Verify commands: <for each check: checkId, owner, exact quiet command, input paths with the lockfile, and pass criteria>
Report target: <thread ID or "your final message">
```

**Autonomous brief (only when delegating investigation too, such as `bug-fix` or `perf-issue`):**

```text
Read <abs path to ../SKILL.md> and work as a spawned gb-agent.
Task: <outcome> | Write scope: <paths> | Acceptance bar: <checks>
Steps you own: <Triage through Verify, unless granting more> | Report target: <thread ID or "your final message">
```
