---
name: maintain-formal-verify
description: Audit a project's formal check skills against code changes since their syncCommit, and separate model errors, intended changes, and product bugs. Use for /maintain-formal-verify or when a formal check reports stale.
disable-model-invocation: true
---

# Maintain formal verify

Keep each formal check describing the current code. A check that passes on an old description proves nothing about the code that ships.

## Edit scope

Edit only `.agents/skills/<area>/` and `.claude/skills/<area>/` for the areas you audit. Never edit product code in the main checkout. The isolated checkout in step 5 is the only place for a temporary break or fix, and you remove it afterward. Put a product fix in a separate change.

## Outcomes

Report one status for each area, plus the `outcome` from its check:

- `clean` means that no change alters what the check describes, and the check passes.
- `changed` means that you updated the check to describe the current code, it caught a deliberate break, and it passes.
- `product-bug` means that the check describes the current code, and the code breaks the property.
- `blocked` means that you could not confirm the match between the check and the code, or the check could not finish. State the exact blocker.

## Steps

### 1. Find the checks

List `.agents/skills/*/coverage.json`. Audit the area that the user named, or every area. If no record exists, stop and suggest `/setup-formal-verify`. If `status` is `draft`, report `blocked` and suggest finishing step 5 of `/setup-formal-verify`.

If a covered file has uncommitted edits, report `blocked`. `syncCommit` must name a commit that contains the audited code.

### 2. Run the check before any edit

Run the `command` in `coverage.json` and keep the JSON result. A missing tool or an exhausted budget is `inconclusive`, not a pass. Install the pinned tool with the skill's setup command and retry once.

### 3. Read the change

Run `git log --oneline <syncCommit>..HEAD -- <sourcePaths>` and `git diff <syncCommit> HEAD -- <sourcePaths>`. If `syncCommit` is not in the repository, which can happen after a squash merge, read all the covered code against the trace table.

Also search for these changes outside the covered files:

- A covered function that moved, split, or got a new name.
- New code that writes the state that the property guards.
- A change to a dependency that an assumption relies on, such as a store call that is no longer atomic.

### 4. Classify each change

| Class | Evidence | Action |
| --- | --- | --- |
| No effect | Every trace table row still matches the code. | Keep the check. |
| Model error | The code still keeps its promise, but a modeled step, a harness, or an assumption does not match it. | Correct the check from the code. |
| Intended change | A requirement, test, or commit message says that the promise changed. | Update the property. Record the old wording, the new wording, and the evidence. |
| Product bug | Every step of the counterexample can happen in the current code, and no evidence says that the promise changed. | Record a finding. Keep the property and the check. |

When the check fails, replay the counterexample against the code one step at a time. If a step cannot happen, the class is model error. If you cannot tell an intended change from a product bug, report `blocked` with the question.

### 5. Update the check from the code

If you must change the model, the harness, or the property, first set `status` to `draft`. Edit the check to match the code before you rerun it. Do not shape the edit by what makes the check pass. Update the trace table, `sourcePaths`, `symbols`, `assumptions`, and `bounds` to match. Do not weaken the property or reduce a bound to get a pass. If a bound must shrink, report the old and new values.

Then prove the edited check with items 1 to 7 in step 5 of `/setup-formal-verify`. Those items set `syncCommit` to the base commit only in the isolated copy, so the check can run before you advance the main record. If the check does not catch the break, leave `status` at `draft` and report `blocked`.

### 6. Advance `syncCommit`

Advance `syncCommit` to the full SHA of `HEAD` only after every trace table row matches the code at `HEAD`. A passing tool is not enough. A `product-bug` area can advance, because the check describes the code and keeps reporting `fail`. Never advance a `blocked` area.

If you set `status` to `draft` in step 5, set it back to `active` now. Then run the check again.

### 7. Preserve findings

Append each product bug to `.agents/skills/<area>/findings.md`. Include the commit that introduced it, the counterexample as numbered steps in the project's terms, and the harm. Never delete a finding. When a later commit fixes one, add the SHA of the fix and the check result that confirms it.

### 8. Report

For each area, report the status, the check result, and the commits you read. State the class of each change and the reason for each edit. Name the break that the updated check caught, and the old and new `syncCommit`. List the findings and the code that the check still does not cover.
