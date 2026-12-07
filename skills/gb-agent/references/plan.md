# Step 2: Investigate and Plan

Shared by `/gb-agent` and `/orchestrate`. Plan depth follows feature size, not prompt phrasing, so no layer plans the same detail twice.

- Skip planning on Tier 1 (still reproduce bugs and record perf baselines) and when kickoff supplies `Plan detail: detailed`.
- Stop after this step for `Plan` and `Research only` tasks without proceeding to Implement.

## 1. Investigate

1. Keep raw exploration out of lead context: send broad surveys to `research` for a compact map under 40 lines (`file:line`, types, helpers, callers).
2. For `Bug fix`, write or run a failing reproduction before Implement. For `Perf issue`, record a repeatable baseline before Implement.
3. For `Research only`, return the findings citing `file:line` or command output and stop.

## 2. Pick plan depth from feature size

- **Tier 1 (Small, 1 to 2 files, clear existing pattern).** Skip planning and go straight to [`implement.md`](implement.md).
- **Single-PR feature (Tier 2, 3 to 6 files or one cohesive slice).** Write a `detailed` local spec (`Plan scope: single-pr`, `Plan detail: detailed`) matching the `Locked-spec worker brief` fields in `SKILL.md`: locked types, exact target files, `file:line` reference pointers, non-goals, required test assertions, and exact verify commands.
- **Multi-PR feature (Tier 3, cross-stack, 7 or more files, or multiple deliverables).** Write a Level 1 `macro` wave plan (`Plan scope: multi-pr`, `Plan detail: macro`) by default. Omit per-PR internal line-by-line edit checklists unless the user explicitly asks for a detailed file-by-file plan.

If your active model is not the configured `lead` role (and `lead` is not `inherit-parent`), pass the compact `research` map to `lead` via one read-only `delegate_task` call so the frontier model authors the spec or wave plan.

## 3. Check repository guardrails before tagging `worker`

Inspect the repo's lint config, `AGENTS.md`, `DESIGN.md`, and `.agents/skills/` before assigning any PR or slice to a worker model:

- **`Repo guardrails: enforced`**: structural, style, and component-size rules are enforced by lint or scripts. Pattern-following slices, mechanical setup, and plumbing backed by lint and tests may run as `worker`.
- **`Repo guardrails: prose-only`**: repo conventions live only in prose docs with no automated checks. Default UI and architectural slices to `frontier`, and note which missing lint rule would unlock `worker` runs later.

Always keep novel UI, first-of-kind reference screens, new public contracts, auth or security boundaries, and complex concurrency on `frontier`.

## 4. Plan header and required sections

Start every gbstack plan file with this three-line header:

```markdown
- Plan scope: single-pr | multi-pr
- Plan detail: macro | detailed
- Repo guardrails: enforced | prose-only
```

For `multi-pr` `macro` plans, write to `docs/plans/<slug>.md` (or the user's path) and include:

1. **Shared contracts and distilled rules.** Cross-PR schemas, API shapes, base branch, and 5 to 10 concrete repo rules distilled from `AGENTS.md`, `DESIGN.md`, or local skills so workers do not load repo-wide prose dumps.
2. **Wave table.** Wave, PR title, disjoint write scope, depends on, review gate (`dual-lens` or `council`), plan detail (`macro` or `detailed`), and model class (`frontier` or `worker`).
3. **Per-PR macro blocks.** Goal, disjoint write scope, cross-PR contract boundary, reference implementation (`file:line` or earlier PR to copy), acceptance bar, and deterministic checks.

A plan may mix `detailed` Wave 1 slices (against live code today) with `macro` Wave 2 stubs (planned by Wave 2 leads after Wave 1 lands).

## 5. Consuming any plan (including external plans)

When executing a plan with no gbstack header (hand-written or native Plan Mode), inspect each PR section directly:

- Goals and write scopes without file-by-file edit steps count as `macro`. The assigned `lead` performs local Tier sizing and Level 2 planning against live code.
- Sections that already lock file-by-file edits, types, and verify commands count as `detailed`. Skip re-planning and execute directly with `Sub-delegation: off`.

When asked to start a `multi-pr` plan inside solo `/gb-agent` without naming a PR, tell the user that `/orchestrate <plan-path>` launches the waves in parallel, or ask which PR to build sequentially in the current thread.
