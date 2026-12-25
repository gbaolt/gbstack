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
   - **No existing plan**: run targeted read-only recon (`git status`, default branch, entrypoints, module boundaries; delegate broad discovery to a cheap `research` subagent returning a map under 40 lines), check repo guardrails, and write a **Level 1 `macro` wave plan** with disjoint write scopes, Wave 1 and Wave 2+ dependencies, cross-PR contracts, distilled repo rules, acceptance bars, and per-PR model class (`frontier` or `worker`). Omit per-PR internal line-by-line edit checklists unless the user asks for file-by-file detail.
4. Record each dependency between PRs as [`references/dependencies.md`](references/dependencies.md#dependency) defines it. Set `needs` to `contract` when the consumer can work against approved types and fixtures, and name the contract checks. Set it to `behavior` when the consumer needs the producer's running code. A PR without a dependency goes in Wave 1.
5. If the user asked only to plan, save the macro plan to `docs/plans/<slug>.md` (or the requested path), present the wave summary, and stop without launching threads.

*Done when every PR has a clear goal, thread title, disjoint write scope, detail level (`macro` or `detailed`), model class (`frontier` or `worker`), and dependencies with contract revisions, and the active role config is loaded.*

### 2. Confirm the wave plan

Present the proposed plan and wait for user approval before launching any thread:

| Wave | PR / Task | Thread Title | Disjoint Scope | Plan / Class | Provider / Model / Effort | Workspace Base | Depends On | Review |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

In `Depends On`, name each producer, its contract revision, and `contract` or `behavior`. Show each contract with the table, because approval of the plan also approves those revisions. A wave groups PRs for the reader. The dependencies decide when a PR starts.

- **Thread model routing**:
  - `macro` rows launch on `lead` (`claudeAgent/claude-opus-5-5 @medium` by default) so each lead sizes its slice, assesses its risk, and writes its Level 2 local spec against live code (Tier 1 skips the spec).
  - `detailed` rows with class `frontier` launch on `lead` (or the matching frontier role). `detailed` rows with class `worker` launch directly on `implementer`, `frontend`, or `backend` with `Sub-delegation: off` (flattening three layers into two) while keeping `code-review` and `ui-review` on strong independent models.
  - The plan detail and the model class decide who writes the code. They never select or lower the review gate.
  - Confirm or apply any global or per-row overrides (`frontier` vs `worker`, model, effort, or review gate) the user requests.
- **Delegation roles**: show the active subagent role map (`lead`, `frontend`, `backend`, `implementer`, `bug-fix`, `perf-issue`, `research`, `verifiers`, `code-review`, `ui-review`) loaded from config so the user can adjust any role before launch.
- **Review gate**: fill the `Review` column from the risks of each row, with the rules in [`triage.md`](../gb-agent/references/triage.md#select-the-review-gate). The size, the model class, and the delegation of a row do not change its gate. The gate is a minimum, and each lead raises it when the actual diff requires a stricter one. Propose `council` ([`../council/SKILL.md`](../council/SKILL.md)) only when the user requests it or the row adds a high-risk boundary, so the user can toggle it before launch.
- **Auto-merge (OFF by default)**: show the active `auto-merge` setting and explicitly confirm before enabling confidence-gated auto-merge for `high`-confidence PRs with clean reviews and green CI.
- Skip confirmation only when the user explicitly opts out (`just launch`, `don't ask`, `autonomous`). Threads then run on the resolved models, and auto-merge stays off unless explicitly enabled.

*Done when the user approves the wave plan (or explicitly opted out of confirmation).*

### 3. Launch the tasks that can start

1. Discover deferred T3 thread tool schemas via `tool_search` (`t3_thread_launch`, `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`).
2. Create the dependency ledger file outside the repository, run `dispatch.mjs next`, and spawn a thread for each `launch` action via `t3_thread_launch` or `create_threads`. [`references/dependencies.md`](references/dependencies.md) defines the ledger, the command, and the workflow without Node.js.
   - **Code-writing threads**: set `workspaceStrategy` to create a dedicated git worktree. A task without producers starts from `origin/<default>` with `startFromOrigin: true` (or local default when no remote exists). For a consumer, [choose the base](references/dependencies.md#choose-the-workspace-base) from the action.
   - **Read-only / research threads**: omit `workspaceStrategy` so they run in the project root.
   - **Kickoff and slice extraction**: build each thread's prompt from the [Kickoff template](#kickoff-template), embedding `orchestratorThreadId`, the planned sibling table, the absolute path to `skills/gb-agent/`, the task's dependency records with their `contracts`, and the active role-model map. When launching from a plan file, extract **only** the shared rules and contracts block plus that PR's own section into the kickoff instead of telling every thread to read the entire plan file.
3. Print the in-thread **ledger** (wave, PR, verbatim clickable thread `link`, branch/base, status, PR URL, steer count), remind the user they can steer any running thread mid-flight, and end the turn. Never poll spawned threads.

*Done when every `launch` action is performed, added to `sent`, and shown in the in-thread ledger.*

### 4. Handle callbacks, steer, and advance waves

Read [`references/steering.md`](references/steering.md) and [`references/dependencies.md`](references/dependencies.md) on every wakeup or user check-in. Lead threads wake this thread via `t3_thread_send`:

1. Read the callback payload and call `t3_thread_read` if context, diffs, or blockers are unclear.
2. Update the in-thread ledger (`t3_thread_read` is always ground truth). Then [update the dependency ledger](references/dependencies.md#update-the-ledger) and perform each action that `next` prints. A repeated callback produces no action.
3. Act per [`references/steering.md`](references/steering.md):
   - **Broadcast mid-flight**: if a thread reports a shared contract change or discovery, immediately steer affected running siblings via `t3_thread_send`.
   - **Accept and advance**: when `next` reports a PR as `deliverable`:
     - If **auto-merge is enabled**, `autoMergeAllowed` is true, and CI is green, read [`../gb-agent/references/merge.md`](../gb-agent/references/merge.md) and land the PR through its safety gate. Add the task to `merged` and run `next` again.
     - Otherwise, leave the PR open for human merge. Its consumers can still launch **stacked** on its branch (`workspaceStrategy` targeting that local branch, noting the stack in the PR body). A stacked PR never auto-merges.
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
- Dependencies: <the dependency records of this task and the `contracts` from the launch action, or "none">
- Risks and invariants: <known risks, and what must remain true, or "none known">
- Formal coverage: <none | applicable | required, with the reason>
- Review gate (minimum; the actual diff can raise it): <single-pass | dual-lens | council (use ../council/SKILL.md)>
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
Run Verify and Review at the same time on one frozen candidate, then Commit, Push, and PR. If a required proof is missing, report `blocked` before Review. Open a ready-for-review PR (the orchestrator owns any auto-merge decision). Override only if this task is local-only or research-only.

If you are a producer, publish your contract early as `teamwork.md` describes.

Call `t3_thread_send` to orchestrator thread `<orchestratorThreadId>` with the callback object from `<orchestrate-skill-dir>/references/dependencies.md#callback` and:
- `status`: `contract-ready` | `done` | `blocked` | `needs-decision` | `review-pending`
- `branch` and `head` SHA
- `pr`: PR URL (or `none`)
- `reviews`: code-review verdict + ui-review verdict (or `n/a`)
- `confidence`: `high` | `medium` | `low` + concise reasons or blockers
```
