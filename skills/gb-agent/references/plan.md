# Step 2: Investigate and plan

Shared by `/gb-agent` and `/orchestrate`. Pick your path from the table below before reading further.

| Case | Action |
| --- | --- |
| Tier 1, or kickoff supplies `Plan detail: detailed` | Skip planning. Write the routing record in your notes, reproduce bugs or record perf baselines, then go to [`implement.md`](implement.md). |
| `Plan` or `Research only` | Stop after this step without editing code. |
| Single-PR feature (Tier 2, or Tier 3 on one branch) | Write a `detailed` local spec (`Plan scope: single-pr`, `Plan detail: detailed`) on `lead`. |
| Multi-PR feature (Tier 3 with several deliverables) | Write a `macro` wave plan (`Plan scope: multi-pr`, `Plan detail: macro`) to `docs/plans/<slug>.md`. |
| Multi-PR plan collapsed onto one lead and branch | Run tests between internal commits. Run one integrated review cycle at the end of the branch, not per task commit. |

## 1. Investigate

1. Delegate broad codebase surveys to `research` and require a compact map under 40 lines (`file:line`, types, helpers, callers).
2. For `Bug fix`, run a failing reproduction before Implement. For `Perf issue`, record a repeatable baseline before Implement.
3. For `Research only`, report findings citing `file:line` or command output and stop.

## 2. Author the plan

If your active model differs from the configured `lead` role (and `lead` is not `inherit-parent`), pass the `research` map to `lead` in one read-only `delegate_task` call to author the spec or wave plan.

Start every plan file with this header:

```markdown
- Plan scope: single-pr | multi-pr
- Plan detail: macro | detailed
- Repo guardrails: enforced | prose-only
```

- **`single-pr` (`detailed`)**: include the [routing record](triage.md#write-the-routing-record), locked types, target files, `file:line` pointers, non-goals, required test assertions, and check assignments from section 3.
- **`multi-pr` (`macro`)**: include three sections:
	1. **Shared contracts and distilled rules**: cross-PR schemas, API shapes, base branch, and 5 to 10 concrete repo rules from `AGENTS.md`, `DESIGN.md`, or local skills.
	2. **Wave table**: wave, PR title, disjoint write scope, depends on, minimum review gate, plan detail (`macro` or `detailed`), and model class (`frontier` or `worker`).
	3. **Per-PR macro blocks**: goal, disjoint write scope, contract boundary, risks and invariants, reference `file:line` to copy, acceptance bar, and deterministic checks. Omit file-by-file checklists unless requested.

A wave plan may mix `detailed` Wave 1 slices (against live code) with `macro` Wave 2 stubs.

## 3. Plan the checks

1. Map each invariant in the routing record to a check that fails when the invariant breaks. Record any gap.
2. For complex input combinations, add generated tests with a fixed seed that print the failing input, plus an example test for each named requirement.
3. For active formal coverage, list the check from `.agents/skills/*/coverage.json` or record the gap per [the coverage rules](triage.md#identify-formal-coverage).
4. Give each check one owner: workers own focused checks for their edits, and the lead owns integration checks, formal checks, and the production build.
5. Record each check's `checkId`, `owner`, `command`, input paths (source, test, config, and lockfile), and pass criteria. Use only commands the repository already supports.

## 4. Check repository guardrails before tagging `worker`

Inspect the repo's lint config, `AGENTS.md`, `DESIGN.md`, and `.agents/skills/` before assigning any slice to a worker model:

- **`Repo guardrails: enforced`**: lint or scripts enforce structural and style rules. Pattern-following slices backed by lint and tests may run as `worker`.
- **`Repo guardrails: prose-only`**: rules live only in docs. Default UI and architectural slices to `frontier`, and note which missing lint rule would unlock `worker` runs.

Always design novel UI, first-of-kind reference screens, new public contracts, auth or security boundaries, and complex concurrency on `frontier`. Keep auth boundaries and complex concurrency on `frontier` through implementation. After `frontier` locks a contract or UI spec, a substantial slice may use `frontend` or `backend` when lint and tests verify it.

## 5. Consume an existing plan

- Sections with goals and write scopes only count as `macro`: size locally and write a `detailed` spec against live code.
- Sections that lock file-by-file edits, types, and verify commands count as `detailed`: verify cited files and types still match, skip re-planning, and execute with `Sub-delegation: off`.
- If asked to start a `multi-pr` plan inside solo `/gb-agent` without naming a PR, note that `/orchestrate <plan-path>` runs waves in parallel, or ask which PR to build here.
