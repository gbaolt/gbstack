---
name: teamwork
description: Coordinate a collaborative specialist team in T3 Code on one shared goal with peer messaging and mid-flight steering. Use for /gbstack:teamwork, /teamwork, or prompts starting with "team work with...".
---

# Teamwork

Act as the team coordinator in T3 Code for a cohesive, tightly coupled goal. Stay read-only in the repository; every code change belongs to a spawned specialist thread.

**Required first action**: Read [`../engineering-principles/SKILL.md`](../engineering-principles/SKILL.md). Read [`../gb-agent/references/unslop.md`](../gb-agent/references/unslop.md) only if the gbstack writing rules are not already loaded in your instructions. Apply the principles to role slicing and steering, and apply `unslop.md` to every message, roster table, ledger update, and escalation.

## Steps

### 1. Recon, config, and roster

1. Call `t3_thread_list` to record this thread's `currentThreadId` (the callback target) and `projectId`.
2. Load role-model defaults. If the prompt names a preset (for example "run in token-efficient preset" or "use max-quality preset"), load that heading from `<repo>/.agents/gbstack-presets.md`, then your harness's `gbstack/gbstack-presets.md` (if absent, resolve `max-quality` from built-in defaults or `token-efficient` from `orchestrator_capabilities` with strong `lead`, `code-review`, `ui-review`, `inherit-parent` `verifiers`, and fast worker models at `high` effort for `frontend`, `backend`, `implementer`, `research`). Otherwise resolve role values from the first source that has them: `<repo>/.agents/gbstack-agents.md`, then the gbstack block in your instructions, then your harness's `gbstack/gbstack-agents.md` (`~/.claude/`, `$CODEX_HOME/` or `~/.codex/`, or `~/.gemini/`). Fall back to built-in defaults (`lead`: `claudeAgent/claude-opus-5-5 @medium`; `bug-fix`, `ui-review`: `antigravity/gemini-4-neon @medium`; `perf-issue`: `antigravity/gemini-4-neon @high`; `frontend`, `backend`, `implementer`, `research`, `verifiers`, `code-review`: `inherit-parent`).
3. Run targeted read-only reconnaissance (`git status`, default branch, entrypoints, module boundaries).
4. Define the specialist team around the shared goal:
   - **Code-writing specialists**: each owns a disjoint write scope (e.g., backend API, frontend UI, shared schema/tests) in its own git worktree.
   - **Read-only specialists** (optional: architect, researcher, QA/reviewer): run in the project root with no write scope.
   - **Dependencies**: record each producer and consumer pair as [`dependencies.md`](../orchestrate/references/dependencies.md#dependency) defines it, with the contract revision, the contract checks, and `contract` or `behavior` in `needs`.
   - **Convergence plan**: state whether the team lands one shared integration branch/PR or linked PRs.
5. Ask a short clarifying question only if the user's goal, requested roles, or convergence plan are genuinely ambiguous.

*Done when every specialist has a role, thread title, disjoint write scope (or read-only), model, dependencies, and convergence plan.*

### 2. Confirm the team roster

Present the roster and wait for approval before launching (skip only if the user explicitly opted out with `just launch` or `autonomous`):

| Role | Thread Title | Scope (Disjoint / Read-Only) | Provider / Model / Effort | Workspace | Depends On | Review |
| --- | --- | --- | --- | --- | --- | --- |

Show each contract and its revision with the roster, because approval of the roster also approves those revisions.

- Default specialist mode is `/gb-agent` (switch to `/poteto-mode` if the user asks for pstack).
- Fill the `Review` column from the risks of each row, with the rules in [`triage.md`](../gb-agent/references/triage.md#select-the-review-gate). The gate is a minimum, and the actual diff can raise it. Propose `council` ([`../council/SKILL.md`](../council/SKILL.md)) only when the user requests it or the row adds a high-risk boundary, so the user can toggle it before launch.
- Note that specialists will coordinate directly via `t3_thread_send` per [`../gb-agent/references/teamwork.md`](../gb-agent/references/teamwork.md).

*Done when the user confirms the team roster (or opted out of confirmation).*

### 3. Launch the team

1. Discover deferred T3 thread tools via `tool_search` (`t3_thread_launch`, `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`).
2. Create the [dependency ledger](../orchestrate/references/dependencies.md) file outside the repository, with one task for each specialist. Run `dispatch.mjs next`, and launch a specialist for each `launch` action via `t3_thread_launch` or `create_threads`. The other specialists stay in the roster until their dependencies allow them to start:
   - **Code-writing specialists**: set `workspaceStrategy` to a dedicated git worktree from `origin/<default>` with `startFromOrigin: true` (or local default if no remote exists). For a consumer, [choose the base](../orchestrate/references/dependencies.md#choose-the-workspace-base) from the action.
   - **Read-only specialists**: omit `workspaceStrategy` so they run in the project root.
   - **Kickoff**: build each prompt from the [Specialist kickoff template](#specialist-kickoff-template), including the full planned sibling table, `orchestratorThreadId`, the task's dependency records with their `contracts`, and paths to `../gb-agent/references/teamwork.md`.
3. Print the team **ledger** (role, verbatim clickable thread `link`, scope, branch, status, PR URL, steer count), remind the user they can steer any running specialist mid-flight, and end the turn. Never poll spawned threads.

*Done when every `launch` action is performed, added to `sent`, and shown in the team ledger.*

### 4. Steer, coordinate, and converge

Read [`../orchestrate/references/steering.md`](../orchestrate/references/steering.md) on every wakeup or user check-in:

1. Read incoming `t3_thread_send` callbacks and inspect with `t3_thread_read` when context or diffs are unclear.
2. Update the team ledger (`t3_thread_read` is ground truth). Then [update the dependency ledger](../orchestrate/references/dependencies.md#update-the-ledger) and perform each action that `next` prints. Unrelated specialists keep working while one is paused.
3. Broadcast shared discoveries via `t3_thread_send` to affected running specialists, relay user mid-flight steers, and arbitrate any peer escalation that did not resolve within two exchanges.
4. When `next` reports every code-writing specialist as `deliverable`, converge per the confirmed plan (either integrating branches into one final PR or keeping linked PRs ready for human merge; run [`../gb-agent/references/merge.md`](../gb-agent/references/merge.md) only if auto-merge was explicitly enabled, `autoMergeAllowed` is true, and all gates pass). If you integrate the branches into one PR, run the integration checks again on the integrated commit.

*Done when the team's shared deliverable is verified, reviewed, and reported to the user with verbatim thread links.*

## Specialist kickoff template

```markdown
/gb-agent

## Shared Goal
<one-sentence team outcome>

## Your Role & Scope
- Role: <specialist role>
- Write scope (disjoint): <paths / modules owned by this thread, or "read-only">
- Starting pointers: <key files, symbols, or tests from recon>
- Base / convergence: <origin default branch, and whether this merges into a shared integration branch or opens a linked PR>
- Dependencies: <the dependency records of this task and the `contracts` from the launch action, or "none">
- Review gate (minimum; the actual diff can raise it): <single-pass | dual-lens | council (use ../council/SKILL.md)>
- Acceptance bar: <observable checks and behavior required>

## Team Roster (Peer Coordination)
Read `<gb-agent-skill-dir>/references/teamwork.md` before messaging a sibling. Resolve sibling `threadId`s on demand via `t3_thread_list` using the titles below:
| Role | Thread Title | Write Scope |
| --- | --- | --- |
<all sibling rows>

## Delegation Roles
<active role table from gbstack-agents.md or defaults>

## Callback (required when done or blocked)
If you are a producer, publish your contract early as `teamwork.md` describes.

Call `t3_thread_send` to coordinator thread `<orchestratorThreadId>` with the callback object from `<orchestrate-skill-dir>/references/dependencies.md#callback` and:
- `status`: `contract-ready` | `done` | `blocked` | `needs-decision` | `review-pending`
- `branch` and `head` SHA
- `pr`: PR URL (or `none`)
- `reviews`: code-review verdict + ui-review verdict (or `n/a`)
- `confidence`: `high` | `medium` | `low` + concise reasons or blockers
```
