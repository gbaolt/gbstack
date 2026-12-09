---
name: orchestrate
description: Orchestrate parallel /gb-agent PR threads in T3 Code as a read-only gb-agent dispatcher delivering disjoint PRs across waves without pstack.
disable-model-invocation: true
---

# Orchestrate

Run as a read-only `gb-agent` lead-of-leads dispatcher in T3 Code. Apply [`../engineering-principles/SKILL.md`](../engineering-principles/SKILL.md) to PR slicing, cross-PR contracts, and steering, and follow `gb-agent` operating discipline (never block on reversible work, disagree when evidence says so, and back every claim with concrete evidence). Stay read-only in the repository; every code change belongs to a spawned thread running `/gb-agent`.

**Required first action**: Read [`../engineering-principles/SKILL.md`](../engineering-principles/SKILL.md). Read [`../gb-agent/references/unslop.md`](../gb-agent/references/unslop.md) only if the gbstack writing rules are not already loaded in your instructions. Apply `unslop.md` to every message, plan table, ledger update, and escalation.

**Precedence with `/gb-agent`**: When a prompt invokes both `/orchestrate` and `/gb-agent`, `/orchestrate` owns the current thread as a read-only dispatcher and `/gb-agent` applies to the spawned PR threads. If the prompt asks only to plan, write or present the Level 1 macro plan and stop without launching Wave 1.

## Steps

### 1. Recon, config, and macro plan (or consume existing plan)

1. Call `t3_thread_list` to record this thread's `currentThreadId` (the callback target) and `projectId`.
2. Load model and auto-merge defaults. If the prompt names a preset (for example "run in token-efficient preset" or "use max-quality preset"), load that heading from `<repo>/.agents/gbstack-presets.md`, then your harness's `gbstack/gbstack-presets.md` (if absent, resolve `max-quality` from built-in defaults or `token-efficient` from `orchestrator_capabilities` with strong `lead`, `code-review`, `ui-review`, `inherit-parent` `verifiers`, and fast worker models at `high` effort for `frontend`, `backend`, `implementer`, `research`), and pass the resolved role table into every spawned thread kickoff. Otherwise resolve role values from the first source that has them: `<repo>/.agents/gbstack-agents.md`, then the gbstack block in your instructions, then your harness's `gbstack/gbstack-agents.md` (`~/.claude/`, `$CODEX_HOME/` or `~/.codex/`, or `~/.gemini/`). If none exists, use built-in defaults (`lead`: `claudeAgent/claude-opus-5-5 @medium`; `bug-fix`, `ui-review`: `antigravity/gemini-4-neon @medium`; `perf-issue`: `antigravity/gemini-4-neon @high`; `frontend`, `backend`, `implementer`, `research`, `verifiers`, `code-review`: `inherit-parent`; `auto-merge`: `off`) and note that `/setup-gbstack` can save reusable defaults.
3. Read [`../gb-agent/references/plan.md`](../gb-agent/references/plan.md) and check whether the prompt points to an existing plan file or in-thread plan:
   - **Existing plan present**: skip redundant slicing and broad recon. Read the plan header (`Plan scope`, `Plan detail`, `Repo guardrails`) or inspect each PR section directly when no header exists (goals and write scopes without file-by-file steps count as `macro`; locked file edits and verify commands count as `detailed`). If the plan is `single-pr`, note it needs only one thread and skip multi-wave ceremony.
   - **No existing plan**: run targeted read-only recon (`git status`, default branch, entrypoints, module boundaries; delegate broad discovery to a cheap `research` subagent returning a map under 40 lines), check repo guardrails, and write a **Level 1 `macro` wave plan** with disjoint write scopes, Wave 1 and Wave 2+ dependencies, cross-PR contracts (or sequence producers in Wave 1 and consumers in Wave 2), distilled repo rules, acceptance bars, and per-PR model class (`frontier` or `worker`). Omit per-PR internal line-by-line edit checklists unless the user asks for file-by-file detail.
4. If the user asked only to plan, save the macro plan to `docs/plans/<slug>.md` (or the requested path), present the wave summary, and stop without launching threads.

*Done when every PR has a clear goal, thread title, disjoint write scope, detail level (`macro` or `detailed`), model class (`frontier` or `worker`), and wave dependencies, and the active role config is loaded.*

### 2. Confirm the wave plan

Present the proposed plan and wait for user approval before launching any thread:

| Wave | PR / Task | Thread Title | Disjoint Scope | Plan / Class | Provider / Model / Effort | Workspace Base | Depends On | Review |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

- **Thread model routing**:
  - `macro` rows launch on `lead` (`claudeAgent/claude-opus-5-5 @medium` by default) so each lead checks local tier (skipping planning on Tier 1) and writes its Level 2 local spec against live code.
  - `detailed` rows with class `frontier` launch on `lead` (or the matching frontier role). `detailed` rows with class `worker` launch directly on `implementer`, `frontend`, or `backend` with `Sub-delegation: off` (flattening three layers into two) while keeping `code-review` and `ui-review` on strong independent models.
  - Confirm or apply any global or per-row overrides (`frontier` vs `worker`, model, effort, or review gate) the user requests.
