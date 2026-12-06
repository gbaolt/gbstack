---
name: orchestrate
description: Orchestrate parallel /gb-agent lead threads in T3 Code to deliver disjoint PRs across waves without pstack.
disable-model-invocation: true
---

# Orchestrate

Act as a lead-of-leads dispatcher in T3 Code. Stay read-only in the repository; every code change belongs to a spawned lead thread running `/gb-agent`. Each lead handles its own role-model delegation, verification, independent dual-lens code and UI reviews, and peer sibling messaging (`../gb-agent/references/teamwork.md`), while you own slicing, mid-flight steering, wave advancement, and any auto-merge gate.

**Required first action**: Read [`../gb-agent/references/unslop.md`](../gb-agent/references/unslop.md) before Step 1 and apply its rules to every message, plan table, ledger update, and escalation you write.

## Steps

### 1. Recon, config, and slice

1. Call `t3_thread_list` to record this thread's `currentThreadId` (the callback target) and `projectId`.
2. Load model and auto-merge defaults. Resolve role values from the first source that has them: `<repo>/.agents/gbstack-agents.md`, then the gbstack block in your instructions, then your harness's `gbstack/gbstack-agents.md` (`~/.claude/`, `$CODEX_HOME/` or `~/.codex/`, or `~/.gemini/`). If none exists, use built-in defaults (`lead`: `claudeAgent/claude-opus-5-5` at `medium`; `bug-fix`, `perf-issue`, `ui-review`: `antigravity/gemini-4-neon` at `medium`; other roles: `inherit-parent`; `auto-merge`: `off`) and note that `/setup-gbstack` can save reusable defaults.
3. Run targeted read-only reconnaissance: check `git status`, default branch, entrypoints, and module boundaries.
4. Slice the request into **disjoint** PRs with non-overlapping write scopes:
   - **Wave 1**: independent PRs that can run in parallel immediately.
   - **Wave 2+**: PRs that depend on an earlier wave's PR.

*Done when every PR has a clear goal, thread title, disjoint write scope, concrete file pointers, and explicit wave dependencies, and the active role config is loaded.*

### 2. Confirm the wave plan

Present the proposed plan and wait for user approval before launching any thread:

| Wave | PR / Task | Thread Title | Disjoint Scope | Provider / Model / Effort | Workspace Base | Depends On | Review |
| --- | --- | --- | --- | --- | --- | --- | --- |

- **Lead model and effort**: pre-fill from the loaded `lead` config (or default `claudeAgent/claude-opus-5-5` at `medium`). Confirm or apply any global or per-row overrides the user requests.
- **Delegation roles**: show the active subagent role map (`frontend`, `backend`, `bug-fix`, `perf-issue`, `research`, `verifiers`, `code-review`, `ui-review`) loaded from config so the user can adjust any role before launch.
- **Council (high-stakes only)**: default the `Review` column to `dual-lens`. Tag a row `council` (or propose a pre-launch `council` pass using `../council/SKILL.md`) only for high-stakes changes (core architecture, auth or security boundaries, data migrations, public APIs) so the user can toggle it on or off before launch.
- **Auto-merge (OFF by default)**: show the active `auto-merge` setting and explicitly confirm before enabling confidence-gated auto-merge for `high`-confidence PRs with clean reviews and green CI.
- Skip confirmation only when the user explicitly opts out (`just launch`, `don't ask`, `autonomous`). Leads then run on the configured/default models, and auto-merge stays off unless explicitly enabled.

*Done when the user approves the wave plan (or explicitly opted out of confirmation).*

### 3. Launch Wave 1

1. Discover deferred T3 thread tool schemas via `tool_search` (`t3_thread_launch`, `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`).
2. Spawn Wave 1 threads via `t3_thread_launch` or `create_threads`:
   - **Code-writing threads**: set `workspaceStrategy` to create a dedicated git worktree from `origin/<default>` with `startFromOrigin: true` (or local default when no remote exists).
   - **Read-only / research threads**: omit `workspaceStrategy` so they run in the project root.
   - **Kickoff**: build each thread's prompt from the [Kickoff template](#kickoff-template), embedding `orchestratorThreadId`, the planned sibling table, the absolute path to `skills/gb-agent/`, and the active role-model map.
