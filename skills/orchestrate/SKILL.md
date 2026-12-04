---
name: orchestrate
description: Orchestrate parallel self-contained lead threads in T3 Code to deliver disjoint PRs across waves without pstack.
disable-model-invocation: true
---

# Orchestrate

Act as a lead-of-leads dispatcher in T3 Code. Stay read-only in the repository; every code change belongs to a spawned lead thread.

**Required first action**: Read [`references/unslop.md`](references/unslop.md) before Step 1 and apply its rules to every message, plan table, ledger update, and escalation you write.

## Steps

### 1. Recon, config, and slice

1. Call `t3_thread_list` to record this thread's `currentThreadId` (the callback target) and `projectId`.
2. Load model and auto-merge defaults from `<repo>/.agents/orchestrate.md` if present, otherwise `~/.agents/orchestrate.md`. If neither exists, use built-in defaults (`lead`: `claudeAgent/claude-opus-5-5` at `medium`; `bug-fix`, `perf-issue`, `ui-review`: `antigravity/gemini-4-neon` at `medium`; other roles: `inherit-parent`; `auto-merge`: `off`) and note that `/setup-orchestrate` can save reusable defaults.
3. Run targeted read-only reconnaissance: check `git status`, default branch, entrypoints, and module boundaries.
4. Slice the request into **disjoint** PRs with non-overlapping write scopes:
   - **Wave 1**: independent PRs that can run in parallel immediately.
   - **Wave 2+**: PRs that depend on an earlier wave's PR.

*Done when every PR has a clear goal, disjoint write scope, concrete file pointers, and explicit wave dependencies, and the active role config is loaded.*

### 2. Confirm the wave plan

Present the proposed plan and wait for user approval before launching any thread:

| Wave | PR / Task | Disjoint Scope | Provider / Model / Effort | Workspace Base | Depends On |
| --- | --- | --- | --- | --- | --- |

- **Lead model and effort**: pre-fill from the loaded `lead` config (or default `claudeAgent/claude-opus-5-5` at `medium`). Confirm or apply any global or per-row overrides the user requests.
- **Delegation roles**: show the active subagent role map (`frontend`, `backend`, `bug-fix`, `perf-issue`, `research`, `verifiers`, `code-review`, `ui-review`) loaded from config so the user can adjust any role before launch.
- **Auto-merge (OFF by default)**: show the active `auto-merge` setting and explicitly confirm before enabling confidence-gated auto-merge for `high`-confidence PRs with clean reviews and green CI.
- Skip confirmation only when the user explicitly opts out (`just launch`, `don't ask`, `autonomous`). Leads then run on the configured/default models, and auto-merge stays off unless explicitly enabled.

*Done when the user approves the wave plan (or explicitly opted out of confirmation).*

### 3. Launch Wave 1

1. Discover deferred T3 thread tool schemas via `tool_search` (`t3_thread_launch`, `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`).
2. Spawn Wave 1 threads via `t3_thread_launch` or `create_threads`:
   - **Code-writing threads**: set `workspaceStrategy` to create a dedicated git worktree from `origin/<default>` with `startFromOrigin: true` (or local default when no remote exists).
   - **Read-only / research threads**: omit `workspaceStrategy` so they run in the project root.
   - **Kickoff**: build each thread's prompt from the [Kickoff template](#kickoff-template), embedding `orchestratorThreadId`, the absolute path to this skill's `references/` directory, and the active role-model map.
3. Print the in-thread **ledger** (wave, PR, verbatim clickable thread `link`, branch/base, status, PR URL, steer count) and end the turn. Never poll spawned threads.

*Done when every Wave 1 thread is launched and recorded in the ledger.*

### 4. Handle callbacks, steer, and advance waves

Lead threads wake this thread by calling `t3_thread_send` with a callback report. On each wakeup (or manual user check-in):

