# Step 3: Implement

1. **Shape, then subtract.** Lock data shapes (`data-shape-first`) and delete dead code in scope (`smallest-change`) before adding logic.
2. **Choose who implements.** Keep cohesive work with one lead at any tier. File count alone is not a reason to delegate. Never delegate Tier 1 or `Sub-delegation: off` tasks. Otherwise, delegate in these two cases:
	- Two or more slices have disjoint write scopes and locked contracts, so their edits can run at the same time.
	- A specialist role adds expertise that the slice needs. Examples are `frontend`, `backend`, `bug-fix`, and `perf-issue`.
3. **Keep judgment on frontier models.** Follow the frontier list in [`plan.md`](plan.md#4-check-repository-guardrails-before-tagging-worker). Give a worker only a slice that follows an existing pattern and that lint or tests can check.
4. **Brief each worker.** Copy the fields of an approved detailed plan into the brief instead of planning again. Use [`worker.md`](worker.md) for `frontend`, `backend`, and `implementer`, and the autonomous brief for `bug-fix` and `perf-issue`. Add these fields to every brief:
	- `Invariants` holds the entries from the [routing record](triage.md#write-the-routing-record) that the slice can break.
	- `Verify commands` holds the focused checks that the worker owns, in the form that [`plan.md`](plan.md#3-plan-the-checks) defines. Never assign an integration check, a formal check, or the production build.
5. **Integrate the work.** Read every worker diff. On `status: spec-mismatch`, inspect the cited `file:line`, fix the spec or the contract, and then repair or start the worker again. If the mismatch adds a caller, a contract, or a risk, update the routing record first. Run the integration checks and the production build yourself in Verify.
6. **Accept a worker check only while it is fresh.** Compute the digest of the same input paths in the integrated checkout. Accept a `pass` if the digest and the command match. If they differ, or if `inputDigest` is null, run the check again.
7. **Stay in scope.** Edit only `Write scope`, add behavioral tests (`test-observable-behavior`), and self-inspect `git diff` to remove debug code, unused imports, and restating comments. Add a test for each planned check that does not exist yet.

## Record a formal result

The JSON output of a formal check has more fields than the recorder accepts. When you record the result with `scripts/workflow/record.mjs`, map the fields as follows:

- Copy `checkId`, `owner`, `revision`, `command`, `outcome`, and `evidencePath` into the `check` object.
- Add the prefix `sha256:` to `inputDigest` if it is missing. If the digest is null, the recorder cannot store the check. Fix the cause and run the check again.
- Put `reason` on the run event, not in the `check` object. Shorten it to one line of at most 300 characters.
- Leave out `method`. The coverage record in `coverage.json` holds it.

The recorder is optional. Without it, keep the JSON output with your evidence.