- **Delegation roles**: show the active subagent role map (`lead`, `frontend`, `backend`, `implementer`, `bug-fix`, `perf-issue`, `research`, `verifiers`, `code-review`, `ui-review`) loaded from config so the user can adjust any role before launch.
- **Council (high-stakes only)**: default the `Review` column to `dual-lens` (or `single-pass` for Tier 1 slices). Tag a row `council` (or propose a pre-launch `council` pass using `../council/SKILL.md`) only for high-stakes changes (core architecture, auth or security boundaries, data migrations, public APIs) so the user can toggle it before launch.
- **Auto-merge (OFF by default)**: show the active `auto-merge` setting and explicitly confirm before enabling confidence-gated auto-merge for `high`-confidence PRs with clean reviews and green CI.
- Skip confirmation only when the user explicitly opts out (`just launch`, `don't ask`, `autonomous`). Threads then run on the resolved models, and auto-merge stays off unless explicitly enabled.

*Done when the user approves the wave plan (or explicitly opted out of confirmation).*

### 3. Launch Wave 1

1. Discover deferred T3 thread tool schemas via `tool_search` (`t3_thread_launch`, `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`).
2. Spawn Wave 1 threads via `t3_thread_launch` or `create_threads`:
   - **Code-writing threads**: set `workspaceStrategy` to create a dedicated git worktree from `origin/<default>` with `startFromOrigin: true` (or local default when no remote exists).
   - **Read-only / research threads**: omit `workspaceStrategy` so they run in the project root.
   - **Kickoff and slice extraction**: build each thread's prompt from the [Kickoff template](#kickoff-template), embedding `orchestratorThreadId`, the planned sibling table, the absolute path to `skills/gb-agent/`, and the active role-model map. When launching from a plan file, extract **only** the shared rules and contracts block plus that PR's own section into the kickoff instead of telling every thread to read the entire plan file.
3. Print the in-thread **ledger** (wave, PR, verbatim clickable thread `link`, branch/base, status, PR URL, steer count), remind the user they can steer any running thread mid-flight, and end the turn. Never poll spawned threads.

*Done when every Wave 1 thread is launched and recorded in the ledger.*

### 4. Handle callbacks, steer, and advance waves

Read [`references/steering.md`](references/steering.md) on every wakeup or user check-in. Lead threads wake this thread via `t3_thread_send`:

1. Read the callback payload and call `t3_thread_read` if context, diffs, or blockers are unclear.
2. Update the in-thread ledger (`t3_thread_read` is always ground truth).
3. Act per [`references/steering.md`](references/steering.md):
   - **Broadcast mid-flight**: if a thread reports a shared contract change or discovery, immediately steer affected running siblings via `t3_thread_send`.
   - **Accept and advance**: when a PR reports `done` with `high` confidence and clean reviews:
     - If **auto-merge is enabled** and CI is green, read [`../gb-agent/references/merge.md`](../gb-agent/references/merge.md) and land the PR through its safety gate, then launch newly unblocked Wave 2+ threads from updated `origin/<default>`.
     - Otherwise (auto-merge off, or merge not yet ready), leave the PR open for human merge and launch newly unblocked Wave 2+ threads **stacked** on the upstream branch (`workspaceStrategy` targeting that local branch, noting the stack in the Wave 2 PR body).
   - **Steer**: send concrete corrective direction via `t3_thread_send`, incrementing that thread's steer count. Continue while each steer advances the branch; escalate when a steer makes no new progress or hits a product or safety ambiguity.
   - **Escalate**: surface the verbatim thread `link`, blocker summary, and options to the user while other threads keep running.
4. On manual user check-ins (`status`, `check in`) or mid-flight user steers, inspect via `t3_thread_read`, relay concrete steers via `t3_thread_send`, or settle finished threads via `t3_thread_organize`.

## Kickoff template

Start every spawned thread's prompt with `/gb-agent`, replacing `<...>` placeholders with resolved values:

```markdown
/gb-agent

## Goal
<one-sentence user outcome for this PR>

## Scope & Pointers
- Write scope (disjoint): <paths / modules owned by this thread>
- Starting pointers: <key files, symbols, or tests from recon or reference PR>
- Plan detail: <macro | detailed>
- Sub-delegation: <on (macro lead) | off (pre-detailed slice; implement directly)>
- Base / stack: <origin default branch, or "stacked on <branch> / <parent PR URL>; note the stack in the PR body">
- Review gate: <single-pass | dual-lens | council (high-stakes; use ../council/SKILL.md)>
- Acceptance bar: <observable checks and behavior required>

## Extracted Plan Slice & Shared Rules
<distilled repo rules (5 to 10 lines), cross-PR contract, and only this PR's section from the plan; omit full plan file reads>

## Sibling Threads (Peer Coordination)
Read `<gb-agent-skill-dir>/references/teamwork.md` before messaging a sibling. Resolve sibling `threadId`s on demand via `t3_thread_list` using the titles below:
| Wave | PR / Task | Thread Title | Write Scope |
| --- | --- | --- | --- |
<sibling rows>

## Delegation Roles
Use these models when delegating subagent work (call `orchestrator_capabilities` once before your first `delegate_task`; use your native subagent tool when the role matches your own provider/model/settings, or `delegate_task` when overriding provider/model/options):
<active role table from gbstack-agents.md or defaults: lead, frontend, backend, implementer, bug-fix, perf-issue, research, verifiers, code-review, ui-review>

## Delivery & Callback (required when done or blocked)
Open a ready-for-review PR (the orchestrator owns any auto-merge decision). Override only if this task is local-only or research-only.

Call `t3_thread_send` to orchestrator thread `<orchestratorThreadId>` with:
- `status`: `done` | `blocked` | `needs-decision`
- `branch` and `head` SHA
- `pr`: PR URL (or `none`)
- `reviews`: code-review verdict + ui-review verdict (or `n/a`)
- `confidence`: `high` | `medium` | `low` + concise reasons or blockers
```
