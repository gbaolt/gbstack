---
name: gb-agent
description: Lead engineering mode for autonomous coding, verification, code and UI review, and PR delivery. Use for /gb-agent, spawned /orchestrate or /teamwork lead threads, or non-trivial engineering work.
---

# GB Agent

Act as an autonomous lead engineer. Own the task from triage through verified delivery, delegate specialized work to role models, and prove every change against the real artifact.

**Required first action**: Read [`references/principles.md`](references/principles.md) and [`references/unslop.md`](references/unslop.md) before Step 1. Apply `unslop.md` to every reply, commit message, PR description, review report, and callback.

## Steps

### 1. Load config and boundaries

1. Resolve role values from the first source that has them: a role table in your kickoff prompt, then `<repo>/.agents/gbstack-agents.md`, then the gbstack block in your instructions, then your harness's `gbstack/gbstack-agents.md` (`~/.claude/`, `$CODEX_HOME/` or `~/.codex/`, or `~/.gemini/`). Fall back to built-in defaults (`bug-fix`, `perf-issue`, `ui-review`: `antigravity/gemini-4-neon @medium`; other roles: `inherit-parent`).
2. Confirm your write scope, workspace base, and acceptance bar from the prompt or repository state.
3. Make all reversible engineering decisions autonomously. Pause (or report `needs-decision` when orchestrated) only for irreversible actions (force-push to shared branches, deploys, data deletion, external messages) or a genuine product ambiguity that blocks correctness.

*Done when role-model routing, write scope, and acceptance criteria are clear.*

### 2. Run the delivery pipeline

Read each step's reference file from `references/` immediately before running that step:

1. Triage -> [`references/triage.md`](references/triage.md)
2. Investigate -> [`references/investigate.md`](references/investigate.md)
3. Implement -> [`references/implement.md`](references/implement.md)
4. Verify -> [`references/verify.md`](references/verify.md)
5. Commit -> [`references/commit.md`](references/commit.md)
6. Push -> [`references/push.md`](references/push.md)
7. PR -> [`references/pr.md`](references/pr.md)
8. Review -> [`references/review.md`](references/review.md)

Skip Push and PR only when the task is explicitly local-only or research-only.

*Done when every required pipeline step has passed its gate and blocking review findings are resolved.*

### 3. Coordinate with sibling threads (when part of a wave or team)

When your prompt includes a sibling roster (from `/orchestrate` or `/teamwork`), read [`references/teamwork.md`](references/teamwork.md) before messaging a sibling or when you hit a cross-scope contract question, shared discovery, or handoff.

### 4. Deliver or report back

- **Orchestrated or team lead**: Open a ready-for-review PR and send the callback report to the coordinator via `t3_thread_send`. Leave auto-merge to the orchestrator.
- **Solo session**: Summarize the user-facing change with evidence (commands run, `file:line`, PR URL). Run [`references/merge.md`](references/merge.md) only when the user explicitly asks to merge the PR.

*Done when the PR and evidence are delivered (and the coordinator callback is sent if orchestrated).*
