# How gb-agent chooses a workflow

The entry skill gives `/gb-agent` two ways to complete a coding request. The quick path handles a small local change that the lead can demonstrate directly. The full path handles uncertainty, independent review, and publication.

For example, you ask the agent to fix a page label that shows "Page 0" on the first page. The lead reproduces the bug in the app, fixes the label, and repeats the same action. It checks the next page too, runs the relevant tests, and leaves the edit in your checkout. If you later ask for a pull request, the lead reviews the complete diff and runs the full delivery checks before pushing.

## What determines the work

The [entry skill](../../skills/gb-agent/SKILL.md) makes three decisions separately.

| Decision | Question | Effect |
| --- | --- | --- |
| Complexity | Does a known pattern solve the whole task? | Sets planning depth and whether to delegate implementation. |
| Risk | What could break, and who depends on it? | Sets the minimum checks and review. |
| Delivery | Where did you ask the agent to leave the change? | Determines whether to edit, commit, push, or open a pull request. |

The existing tiers still describe complexity. A small feature qualifies for Tier 1 when it repeats an established pattern and all callers are known. A one-line change to a permission check also fits Tier 1, but the access risk requires the full path.

## How the lead selects a path

The lead first checks the request, workspace, affected code, callers, and applicable project rules. It records the intended behavior and the reason for its choice in one sentence. It resolves models only when a step needs another agent.

The quick path requires all of the following conditions.

- The lead owns one local change with a clear expected result. No design choice remains open.
- The change meets Tier 1 criteria. No [risk category](../../skills/gb-agent/references/triage.md#assess-the-risk) applies. For this check, a one-off header, sidebar, or layout is not shared UI, even if it appears on many pages. Design tokens, global styles, and components that several features reuse are.
- The change stays below the [live UI review threshold](../../skills/gb-review/SKILL.md#5-run-the-ui-reviewer-when-the-change-crosses-the-ui-bar).
- No formal check applies to the changed code or affected dependencies. No proof is required.
- For a behavior change, the lead can exercise the affected behavior directly. For a bug, the reproduction isolates one cause in one subsystem.
- The request and repository rules allow local work without independent review.

The quick path has no file or line limit. The lead makes the smallest change that meets the request and judges the scope by what the change affects. A fixed limit would send a simple fix to the full path because it touches several files or adds a thorough test. The [publication review rules](../../skills/gb-agent/references/triage.md#select-the-review-gate) still count files and lines.

The lead checks eligibility again against the actual diff, including new files. Unknown risk, callers, or coverage require the full path. The word "quick" expresses a preference. It cannot override a required check.

## What Focused Verify proves

The lead edits the code directly and runs **Focused Verify**. For a bug, evidence starts before the first edit. The lead uses the project's `.agents/skills/verify/SKILL.md` when available. Otherwise, it exercises the actual UI, CLI, API, or other affected runtime.

| Change | Evidence for local completion |
| --- | --- |
| Bug fix | The same steps fail before the edit and pass afterward on the original surface under the same relevant settings. The lead adds a regression test when a focused test is practical. |
| Small feature | The lead exercises the real user path, confirms the observable result, and tests the new behavior. |
| UI change | The lead also captures each affected state and records the screenshot paths. For a header, sidebar, or layout that appears on several pages, it checks at least two of them. |
| Wording that no code reads | The lead inspects the rendered or source text as appropriate and runs relevant document checks. |

For code changes, the lead also runs targeted tests and applicable static checks for the affected package. It inspects the complete task diff for unintended changes. A passing unit test alone cannot establish that a user can complete the task.

The final reply gives the observed result, the checks run, and the location of the change. It identifies any omitted suite or independent review. If the lead could exercise only a mock or a different screen, it reports the gap and escalates.

The quick path omits the implementation spec, worker delegation, candidate snapshot, check manifest, lane scheduling, and delivery gate. No independent reviewer signs off on the local edit. This saves coordination time but can leave cross-package regressions undiscovered until full verification.

## Where the work stops

Solo coding requests default to uncommitted local edits. A request for more rigor changes the checks without granting permission to publish.

| Request | Execution and stopping point |
| --- | --- |
| "Fix the page label" | Use the quick path if eligible. Leave the edits in the checkout. |
| "Fix it and commit" | Commit only the requested files locally. If a hook changes the content, repeat the affected checks on the committed result. |
| "Fix this thoroughly" | Use the full path. Leave the edits uncommitted. |
| "Fix it locally with independent review" | Use the full path on a frozen working tree. Leave the edits uncommitted. |
| "Commit and push" | Run the full delivery gate before pushing. Stop at the remote branch. |
| "Open a PR" | Run the full path through publication. Leave merging to the existing merge policy. |

An explicit delivery instruction from a parent still applies. PR leads in `/orchestrate` and `/teamwork` use the full path. A worker that owns only implementation and focused checks returns its findings to the lead. Planning, research, and read-only review keep their existing boundaries.

## When the quick path ends

A failed fix or check does not end the quick path by itself, because a mistake in a small change does not make the change larger or riskier. The lead finds the cause, corrects the edit, and repeats the check.

The lead switches to the full path when a condition stops holding, the cause of a failure stays unknown, or a required result is inconclusive. A later request to push or open a PR also triggers the full path. Escalation never expands permission to commit or publish.

For example, the page label fix becomes a full task if the lead discovers that the same value controls the API request offset. The original reproduction still matters. The lead traces the API callers and checks the contract before continuing. The task stays on the full path even if the final patch is one line.

The lead preserves the edits and evidence. It repeats only the investigation that the new information invalidates. Earlier checks qualify for reuse only under the [existing input rules](../../skills/gb-agent/references/verify.md#reuse-a-worker-result). A quick report alone cannot satisfy the delivery gate.

For an isolated PR, the lead commits locally and runs verification and independent review together on the same candidate. The actual diff sets the minimum review gate. Integrated checks still run. The lead [confirms the committed result](../../skills/gb-agent/references/pr.md#1-confirm-the-commit) before it pushes the completed change. Draft PRs follow the same rule.

If the original behavior remains inaccessible, the lead reports the task as blocked. Switching paths cannot turn missing evidence into a pass.

## Where the rules belong

The [entry skill](../../skills/gb-agent/SKILL.md) owns delivery intent and the initial choice. The [quick path](../../skills/gb-agent/references/quick.md) contains the local procedure and Focused Verify. The lead loads the full workflow references only when the task requires them. The design adds no command, model role, or configuration key.

The [workflow records](../benchmarks/workflow-records.md) distinguish local work from time spent waiting for CI. A faster local edit says nothing about time to merge.
