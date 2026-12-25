---
name: setup-formal-verify
description: Generate a project-local skill in .agents/skills/<area>/ that formally checks one costly property that tests rarely exercise. Run once per area. Use for /setup-formal-verify.
disable-model-invocation: true
---

# Setup formal verify

Pick one promise that the code makes, check it with a pinned tool, and leave a skill that repeats the check with one command. Do not change product code. If the current code breaks the promise, report a finding.

## 1. Choose one property

If the user named an area or a bug, start there. Otherwise, search for concurrency, retries, state machines, parsers, and unsafe code. Choose the property whose failure costs the most and whose failing case tests rarely reach.

Before you continue, write down these facts:

- **Property.** One plain sentence that says what must remain true.
- **Harm.** One plain sentence that says what happens to users or data when the property fails.
- **Source.** The requirement, test, or caller that makes the promise. If you infer the promise, label it as an assumption.
- **Gap.** The existing tests you read and the case they do not reach.

Name the area in kebab-case, such as `job-retry`. Never use `verify` or a name that starts with `verify-`, because those names belong to behavioral checks. If `.agents/skills/<area>/coverage.json` exists, stop and suggest `/maintain-formal-verify`.

## 2. Choose the method

| Question | Preferred tool | `method` | What a pass covers |
| --- | --- | --- | --- |
| Can events happen in a harmful order? | TLA+ with TLC and a small model | `model` | Every state of the model within its bounds. It does not cover the code itself. |
| Does the code hold for every input or step order up to a bound? | A bounded verifier that runs on the code | `bounded-code` | The real code, within the bounds |
| Does the code hold for every input? | A deductive verifier that runs on the code | `code-proof` | The real code, under the listed assumptions |
| No verifier supports the language | Generated inputs against the real code | `generated-tests` | Only the inputs that ran. This is testing. State that no proof is available. |

Prefer a tool that the project's developers can install and run. Tell the user why you chose it.

## 3. Trace the check to the code

Commit or set aside edits to the covered files first, because `syncCommit` must name a commit that contains the code you read.

Write one row for each modeled step, or for each function that a code verifier checks:

| Step | Code | Why it is one step |
| --- | --- | --- |
| `Claim` | `src/job-queue.mjs#claimJob`, `store.compareAndSet` | The store compares and writes in one call. |

One indivisible step in the model must be one indivisible step in the code. Split the step if another worker can act in the middle. Use the project's names. Add a step for every other place that writes the same state, or list that place as excluded.

## 4. Write the skill

Create these files in `.agents/skills/<area>/`:

- `scripts/check.mjs`. Copy [`templates/check.mjs`](templates/check.mjs) unchanged. It needs Node.js 22 or later and Git.
- `scripts/tool.mjs`. For TLC, copy [`templates/tlc/tool.mjs`](templates/tlc/tool.mjs) and [`templates/tlc/install-tool.mjs`](templates/tlc/install-tool.mjs), and list Java 11 or later as a setup requirement. For another tool, write an adapter that follows [the adapter contract](references/coverage-and-adapter.md#adapter-contract).
- `model/<Module>.tla` and `model/<Module>.cfg` for TLC. Keep exactly one `.cfg` file. Make sure that the normal end of the system is not a deadlock.
- `coverage.json`. Follow [the coverage record](references/coverage-and-adapter.md#coverage-record). For TLC, list the promised properties in `modelProperties`, such as `INVARIANT ProcessedAtMostOnce`. Set `status` to `draft` and `syncCommit` to the full SHA of `HEAD`.
- `SKILL.md`, under 80 lines, with `name: <area>` and a `description` that names the covered code and says when to run the check. Do not set `disable-model-invocation: true`.

Put these sections in the generated `SKILL.md`:

- The property, the harm, and the source of the promise.
- When to run the check. If a change touches no covered path and adds no new writer of the guarded state, the result is `not-applicable`, and the agent must give that reason.
- The setup command, separate from the check command. The check never installs a tool.
- The one check command, which is the `command` value in `coverage.json`.
- What a pass covers, the bounds, the assumptions, and the excluded cases.
- The trace table from step 3.
- How to read each outcome. Only `pass` satisfies a required check. For `fail`, replay the counterexample against the code and retell it as numbered steps in the project's terms. For `stale`, compare the changed code with the trace table before you trust any result, then run `/maintain-formal-verify`.
- The break that proved the check, from step 5.

Leave no placeholders. Write `.claude/skills/<area>/SKILL.md` with the same frontmatter and a short body that directs Claude Code to read and follow `.agents/skills/<area>/SKILL.md`.

## 5. Prove that the check can fail

Keep `status` at `draft` until this step succeeds. A draft never reports `pass`.

1. Install the pinned tool with the setup command.
2. Record the SHA of `HEAD` as the base commit. Create an isolated checkout with `git worktree add --detach <temporary path> <base commit>`, and copy the current skill files into it. In that copy, set `status` to `draft` and `syncCommit` to the base commit. For TLC, set `TLA2TOOLS_JAR` to the absolute path of the installed jar.
3. Run the check in the isolated checkout. This result is the baseline. Expect `inconclusive` with the reason that the tool passed but the skill is a draft. If the result is `fail`, replay the counterexample against the code. If a step cannot happen, fix the check and start again from item 2. Otherwise, record a finding and [prove the check against the existing bug](#when-the-current-code-already-fails).
4. In the isolated checkout, break the real implementation in the way that the property guards against. Remove a guard or split an atomic step. Do not edit the model or the harness.
5. Follow the generated `SKILL.md` as written.
	- For a method that runs the code, the check must report `fail` with a counterexample that shows the break.
	- For `model`, the check must report `stale`, because the model cannot see the code. Compare the changed code with the trace table and name the row that no longer matches. Then make the same change in the isolated copy of the model. Commit the broken source there, set `syncCommit` in that copy to the new commit, and confirm that the check reports `fail`.
6. Restore the source with `git checkout <base commit> -- <sourcePaths>`. Restore the model and `coverage.json` to their state in item 2. Repeat the check and confirm that it returns the baseline.
7. Remove the isolated checkout with `git worktree remove --force <temporary path>`.
8. In the main checkout, set `status` to `active` and run the check once more.

If the procedure misses the break, fix the check or the trace table, not the break. If a step cannot run, leave `status` at `draft` and report the blocker.

### When the current code already fails

The existing bug takes the place of the deliberate break. In the isolated checkout, apply the smallest temporary fix to the code, and to the model if there is one. Commit the fixed source there and set `syncCommit` in that copy to the new commit. Confirm that the check reports the draft reason instead of `fail`. Restore the files as in item 6, confirm that the check reports `fail` again, and continue with item 7. The active check then reports `fail` until a separate change fixes the product.

## 6. Report

Report the property, the harm, the tool and why you chose it, the final JSON result, and the break that the check caught. State what a pass covers, the bounds, the assumptions, and the excluded cases. Record each product bug in `.agents/skills/<area>/findings.md` with its counterexample, and leave the fix to a separate change. Mention `/maintain-formal-verify` for later changes to the covered code.
