# Step 2: Investigate and Plan

Shared by `/gb-agent` and `/orchestrate`. Plan depth follows the tier from [`triage.md`](triage.md#size-the-implementation), not prompt phrasing, so no layer plans the same detail twice.

- Skip planning on Tier 1 (still reproduce bugs and record perf baselines) and when kickoff supplies `Plan detail: detailed`. Triage still writes the routing record for both.
- Stop after this step for `Plan` and `Research only` tasks without proceeding to Implement.

## 1. Investigate

1. Keep raw exploration out of lead context: send broad surveys to `research` for a compact map under 40 lines (`file:line`, types, helpers, callers).
2. For `Bug fix`, write or run a failing reproduction before Implement. For `Perf issue`, record a repeatable baseline before Implement.
3. For `Research only`, return the findings citing `file:line` or command output and stop.

## 2. Pick plan depth from feature size

- **Tier 1 (Small).** Skip planning and go straight to [`implement.md`](implement.md).
- **Single-PR feature (Tier 2, or Tier 3 work that ships as one cohesive PR).** Write a `detailed` local spec (`Plan scope: single-pr`, `Plan detail: detailed`) matching the `Locked-spec worker brief` fields in `SKILL.md`: locked types, exact target files, `file:line` reference pointers, non-goals, required test assertions, and exact verify commands. Include the [routing record](triage.md#write-the-routing-record), and assign the checks as [section 3](#3-plan-the-checks) describes.
- **Multi-PR feature (Tier 3 work with several deliverables).** Write a Level 1 `macro` wave plan (`Plan scope: multi-pr`, `Plan detail: macro`) by default. Omit per-PR internal line-by-line edit checklists unless the user explicitly asks for a detailed file-by-file plan.

If your active model is not the configured `lead` role (and `lead` is not `inherit-parent`), pass the compact `research` map to `lead` via one read-only `delegate_task` call so the frontier model authors the spec or wave plan.

## 3. Plan the checks

1. Link each invariant from the routing record to a check that fails when the invariant breaks. If no check can do that, record the gap.
2. If the result depends on a complex combination of inputs, plan generated tests that run the real code. Fix the seed and print the failing input, so that anyone can repeat a failure. Keep an example test for each case that the requirement names.
3. If the routing record names formal coverage, list the existing check, or the gap and the suggested setup. Follow [the coverage rules](triage.md#identify-formal-coverage).
4. Give each check one owner. Assign a focused check to the worker that edits the code. Keep integration checks, formal checks, and the production build for the lead.
5. For each check, write its `checkId`, `owner`, `command`, input paths, and pass criteria. The input paths are the source, test, configuration, and lock files that can change the result.

Use only commands that the repository already supports. Do not add a solver to a routine check.

## 4. Check repository guardrails before tagging `worker`

Inspect the repo's lint config, `AGENTS.md`, `DESIGN.md`, and `.agents/skills/` before assigning any PR or slice to a worker model:

- **`Repo guardrails: enforced`**: structural, style, and component-size rules are enforced by lint or scripts. Pattern-following slices, mechanical setup, and plumbing backed by lint and tests may run as `worker`.
- **`Repo guardrails: prose-only`**: repo conventions live only in prose docs with no automated checks. Default UI and architectural slices to `frontier`, and note which missing lint rule would unlock `worker` runs later.

Always design novel UI, first-of-kind reference screens, new public contracts, auth or security boundaries, and complex concurrency on `frontier`. Keep auth boundaries and complex concurrency on `frontier` through implementation. After `frontier` locks a contract or UI spec, a substantial slice may use `frontend` or `backend` when lint and tests verify it.

## 5. Plan header and required sections

Start every gbstack plan file with this three-line header:

```markdown
- Plan scope: single-pr | multi-pr
- Plan detail: macro | detailed
- Repo guardrails: enforced | prose-only
```

For `multi-pr` `macro` plans, write to `docs/plans/<slug>.md` (or the user's path) and include:

1. **Shared contracts and distilled rules.** Cross-PR schemas, API shapes, base branch, and 5 to 10 concrete repo rules distilled from `AGENTS.md`, `DESIGN.md`, or local skills so workers do not load repo-wide prose dumps.
2. **Wave table.** Wave, PR title, disjoint write scope, depends on, review gate (`single-pass`, `dual-lens`, or `council`, [selected from risk](triage.md#select-the-review-gate)), plan detail (`macro` or `detailed`), and model class (`frontier` or `worker`).
3. **Per-PR macro blocks.** Goal, disjoint write scope, cross-PR contract boundary, known risks and invariants, reference implementation (`file:line` or earlier PR to copy), acceptance bar, and deterministic checks.

A plan may mix `detailed` Wave 1 slices (against live code today) with `macro` Wave 2 stubs (planned by Wave 2 leads after Wave 1 lands).

## 6. Consuming any plan (including external plans)

When executing a plan with no gbstack header (hand-written or native Plan Mode), inspect each PR section directly:

- Goals and write scopes without file-by-file edit steps count as `macro`. The assigned `lead` performs local Tier sizing and Level 2 planning against live code.
- Sections that already lock file-by-file edits, types, and verify commands count as `detailed`. Skip re-planning and execute directly with `Sub-delegation: off`. First confirm that the cited files and types still match the code. If they do not match, correct only the affected steps and report the difference.

When asked to start a `multi-pr` plan inside solo `/gb-agent` without naming a PR, tell the user that `/orchestrate <plan-path>` launches the waves in parallel, or ask which PR to build sequentially in the current thread.

When a `multi-pr` plan collapses onto one lead and one branch, run tests between intermediate task commits and run one integrated review cycle at the end of the branch. Do not run a full review cycle per internal task commit.
