# Step 1: Triage

Use this procedure for the full path. For local work, the [entry skill](../SKILL.md#choose-the-stopping-point-and-path) checks quick eligibility first. Delivery always stops at the requested boundary.

1. Restate the user outcome, smallest change, and acceptance bar.
2. Check workspace (`git status`, `git branch --show-current`) and confirm target pointers sit inside `Write scope`. Escalate instead of crossing scopes.
3. Classify **Task shape**:

| Shape | Phases | Done when |
| --- | --- | --- |
| Feature | Triage, Plan for Tier 2 or 3, Implement, Verify and Review together, then the delivery that the user requested | Real path (CLI, API, or UI) works end to end. |
| Bug fix | All; reproduce before Implement | Reproduction fails before fix and passes after. |
| Perf issue | All; baseline first. Recommend `/neon-performance-tuning` if cutting wire bytes by 50%+. | Same command proves gain with no regressions. |
| Refactor | All; same checks before and after | All prior checks pass; behavior unchanged. |
| Plan | Triage and [`plan.md`](plan.md) only | Plan written with header and guardrail check; no edits. |
| Research only | Triage and [`plan.md`](plan.md#1-investigate) only | Claims cite `file:line` or command output; nothing committed. |

4. Size the implementation with [the tier table](#size-the-implementation).
5. Assess the risk with [the risk table](#assess-the-risk). Do this for every task, including a one-line change.
6. Write [the routing record](#write-the-routing-record).

## Size the implementation

The tier sets the planning depth. It does not set the review gate. Pick the first tier, from Tier 3 down to Tier 1, whose description matches the change. File count is a signal. When the count and the description disagree, follow the description.

| Tier | Description | Usual file count | Planning |
| --- | --- | --- | --- |
| Tier 3 (Large) | Cross-stack work, a new API or database contract, a migration, or several deliverables | 7 or more | Write a contract-first spec on `lead`. Lock shared types or failing tests first. |
| Tier 2 (Medium) | A feature in one layer that needs a design choice, new internal types, or code whose callers you have not traced | 3 to 6 | Write a local spec (300 to 600 tokens) on `lead`. |
| Tier 1 (Small) | One fix or small feature that follows a clear pattern, with every caller known and no new contract | 1 to 2, or more for a mechanical change | None. Read the targets directly. Reproduce bugs and record performance baselines. |

A mechanical change applies one rule everywhere, such as a rename. Before you call its callers known, search for the name in strings, configuration, and documentation as well as in imports.

[`implement.md`](implement.md) decides who writes the code.

## Assess the risk

Read the lines that will change and what depends on them. Record every row that matches.

| Risk | The change affects |
| --- | --- |
| `access` | Authentication, authorization, secrets, or another security check |
| `data` | Money, stored data, deletion, or a migration |
| `concurrency` | Concurrent work, retries, or state transitions |
| `contract` | A public API, a schema, or a payload that another component reads |
| `shared-ui` | Design tokens, global styles, or a shared UI component |

### Record the invariants

For each change that can alter behavior, record at least one invariant. A change to wording that no code reads needs none. Each invariant has these fields:

- `property` says what must remain true.
- `consequence` says what happens to users or data if the property fails.
- `source` cites the requirement, the test, or the caller that makes the promise. Use null if you inferred the promise.
- `assumptions` lists each uncertain condition that you rely on. If `source` is null, list the inference here.

### Select the review gate

Select the strictest gate that applies:

1. `council` applies when the user requests it or when the change adds a high-risk boundary, such as a new authorization boundary, a data migration, or a breaking change to a public API.
2. `dual-lens` applies when you recorded any risk, or when the diff has more than 2 files or more than 100 changed lines.
3. `single-pass` applies to every other diff.

If the prompt or the plan names a stricter gate, use that gate. The recorded gate is a minimum. Review selects the gate again from the actual diff and keeps the stricter one.

### Identify formal coverage

Consider formal coverage when a failure is costly and involves concurrency, retries, or state transitions. Set `requirement` to one of these values:

- `none` applies to every other task. Do not look for, install, or start a solver.
- `applicable` means that a formal check could test the property, but the task does not require a proof.
- `required` means that the user, the plan, or a repository rule requires a proof.

For `applicable` and `required`, search `.agents/skills/*/coverage.json` for a record that covers the property and the changed code. Set `state` to one of these values:

- `not-applicable` goes with the requirement `none`.
- `covered` means that a record with the status `active` states the property. Its `method` is `model`, `bounded-code`, or `code-proof`. Run its `command` in Verify. That check is then a required check.
- `gap` means that no such record exists. A draft is a gap. Generated tests are also a gap, because they cover only the inputs that ran.

For a gap, name the property without coverage in your report and suggest that the user run `/setup-formal-verify`. Do not install a solver in this task. If the requirement is `applicable`, continue with behavioral tests. If the requirement is `required`, you can still implement the change and run the other checks. Then report `blocked`, and do not start Review until an active proof check covers the property. The delivery gate still needs a `pass` from that check.

## Write the routing record

Keep the record in your local spec. On Tier 1, state it in your notes before the first edit. If a Tier 1 task has no risk, one sentence of prose is enough, and you can leave out formal coverage:

```text
Tier 1, lead, no risks, single-pass. An empty list still shows its message, or users see a blank page (tests/list.test.ts).
```

For any other task, or when the prompt asks for the record, write these fields:

| Field | Value |
| --- | --- |
| `tier` | 1, 2, or 3 |
| `implementation` | `lead`, `workers`, or `none` when the task stops before any edit |
| `risks` | The names from the risk table, or an empty list |
| `reviewGate` | `single-pass`, `dual-lens`, or `council`. Use null for a stopped task with no implementation or a [quick local report](quick.md). |
| `invariants` | The invariants, or an empty list |
| `formalCoverage` | An object with `requirement`, `state`, and a one-line `reason` |

If the task depends on a contract that its dependency record marks `blocked`, set `implementation` to `none` and report `blocked`. Do not guess the contract.

This record routes the fictional request "Make the primary button darker":

```json
{
	"tier": 1,
	"implementation": "lead",
	"risks": ["shared-ui"],
	"reviewGate": "dual-lens",
	"invariants": [
		{
			"property": "The button label keeps a contrast ratio of at least 4.5:1.",
			"consequence": "People with low vision cannot read the label on any screen.",
			"source": null,
			"assumptions": ["The project follows WCAG 2.2 level AA."]
		}
	],
	"formalCoverage": {
		"requirement": "none",
		"state": "not-applicable",
		"reason": "The change is one color value."
	}
}
```

## Reassess during the edit

Stop editing when you find a caller that you did not know about, a contract change, or a new risk. Update the routing record, and move to a higher tier if the old description no longer matches. Then plan at the new tier before you continue. Another file alone is not a reason to move. Never lower the review gate to match a smaller edit plan.
