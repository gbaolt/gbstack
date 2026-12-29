# Step 1: Triage

Use this procedure for the full path. For local work, check [quick eligibility](../SKILL.md#choose-the-stopping-point-and-path) first. Always stop at the requested delivery boundary.

1. Restate the user outcome, smallest change, and acceptance bar.
2. Check `git status` and `git branch --show-current`. Confirm targets sit inside `Write scope`; escalate instead of crossing scopes.
3. Classify **Task shape**, size the tier, assess risks, record invariants, select the minimum review gate, check formal coverage, and write the routing record.

| Shape | Phases | Done when |
| --- | --- | --- |
| Feature | Triage, Plan (Tier 2 or 3), Implement, Verify and Review, requested delivery | Real path (CLI, API, or UI) works end to end. |
| Bug fix | All; reproduce before Implement | Reproduction fails before fix and passes after. |
| Perf issue | All; baseline first (recommend `/neon-performance-tuning` for 50%+ wire cuts) | Same command proves gain with no regressions. |
| Refactor | All; same checks before and after | All prior checks pass; behavior unchanged. |
| Plan | Triage and [`plan.md`](plan.md) only | Plan written with header and guardrail check; no edits. |
| Research only | Triage and [`plan.md`](plan.md#1-investigate) only | Claims cite `file:line` or command output; nothing committed. |

## Size the implementation

Pick the first matching tier from Tier 3 down to Tier 1. Tier sets planning depth, never the review gate. When file count and description disagree, follow the description.

| Tier | Description | Usual files | Planning |
| --- | --- | --- | --- |
| Tier 3 (Large) | Cross-stack work, new API or DB contract, migration, or several deliverables | 7+ | Contract-first spec on `lead`; lock shared types or failing tests first. |
| Tier 2 (Medium) | Single-layer feature needing a design choice, new internal types, or untraced callers | 3 to 6 | Local spec (300 to 600 tokens) on `lead`. |
| Tier 1 (Small) | One fix or small feature following a clear pattern, all callers known, no new contract (includes mechanical renames once strings, config, and docs are searched) | 1 to 2 | None. Read targets directly; reproduce bugs or record perf baselines. |

## Assess the risk

Record every risk row the change affects:

| Risk | Affects |
| --- | --- |
| `access` | Authentication, authorization, secrets, or another security check |
| `data` | Money, stored data, deletion, or a migration |
| `concurrency` | Concurrent work, retries, or state transitions |
| `contract` | Public API, schema, or payload read by another component |
| `shared-ui` | Design tokens, global styles, or a shared UI component |

### Record the invariants

For each behavior change, record at least one invariant (`property`, `consequence`, `source` citing requirement, test, or caller, or `null` if inferred, and `assumptions` listing uncertain conditions or inferences). Wording that no code reads needs none.

### Select the review gate

Pick the strictest gate using [gb-review's gate rules](../../gb-review/SKILL.md#3-pick-the-review-gate): `council` for requested or high-risk boundaries (auth, migration, breaking public API), `dual-lens` for any recorded risk or diffs over 2 files or 100 lines, and `single-pass` otherwise. Keep the stricter of the prompt, plan, and actual diff.

### Identify formal coverage

Set `requirement` to `none` unless a failure is costly and involves concurrency, retries, or state transitions. Otherwise set `applicable` (helpful, not required) or `required` (mandated by user, plan, or repo rule), and check `.agents/skills/*/coverage.json`:

- `not-applicable` pairs with `none` (do not install or start a solver).
- `covered` requires an `active` record using `model`, `bounded-code`, or `code-proof`; add its command as a required check in Verify.
- `gap` means no proof record exists (drafts and generated tests are gaps). Name the gap and suggest `/setup-formal-verify`. For `applicable`, continue with behavioral tests; for `required`, implement and run other checks, then report `blocked` without starting Review.

## Write the routing record

Keep the record in your local spec (or notes on Tier 1). For a risk-free Tier 1 task, one sentence suffices:

```text
Tier 1, lead, no risks, single-pass. Empty list still shows its message, or users see a blank page (tests/list.test.ts).
```

Otherwise record: `tier` (`1`, `2`, `3`), `implementation` (`lead`, `workers`, `none`), `risks` (list), `reviewGate` (`single-pass`, `dual-lens`, `council`, or `null` for stopped or [quick](quick.md) runs), `invariants` (list), and `formalCoverage` (`{ requirement, state, reason }`). If a dependency record is `blocked`, set `implementation: "none"` and report `blocked`.

## Reassess during the edit

Stop editing if you find an unknown caller, a contract change, or a new risk. Update the routing record, move to a higher tier if the description changed, and plan at that tier before continuing. Never lower the review gate.
