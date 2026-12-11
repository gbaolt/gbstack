# Step 1: Triage

1. Restate the user outcome, smallest change, and acceptance bar.
2. Check workspace (`git status`, `git branch --show-current`) and confirm target pointers sit inside `Write scope`. Escalate instead of crossing scopes.
3. Classify **Task shape**:

| Shape | Phases | Done when |
| --- | --- | --- |
| Feature | Triage, Plan (Tier 2/3), Implement, Verify, PR, Review | Real path (CLI, API, or UI) works end to end. |
| Bug fix | All; reproduce before Implement | Reproduction fails before fix and passes after. |
| Perf issue | All; baseline first. Recommend `/neon-performance-tuning` if cutting wire bytes by 50%+. | Same command proves gain with no regressions. |
| Refactor | All; same checks before and after | All prior checks pass; behavior unchanged. |
| Plan | Triage and [`plan.md`](plan.md) only | Plan written with header and guardrail check; no edits. |
| Research only | Triage and [`plan.md`](plan.md#1-investigate) only | Claims cite `file:line` or command output; nothing committed. |

4. Classify **Difficulty tier**:

| Tier | Trigger | Planning | Execution | Review |
| --- | --- | --- | --- | --- |
| Tier 1 (Small) | 1 to 2 files, one module, no new public API or schema change, clear pattern | None. Read targets directly (reproduce bugs / baseline perf). | Edit and verify directly; no delegation. | `single-pass` |
| Tier 2 (Medium) | 3 to 6 files, one new feature in one layer, or new internal types | Locked local spec (300 to 600 tokens) on `lead`. | Frontier for novel UI or core logic; or one `worker.md` slice. | `dual-lens` (+ UI above the UI bar) |
| Tier 3 (Large) | Cross-stack, 7+ files, new API/DB contract, or migration | Contract-first spec on `lead`; lock shared types or failing tests first. | Fan out disjoint `worker.md` slices; integrated Verify on `lead`. | `dual-lens` or `council` |

**Mid-edit promotion.** If a Tier 1 edit exposes a 3rd file, shared contract change, or unexpected callers, stop and promote to Tier 2 before further edits.