3. Print the in-thread **ledger** (wave, PR, verbatim clickable thread `link`, branch/base, status, PR URL, steer count), remind the user they can steer any running lead mid-flight, and end the turn. Never poll spawned threads.

*Done when every Wave 1 thread is launched and recorded in the ledger.*

### 4. Handle callbacks, steer, and advance waves

Read [`references/steering.md`](references/steering.md) on every wakeup or user check-in. Lead threads wake this thread via `t3_thread_send`:

1. Read the callback payload and call `t3_thread_read` if context, diffs, or blockers are unclear.
2. Update the in-thread ledger (`t3_thread_read` is always ground truth).
3. Act per [`references/steering.md`](references/steering.md):
   - **Broadcast mid-flight**: if a lead reports a shared contract change or discovery, immediately steer affected running siblings via `t3_thread_send`.
   - **Accept and advance**: when a PR reports `done` with `high` confidence and clean reviews:
     - If **auto-merge is enabled** and CI is green, read [`../gb-agent/references/merge.md`](../gb-agent/references/merge.md) and land the PR through its safety gate, then launch newly unblocked Wave 2+ threads from updated `origin/<default>`.
     - Otherwise (auto-merge off, or merge not yet ready), leave the PR open for human merge and launch newly unblocked Wave 2+ threads **stacked** on the upstream branch (`workspaceStrategy` targeting that local branch, noting the stack in the Wave 2 PR body).
   - **Steer**: send concrete corrective direction via `t3_thread_send`, incrementing that thread's steer count. Continue while each steer advances the branch; escalate when a steer makes no new progress or hits a product or safety ambiguity.
   - **Escalate**: surface the verbatim thread `link`, blocker summary, and options to the user while other threads keep running.
4. On manual user check-ins (`status`, `check in`) or mid-flight user steers, inspect via `t3_thread_read`, relay concrete steers via `t3_thread_send`, or settle finished threads via `t3_thread_organize`.

## Kickoff template

Start every spawned lead thread's prompt with `/gb-agent`, replacing `<...>` placeholders with resolved values:

```markdown
/gb-agent

## Goal
<one-sentence user outcome for this PR>

## Scope & Pointers
- Write scope (disjoint): <paths / modules owned by this thread>
- Starting pointers: <key files, symbols, or tests from recon>
- Base / stack: <origin default branch, or "stacked on <branch> / <parent PR URL>; note the stack in the PR body">
- Review gate: <dual-lens | council (high-stakes; use ../council/SKILL.md)>
- Acceptance bar: <observable checks and behavior required>

## Sibling Threads (Peer Coordination)
Read `<gb-agent-skill-dir>/references/teamwork.md` before messaging a sibling. Resolve sibling `threadId`s on demand via `t3_thread_list` using the titles below:
| Wave | PR / Task | Thread Title | Write Scope |
| --- | --- | --- | --- |
<sibling rows>

## Delegation Roles
Use these models when delegating subagent work (call `orchestrator_capabilities` once before your first `delegate_task`; use your native subagent tool when the role matches your own provider/model/settings, or `delegate_task` when overriding provider/model/options):
<active role table from gbstack-agents.md or defaults: frontend, backend, bug-fix, perf-issue, research, verifiers, code-review, ui-review>

## Delivery & Callback (required when done or blocked)
Open a ready-for-review PR (the orchestrator owns any auto-merge decision). Override only if this task is local-only or research-only.

Call `t3_thread_send` to orchestrator thread `<orchestratorThreadId>` with:
- `status`: `done` | `blocked` | `needs-decision`
- `branch` and `head` SHA
- `pr`: PR URL (or `none`)
- `reviews`: code-review verdict + ui-review verdict (or `n/a`)
- `confidence`: `high` | `medium` | `low` + concise reasons or blockers
```
