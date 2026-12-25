---
name: orchestrate-poteto
description: Orchestrate parallel /poteto-mode lead threads in T3 Code using pstack playbooks and $thermos to deliver disjoint PRs across waves.
disable-model-invocation: true
---

# Orchestrate (Poteto)

Act as a lead-of-leads dispatcher in T3 Code. Stay read-only in the repository; every code change belongs to a spawned lead thread running `/poteto-mode`.

**Required first action**: Read [`../gb-agent/references/unslop.md`](../gb-agent/references/unslop.md) only if the gbstack writing rules are not already loaded in your instructions, and apply its rules to every message, plan table, ledger update, and escalation you write.

## Steps

### 1. Recon and slice

1. Call `t3_thread_list` to record this thread's `currentThreadId` (the callback target) and `projectId`.
2. Run targeted read-only reconnaissance: check `git status`, default branch, entrypoints, and module boundaries.
3. Slice the request into **disjoint** PRs with non-overlapping write scopes:
   - **Wave 1**: independent PRs that can run in parallel immediately.
   - **Wave 2+**: PRs that depend on an earlier wave's PR.

*Done when every PR has a clear goal, thread title, disjoint write scope, concrete file pointers, and explicit wave dependencies.*

### 2. Confirm the wave plan

Present the proposed plan and wait for user approval before launching any thread:

| Wave | PR / Task | Thread Title | Disjoint Scope | Provider / Model / Effort | Workspace Base | Depends On |
| --- | --- | --- | --- | --- | --- | --- |

- **Lead model and effort**: ask the user which model and reasoning effort the lead threads run on, defaulting to Claude Opus 5.5 (`claude-opus-5-5`) at `medium`. Apply the answer to every lead, except threads the user overrides individually in the table.
- **Auto-merge (OFF by default)**: explicitly ask whether to enable confidence-gated auto-merge for `high`-confidence PRs with clean reviews and green CI. Keep it off unless the user opts in.
- Skip confirmation only when the user explicitly opts out (`just launch`, `don't ask`, `autonomous`). Leads then run on the default model and effort (or the one the user named), and auto-merge stays off unless explicitly enabled.

### 3. Launch Wave 1

1. Discover any deferred T3 thread tool schemas via `tool_search` (`t3_thread_launch`, `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`).
2. Spawn Wave 1 threads via `t3_thread_launch` or `create_threads`:
   - **Code-writing threads**: set `workspaceStrategy` to create a dedicated git worktree from `origin/<default>` with `startFromOrigin: true` (or local default when no remote exists).
   - **Read-only / research threads**: omit `workspaceStrategy` so they run in the project root.
   - **Kickoff**: build each thread's prompt from the [Kickoff template](#kickoff-template), embedding `orchestratorThreadId`, the planned sibling table, and the absolute paths to `../gb-agent/` and `../gb-review/`.
3. Print the in-thread **ledger** (wave, PR, verbatim clickable thread `link`, branch/base, status, PR URL, steer count), remind the user they can steer any running lead mid-flight, and end the turn. Never poll spawned threads.

### 4. Handle callbacks, steer, and advance waves

Read [`../orchestrate/references/steering.md`](../orchestrate/references/steering.md) on every wakeup or user check-in. Lead threads wake this thread via `t3_thread_send`:

1. Read the callback payload and call `t3_thread_read` if context, diffs, or blockers are unclear.
2. Update the in-thread ledger (`t3_thread_read` is always ground truth).
3. Act per [`../orchestrate/references/steering.md`](../orchestrate/references/steering.md):
   - **Broadcast mid-flight**: if a lead reports a shared contract change or discovery, immediately steer affected running siblings via `t3_thread_send`.
   - **Accept and advance**: when a Wave 1 PR reports `done` with `high` confidence and clean reviews:
     - If **auto-merge is enabled** and CI is green, merge the PR through [`../gb-agent/references/merge.md`](../gb-agent/references/merge.md) and launch newly unblocked Wave 2+ threads from updated `origin/<default>`.
     - Otherwise (auto-merge off, or merge not yet ready), leave the PR open for human merge and launch newly unblocked Wave 2+ threads **stacked** on the upstream Wave 1 branch (`workspaceStrategy` targeting that local branch, noting the stack in the Wave 2 PR body).
   - **Steer**: send concrete corrective direction via `t3_thread_send`, incrementing that thread's steer count. Continue while each steer advances the branch; escalate when a steer makes no new progress or hits a product or safety ambiguity.
   - **Escalate**: surface the verbatim thread `link`, blocker summary, and options to the user while other threads keep running.
4. On manual user check-ins (`status`, `check in`) or mid-flight user steers, inspect via `t3_thread_read`, relay concrete steers via `t3_thread_send`, or settle finished threads via `t3_thread_organize`.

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
- Base / stack: <origin default branch, or "stacked on <branch> / <parent PR URL>; note the stack in the PR body">
- Acceptance bar: <observable checks and behavior required>

## Sibling Threads (Peer Coordination)
Read `<gb-agent-skill-dir>/references/teamwork.md` before messaging a sibling. This coordinator keeps no dependency ledger, so send contract facts and changes as prose. Resolve sibling `threadId`s on demand via `t3_thread_list` using the titles below:
| Wave | PR / Task | Thread Title | Write Scope |
| --- | --- | --- | --- |
<sibling rows>

## Pipeline
Execute each step following its pstack playbook:
Triage -> Investigate -> Implement -> Verify and Review -> Commit -> Push -> PR

- **Candidate**: after Implement, run `node <gb-review-skill-dir>/scripts/candidate.mjs freeze` and keep its `tree`. Run Verify and Review at the same time on that tree, and do not edit the checkout until both end. Give each reviewer the base commit, the `tree`, and the command `git diff <base commit> <tree>`.
- **Before the PR**: run `freeze` again after the last check and review. If the `tree` changed, run the affected checks and reviews again. After the commit, confirm that `git rev-parse HEAD^{tree}` prints the same `tree`.
- **Sequential fallback**: if Node.js 22 is not available, or a reviewer cannot read the uncommitted files, replace the two steps above. Run Verify, commit, record the commit SHA, and review that commit. Before you open the PR, confirm that `git rev-parse HEAD` prints the reviewed SHA and that `git status --porcelain` prints nothing. After a fix, run Verify, commit, and review again.
- After Verify and Review pass, open a ready-for-review PR (never auto-merge inside the lead thread; the orchestrator owns any auto-merge decision). Override only if this task is local-only or research-only.
- **Review step**:
  1. Run `$thermos` (delegating both thermo-nuclear reviewers via T3 `delegate_task` using `pstack-models`).
  2. If this PR touches UI (components, pages, styles, layout, motion, interactions), also delegate `/ui-review` via T3 `delegate_task` scoped to the PR's changed UI surfaces and routes (follow `/ui-review`'s reviewer model rule: default `antigravity/gemini-4-neon` at `medium` effort; if unavailable, report `needs-decision` instead of switching models).
  3. Fix all blocking findings from `$thermos` and `/ui-review`, then run the affected checks and reviews again on a new candidate, or on a new commit in the sequential fallback (cap: 2 internal fix rounds; report `blocked` if still unresolved).

## Callback (required when done or blocked)
Call `t3_thread_send` to orchestrator thread `<orchestratorThreadId>` with:
- `status`: `done` | `blocked` | `needs-decision`
- `branch` and `head` SHA
- `pr`: PR URL (or `none`)
- `reviews`: `$thermos` verdict + `/ui-review` verdict (or `n/a`)
- `confidence`: `high` | `medium` | `low` + concise reasons or blockers
```
