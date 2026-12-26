---
name: orchestrate-poteto
description: Orchestrate parallel /poteto-mode lead threads in T3 Code using pstack playbooks and $thermos to deliver disjoint PRs across waves.
disable-model-invocation: true
---

# Orchestrate (Poteto)

Act as a lead-of-leads dispatcher in T3 Code. Stay read-only in the repository; every code change belongs to a spawned lead thread running `/poteto-mode`.

**Required first action**: Read [`../gb-agent/references/unslop.md`](../gb-agent/references/unslop.md) only if the gbstack writing rules are not already loaded in your instructions, and apply its rules to every message, plan table, ledger update, and escalation you write.

## Models come from pstack

pstack's model setup, which `/setup-pstack` writes, decides every model in this workflow. Ignore `gbstack-agents.md` and gbstack presets here, even when they are already in your instructions.

1. Use the pstack model rule in your instructions. If it is not there, read `~/.claude/rules/pstack-models.md` in Claude Code or `~/.cursor/rules/pstack-models.mdc` in Cursor. In another harness, look for a pstack rule in its instruction files.
2. If a role has no line, use the default that pstack's `poteto-mode` skill gives for it. If there is no rule at all, do the same and suggest `/setup-pstack` once.
3. Match each value to `orchestrator_capabilities`. An alias such as `opus` means the newest model of that family in the catalog. `inherit-parent` and `auto` mean this thread's own provider and model. If a value sets no effort, use the rule's `default effort`. `session`, or no default, means this thread's effort.
4. If a model is unavailable, tell the user and ask for a replacement. Never switch models silently.
5. Follow any other instruction in the rule, such as asking before a high-effort run.

pstack has no line for two jobs in this workflow, so borrow these:

| Job | pstack line |
| --- | --- |
| Lead threads | `judgment and prose`, because a lead plans, delegates, and reviews |
| `$thermos` and `/ui-review` reviewers | `interrogate reviewers` |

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

- **Lead model and effort**: fill the column from [Models come from pstack](#models-come-from-pstack) and name the pstack line you used. The user can override all leads or a single row.
- **Auto-merge (OFF by default)**: explicitly ask whether to enable confidence-gated auto-merge for `high`-confidence PRs with clean reviews and green CI. Keep it off unless the user opts in.
- Skip confirmation only when the user explicitly opts out (`just launch`, `don't ask`, `autonomous`). Leads then run on the model and effort from pstack (or the one the user named), and auto-merge stays off unless explicitly enabled.

### 3. Launch Wave 1

1. Discover any deferred T3 thread tool schemas via `tool_search` (`t3_thread_launch`, `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`).
2. Spawn Wave 1 threads via `t3_thread_launch` or `create_threads`:
   - **Code-writing threads**: set `workspaceStrategy` to create a dedicated git worktree from `origin/<default>` with `startFromOrigin: true` (or local default when no remote exists).
   - **Read-only / research threads**: omit `workspaceStrategy` so they run in the project root.
   - Build each prompt from the [kickoff template](#kickoff-template). Include `orchestratorThreadId`, the pstack model lines, and the sibling table. Supply absolute paths to `../gb-agent/` and `../gb-review/` for the teamwork instructions and the candidate script.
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

## Models
These lines come from the user's pstack model setup. Use them for every subagent, and ignore `gbstack-agents.md`. Call `orchestrator_capabilities` once before your first `delegate_task`. If a model is unavailable, report `needs-decision` instead of switching models.
<all role lines, `default effort`, and extra instructions from the pstack model rule, copied verbatim, or the poteto-mode defaults you resolved>
- `$thermos` reviewers: <resolved provider/model @effort for each of the two reviewers, from `interrogate reviewers`>
- `/ui-review` reviewer: <resolved provider/model @effort of the first `interrogate reviewers` entry that accepts images>

## Pipeline
Use the pstack playbooks in this order for an isolated PR.

Triage -> Investigate -> Implement -> Local commit -> Verify and Review -> Push -> PR

- Inspect the diff for scope, secrets, and stray files. Commit locally on the feature branch. Let hooks finish and confirm the checkout is clean. For shared or uncommitted work and slow duplicate hooks, use the exceptions in `<gb-agent-skill-dir>/references/verify.md`.
- Run `node <gb-review-skill-dir>/scripts/candidate.mjs freeze`. Give each reviewer the base commit, the candidate tree, and the candidate commit SHA when available. Run Verify and Review together without editing the checkout.
- After both finish, freeze again. If you deferred a required commit, commit the reviewed files before publication. Confirm that the checkout is clean and `git rev-parse HEAD^{tree}` matches the reviewed tree. If the content changed, repeat the affected checks and reviews on the new candidate.
- Without Node.js 22, use a clean local commit. Record its SHA, run Verify, then review that commit. Confirm the head and clean status again before publication. If reviewers cannot access the candidate, report `review-pending` instead of opening a PR.
- After Verify and Review pass, open a ready-for-review PR (never auto-merge inside the lead thread; the orchestrator owns any auto-merge decision). Override only if this task is local-only or research-only.
- **Review step**:
  1. Run `$thermos`. Use T3 `delegate_task` for both reviewers with the `$thermos` models listed above.
  2. If the change affects UI, delegate `/ui-review` through T3 `delegate_task`. Name the resolved `/ui-review` model in the brief. Limit the review to the affected components, pages, styles, layout, motion, and interactions.
  3. Fix blocking findings from both reviews. Repeat candidate preparation, including the local commit when applicable. Rerun the affected checks and reviews. If blockers remain after two fix rounds, report `blocked`.

## Callback (required when done or blocked)
Call `t3_thread_send` to orchestrator thread `<orchestratorThreadId>` with:
- `status`: `done` | `blocked` | `needs-decision`
- `branch` and `head` SHA
- `pr`: PR URL (or `none`)
- `reviews`: `$thermos` verdict + `/ui-review` verdict (or `n/a`)
- `confidence`: `high` | `medium` | `low` + concise reasons or blockers
```
