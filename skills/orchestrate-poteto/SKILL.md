---
name: orchestrate-poteto
description: Orchestrate parallel /poteto-mode lead threads in T3 Code using pstack playbooks and $thermos to deliver disjoint PRs across waves.
disable-model-invocation: true
---

# Orchestrate (Poteto)

Act as a lead-of-leads dispatcher in T3 Code. Stay read-only in the repository; every code change belongs to a spawned lead thread running `/poteto-mode`.

## Steps

### 1. Recon and slice

1. Call `t3_thread_list` to record this thread's `currentThreadId` (the callback target) and `projectId`.
2. Run targeted read-only reconnaissance: check `git status`, default branch, entrypoints, and module boundaries.
3. Slice the request into **disjoint** PRs with non-overlapping write scopes:
   - **Wave 1**: independent PRs that can run in parallel immediately.
   - **Wave 2+**: PRs that depend on an earlier wave's PR.

*Done when every PR has a clear goal, disjoint write scope, concrete file pointers, and explicit wave dependencies.*

### 2. Confirm the wave plan

Present the proposed plan and wait for user approval before launching any thread:

| Wave | PR / Task | Disjoint Scope | Provider / Model / Effort | Workspace Base | Depends On |
| --- | --- | --- | --- | --- | --- |

- **Lead model and effort**: ask the user which model and reasoning effort the lead threads run on, defaulting to Claude Opus 5.5 (`claude-opus-5-5`) at `medium`. Apply the answer to every lead, except threads the user overrides individually in the table.
- **Auto-merge (OFF by default)**: explicitly ask whether to enable confidence-gated auto-merge for `high`-confidence PRs with clean reviews and green CI. Keep it off unless the user opts in.
- Skip confirmation only when the user explicitly opts out (`just launch`, `don't ask`, `autonomous`). Leads then run on the default model and effort (or the one the user named), and auto-merge stays off unless explicitly enabled.

### 3. Launch Wave 1

1. Discover any deferred T3 thread tool schemas via `tool_search` (`t3_thread_launch`, `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`).
2. Spawn Wave 1 threads via `t3_thread_launch` or `create_threads`:
   - **Code-writing threads**: set `workspaceStrategy` to create a dedicated git worktree from `origin/<default>` with `startFromOrigin: true` (or local default when no remote exists).
   - **Read-only / research threads**: omit `workspaceStrategy` so they run in the project root.
   - **Kickoff**: build each thread's prompt from the [Kickoff template](#kickoff-template), embedding `orchestratorThreadId`.
3. Print the in-thread **ledger** (wave, PR, verbatim clickable thread `link`, branch/base, status, PR URL, steer count) and end the turn. Never poll spawned threads.

### 4. Handle callbacks, steer, and advance waves

Lead threads wake this thread by calling `t3_thread_send` with a callback report. On each wakeup (or manual user check-in):

1. Read the callback payload and call `t3_thread_read` if context, diffs, or blockers are unclear.
2. Update the in-thread ledger (`t3_thread_read` is always ground truth).
3. Act per the [Steering and escalation policy](#steering-and-escalation-policy):
   - **Accept and advance**: when a Wave 1 PR reports `done` with `high` confidence and clean reviews:
     - If **auto-merge is enabled** and CI is green, merge the PR (following pstack's Shipping playbook) and launch newly unblocked Wave 2+ threads from updated `origin/<default>`.
     - Otherwise (auto-merge off, or merge not yet ready), leave the PR open for human merge and launch newly unblocked Wave 2+ threads **stacked** on the upstream Wave 1 branch (`workspaceStrategy` targeting that local branch, noting the stack in the Wave 2 PR body).
   - **Steer**: send concrete corrective direction via `t3_thread_send`, incrementing that thread's steer count (cap: **2 steers per thread**).
   - **Escalate**: surface the verbatim thread `link`, blocker summary, and options to the user while other threads keep running.
4. On manual user check-ins (`status`, `check in`), report the updated ledger via `t3_thread_read`. Steer (`t3_thread_send`) or settle (`t3_thread_organize`) finished threads on user request.

## Kickoff template

Start every spawned lead thread's prompt with `/poteto-mode` and include these fields:

```markdown
/poteto-mode

Run autonomously until done: make all reversible decisions yourself and pause only for irreversible actions (force-push to shared branches, deploys, data deletion, external messages) or a genuine product ambiguity that blocks correctness.

## Goal
<one-sentence user outcome for this PR>

## Scope & Pointers
- Write scope (disjoint): <paths / modules owned by this thread>
- Starting pointers: <key files, symbols, or tests from recon>
- Base / stack: <origin default branch, or "stacked on <branch> / PR #<n>; note the stack in the PR body">
- Acceptance bar: <observable checks and behavior required>

## Pipeline
Execute each step following its pstack playbook:
Triage -> Investigate -> Implement -> Verify -> Commit -> Push -> PR -> Review

- Open a ready-for-review PR (never auto-merge inside the lead thread — the orchestrator owns any auto-merge decision). Override only if this task is local-only or research-only.
- **Review step**:
  1. Run `$thermos` (delegating both thermo-nuclear reviewers via T3 `delegate_task` using `pstack-models`).
  2. If this PR touches UI (components, pages, styles, layout, motion, interactions), also delegate `/ui-review` via T3 `delegate_task` scoped to the PR's changed UI surfaces and routes (follow `/ui-review`'s reviewer model rule: default `antigravity/gemini-4-neon` at `medium` effort; if unavailable, report `needs-decision` instead of switching models).
  3. Fix all blocking findings from `$thermos` and `/ui-review`, re-verify, and re-check (cap: 2 internal fix rounds; report `blocked` if still unresolved).

## Callback (required when done or blocked)
Call `t3_thread_send` to orchestrator thread `<orchestratorThreadId>` with:
- `status`: `done` | `blocked` | `needs-decision`
- `branch` and `head` SHA
- `pr`: PR URL (or `none`)
- `reviews`: `$thermos` verdict + `/ui-review` verdict (or `n/a`)
- `confidence`: `high` | `medium` | `low` + concise reasons or blockers
```

## Steering and escalation policy

| Callback state | Orchestrator action |
| --- | --- |
| `done`, `high` confidence, clean reviews | Accept, update ledger; if auto-merge is enabled and CI is green, merge and launch Wave 2+ from `origin/<default>`, otherwise auto-launch Wave 2+ stacked on the upstream branch. |
| `medium` confidence or fixable verification / review gap (steers < 2) | Inspect with `t3_thread_read` if needed; steer autonomously via `t3_thread_send` with specific fixes. |
| `low` confidence, `blocked`, `needs-decision`, or still unresolved after 2 steers | Escalate to the user with the verbatim thread `link`, concrete blockers, and options. Keep other threads running. |
