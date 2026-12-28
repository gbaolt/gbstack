# Mid-Flight Steering and Escalation

Use this guide in `/orchestrate`, `/orchestrate-poteto`, and `/teamwork` to keep active lead threads aligned while they run.

## Principles

- **Treat running threads as live**: Frontier lead models respond cleanly to concrete mid-flight course corrections. Steer early when requirements shift or a sibling discovers a shared constraint rather than waiting for a failed callback.
- **Invite user steering**: On launch and every ledger update, note that the user can steer any running thread at any time by replying in this thread (which you relay via `t3_thread_send`) or messaging the lead thread directly.
- **Use `t3_thread_send` for lead threads only**: Never send `t3_thread_send` to a `delegate_task` child. Re-checks or follow-ups on `delegate_task` children belong in a fresh `delegate_task`.

## Proactive mid-flight steering

Send a targeted `t3_thread_send` steer to affected running leads whenever:
1. **Shared contract or discovery**: One lead changes an API shape, type, fixture, or shared assumption that affects sibling threads. Broadcast the concrete delta (exact symbol, file path, expected shape) to only the affected siblings. If the run has a [dependency ledger](dependencies.md) and the change is to a recorded contract, send the `pause`, `resume`, and `integrate` actions from the ledger instead.
2. **User course-correction**: The user adjusts scope, priority, or acceptance criteria mid-run. Translate the change into concrete instructions and send it to every affected lead, then update the ledger.
3. **Drift spotted on check-in**: During a user check-in or `t3_thread_read` inspection, a running lead is heading down the wrong path. Send a short corrective steer immediately.

## Post-callback steering and stop rule

| Callback state | Coordinator action |
| --- | --- |
| Any callback in a run with a [dependency ledger](dependencies.md) | Update the ledger and perform its actions before you use the rows below. The ledger replaces the launch rules below: launch only what it lists. Treat a `done` callback as accepted only if its task is `deliverable`, and auto-merge only if `autoMergeAllowed` is true. After a merge, add the task to `merged` and run `next` again. |
| `contract-ready` | Launch or resume the consumers that the ledger lists. The producer continues its own work. |
| `done`, `high` confidence, clean reviews | Accept and update ledger. If `auto-merge` is enabled and CI is green, read `../../gb-agent/references/merge.md` to land the PR and launch Wave 2+ from `origin/<default>`. Otherwise leave open for human merge and launch Wave 2+ stacked on the upstream branch. Never auto-merge a stacked PR. |
| `medium` confidence, partial verification, or fixable review gap | Inspect with `t3_thread_read` if needed. Send concrete fixes via `t3_thread_send` and increment the thread's steer count. |
| `blocked`, and the only reason is a producer that is not `live` | This is a normal wait, not a blocker. Do not escalate. Send the `integrate` or `resume` action when the ledger lists it. |
| No new progress after a steer, repeated blocker, `low` confidence, any other `blocked`, or `needs-decision` | Stop steering that thread and escalate to the user with the verbatim thread `link`, concrete blockers, and options. Keep unaffected threads running. |

**Progress-based stop rule**: There is no rigid steer cap as long as each steer resolves a concrete gap or advances the branch. Stop and escalate as soon as a steer repeats the same failure, makes no measurable progress, or hits a product or safety ambiguity.

**Council tie-breaker**: When steering or sibling leads deadlock on a non-trivial design or contract decision (and three providers are available in `orchestrator_capabilities`), invoke `skills/council/SKILL.md` for a read-only three-provider tie-breaker before escalating to the user. If fewer than three providers are available, escalate directly instead of substituting.

## Writing a good steer

Every `t3_thread_send` steer should include:
- **What changed or failed**: Exact file, symbol, failing check, or sibling decision.
- **Concrete target**: The specific adjustment or acceptance bar to meet.
- **Scope boundary**: Confirm whether the thread's write scope is unchanged.