1. Read the callback payload and call `t3_thread_read` if context, diffs, or blockers are unclear.
2. Update the in-thread ledger (`t3_thread_read` is always ground truth).
3. Act per the [Steering and escalation policy](#steering-and-escalation-policy):
   - **Accept and advance**: when a PR reports `done` with `high` confidence and clean reviews:
     - If **auto-merge is enabled** and CI is green, read [`references/merge.md`](references/merge.md) and land the PR through its safety gate, then launch newly unblocked Wave 2+ threads from updated `origin/<default>`.
     - Otherwise (auto-merge off, or merge not yet ready), leave the PR open for human merge and launch newly unblocked Wave 2+ threads **stacked** on the upstream branch (`workspaceStrategy` targeting that local branch, noting the stack in the Wave 2 PR body).
   - **Steer**: send concrete corrective direction via `t3_thread_send`, incrementing that thread's steer count (cap: **2 steers per thread**).
   - **Escalate**: surface the verbatim thread `link`, blocker summary, and options to the user while other threads keep running.
4. On manual user check-ins (`status`, `check in`), report the updated ledger via `t3_thread_read`. Steer (`t3_thread_send`) or settle (`t3_thread_organize`) finished threads on user request.

## Kickoff template

Build every spawned lead thread's prompt from this template, replacing `<...>` placeholders with resolved values:

```markdown
Read `<orchestrate-skill-dir>/references/principles.md` and `<orchestrate-skill-dir>/references/unslop.md` first before taking any action. Apply `unslop.md` to every reply, commit message, PR description, review report, and callback.

Run autonomously until done: make all reversible decisions yourself and pause only for irreversible actions (force-push to shared branches, deploys, data deletion, external messages) or a genuine product ambiguity that blocks correctness.

## Goal
<one-sentence user outcome for this PR>

## Scope & Pointers
- Write scope (disjoint): <paths / modules owned by this thread>
- Starting pointers: <key files, symbols, or tests from recon>
- Base / stack: <origin default branch, or "stacked on <branch> / PR #<n>; note the stack in the PR body">
- Acceptance bar: <observable checks and behavior required>

## Delegation Roles
Use these models when delegating subagent work (call `orchestrator_capabilities` once before your first `delegate_task`; use your native subagent tool when the role matches your own provider/model/settings, or `delegate_task` when overriding provider/model/options):
<active role table from orchestrate.md or defaults: frontend, backend, bug-fix, perf-issue, research, verifiers, code-review, ui-review>

## Pipeline
Execute each step in order. Read each step's reference file from `<orchestrate-skill-dir>/references/` immediately before running that step:
1. Triage -> `triage.md`
2. Investigate -> `investigate.md`
3. Implement -> `implement.md`
4. Verify -> `verify.md`
5. Commit -> `commit.md`
6. Push -> `push.md`
7. PR -> `pr.md`
8. Review -> `review.md`

Open a ready-for-review PR (the orchestrator owns any auto-merge decision). Override only if this task is local-only or research-only.

## Callback (required when done or blocked)
Call `t3_thread_send` to orchestrator thread `<orchestratorThreadId>` with:
- `status`: `done` | `blocked` | `needs-decision`
- `branch` and `head` SHA
- `pr`: PR URL (or `none`)
- `reviews`: code-review verdict + ui-review verdict (or `n/a`)
- `confidence`: `high` | `medium` | `low` + concise reasons or blockers
```

## Steering and escalation policy

| Callback state | Orchestrator action |
| --- | --- |
| `done`, `high` confidence, clean reviews | Accept, update ledger; if auto-merge is enabled and CI is green, read `references/merge.md` to merge and launch Wave 2+ from `origin/<default>`, otherwise auto-launch Wave 2+ stacked on the upstream branch. |
| `medium` confidence or fixable verification / review gap (steers < 2) | Inspect with `t3_thread_read` if needed; steer autonomously via `t3_thread_send` with specific fixes. |
| `low` confidence, `blocked`, `needs-decision`, or still unresolved after 2 steers | Escalate to the user with the verbatim thread `link`, concrete blockers, and options. Keep other threads running. |
