# Complete a small local change

Keep the work in the lead. Skip the spec, model lookup, delegation, candidate script, manifest, and delivery gate. Use the full path if you cannot establish every condition below.

## Check eligibility

1. Inspect the request, project rules, current edits, target code, and callers. Preserve unrelated work. Require one Tier 1 change with a known pattern, known callers, and no design decision. Exclude publication, required independent review, and requests for a thorough or full workflow.
2. Exclude changes to access, secrets, money, stored data, concurrency, retries, state transitions, contracts, or shared UI. Exclude new screens, routes, sections, component files, and interaction patterns.
3. Check `.agents/skills/*/coverage.json` for affected paths, symbols, and dependencies, including renamed files. Any match, uncertain coverage, or proof requirement takes the full path. Do not start a solver here.
4. Allow at most two implementation files and 100 added plus deleted lines across the task. Count dedicated regression tests toward the line limit only. Include new files. Publication counts every file.
5. Require a way to observe the intended result. For a bug, reproduce the failure before editing. Record the steps, settings, and actual result. Isolate one cause in one subsystem.
6. State the route, reason, and behavior to preserve in one sentence. Make the smallest change that meets the request.

If the caller requests a structured [routing record](triage.md#write-the-routing-record), use Tier 1, `lead`, no risks, and `reviewGate: null`. Set formal coverage to `none` and `not-applicable`. Never pass this record to the full delivery gate.

## Focused Verify

1. Use the project's `.agents/skills/verify/SKILL.md` when available. Follow its setup, evidence, and cleanup rules. Otherwise, exercise the actual UI, CLI, API, or affected runtime directly.
2. For a bug, repeat the same reproduction on the original surface under the same settings. Compare the observed results before and after. Add a focused regression test when practical. Explain any omission.
3. For a feature, exercise the real user path and confirm the observable result. Add or update a test for that behavior. For UI changes, capture each affected state and keep the screenshot paths.
4. Run targeted tests and the applicable lint, type, and other required project checks for the affected scope. Tests or mocks alone cannot establish runtime behavior. For wording that no code reads, inspect the text and run relevant document checks instead.
5. Inspect the complete task diff, including staged and new files. Check scope, hygiene, secrets, callers, coverage, and eligibility again. If you cannot separate the task from concurrent edits, take the full path.
6. Leave edits uncommitted unless the user requested a local commit. For that request, follow [Local commit](pr.md#local-commit) on the task files only. If hooks change the content, reassess eligibility and repeat the affected checks on the committed result.
7. Report the observable result, concise evidence, checks run, and where the change remains. Name skipped suites and state that the local change had no independent review. Stop here.

## Switch to the full path

Switch immediately if a condition fails, the first fix fails, or a required check fails or remains inconclusive. A missing reproduction, wrong runtime, or inaccessible user path also requires escalation. Report the gap. If the full path cannot establish the result, report `blocked`.

Keep the edits, original reproduction, and evidence. Resume [the full path](../SKILL.md#full-path) at triage. Preserve the delivery limit. Never switch back during the task.

For a later push or PR request, assess the complete diff under the full rules. Reuse only [eligible evidence](verify.md#reuse-a-worker-result). Run integrated verification and independent review before publication. A quick report cannot satisfy the delivery gate.
