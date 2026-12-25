# Step 4: Verify

Prove the change works per `prove-it-works` before you publish or report it as done. Independent checks and reviews run at the same time on one frozen candidate.

The candidate is the exact content of the working tree, committed or not. [The candidate reference](../../gb-review/references/candidate.md) defines the commands and the check manifest that this step uses.

## 1. Check the diff

Read `git status` and the full diff before you spend time on checks or reviewers. Fix every failure first.

1. **Scope.** Every modified or untracked file is inside `Write scope`. Move temporary files out of the repository. If the checkout holds unrelated edits that you must keep, work in a separate worktree, because the candidate includes every file that Git does not ignore.
2. **File size.** Flag any modified file that crosses 1,000 lines (`review-quality.md`).
3. **Hygiene.** Added lines have no stray debug logs, unused imports, or banned escape hatches (`as any`, `@ts-ignore`, `.skip`, `.only`).

If you own only Implement and Verify in a checkout that you share with sibling workers, run your focused checks and report them. The parent runs the rest of this step on the integrated result.

## 2. Freeze the candidate

Run `node <gbstack skills>/gb-review/scripts/candidate.mjs freeze` and keep its `tree`, `revision`, and `inputDigest`. Do not edit the checkout until every check and review has ended. An edit makes the results stale.

## 3. Match formal coverage

Use the `formalCoverage` field of the routing record as a starting point. If there is no record, start with the requirement `none`. Then match the actual diff:

1. List the changed paths with `git diff --name-status --no-renames <base commit> <tree>`. The `--no-renames` flag shows both the old path and the new path of a renamed file.
2. Compare the list with `sourcePaths` in every `.agents/skills/*/coverage.json`. Compare the covered files with `syncCommit` too, because an older commit can also have changed them.
3. Look for changes outside those paths that can break a covered property. Examples are a function that a covered file calls, a new writer of the same state, and a dependency version in the lockfile.
4. For each active record that matches, add its command as a `formal:<area>` check and list it in `required`. Set `state` to `covered` if one of these records has the method `model`, `bounded-code`, or `code-proof`. If the only matches are `generated-tests`, set `state` to `gap`, because they are not proofs. If nothing matches, record the reason. Do not install or start a solver for an unrelated change.
5. If the check reports `stale`, compare the changed code with the trace table in that skill. Follow [`maintain-formal-verify`](../../maintain-formal-verify/SKILL.md) to update the coverage. `syncCommit` must name a commit that contains the covered code, so commit that code on your feature branch first, and do not push it yet. Then freeze a new candidate. Never advance `syncCommit` only to clear the result.

If `requirement` is `required`, report `blocked` until a check that uses a proof method passes. A draft check and a generated test are not proofs. If no active proof check covers the property, do not start Review. If one does, run it together with the reviews in step 5.

## 4. Plan the checks

Write the check manifest outside the repository. Give each check one owner and list the resources that it changes or needs alone, such as `database:test`, `browser`, `port:3000`, or `build-output`. List every check that this diff needs in `required` before you run anything, so the gate can report one that is missing. Include these checks:

- **`verify:integrated`.** The repository's own checks on the integrated result, such as typecheck, lint, unit and integration tests, and build. Always run it, even when every worker check passed. Use quiet flags, or send the log to a file outside the repository. Read only the exit code and the summary on a pass, and the last 30 lines on a failure.
- **`verify:<name>`.** Any check that you want to run or reuse on its own. Give broad checks to `verifiers` subagents with clear pass and fail criteria.
- **`verify:behavior`.** Required for a user-facing change to a CLI, an API, or a UI. If `.agents/skills/verify/SKILL.md` exists, run its `doctor`, `drive`, and `cleanup` scripts for the affected feature and keep the JSON output. Otherwise, exercise the real path end to end.
- **`formal:<area>`.** Each check from step 3.
- **The reviews.** [`review.md`](review.md) selects them.

For a UI change, `verify:behavior` captures a screenshot of each affected state. List it before `review:ui`, and give both the same resource, such as `ui-screenshots`, so the UI reviewer gets the paths. The code reviewers do not wait for the screenshots. The screenshots are the only rendered evidence when the change is below the UI bar in [`gb-review`](../../gb-review/SKILL.md#5-run-the-ui-reviewer-when-the-change-crosses-the-ui-bar).

For performance work, repeat the baseline command and confirm that the bottleneck moved without regressions. Run the measurement alone after the other checks end, because concurrent work changes the timing. A formal result says nothing about response time.

### Reuse a worker result

Reuse a focused worker check only when all of these inputs match the candidate:

- The command.
- The source files, the dependencies with the lockfile, and the configuration. List them in `inputs`, and the gate computes their digest again.
- The tool versions and the environment. The digest does not cover them. The worker must have used this machine and the same installed dependencies.

Run the check again if its `inputDigest` is null, if you do not know one of these inputs, or if it reads external state that can change, such as a shared database or a remote service.

## 5. Run the checks and the reviews together

1. Run `candidate.mjs lanes <manifest>`. Each lane is a list of checks that share a resource.
2. Start every lane at once, and run the checks inside a lane one after another. Do not wait for the tests before you start the reviewers. If `review:ui` shares a lane with another check, tell `gb-review` which check must end first.
3. Record the outcome of each check in the manifest: `pass`, `fail`, `stale`, `inconclusive`, or `not-applicable` with a reason. A timeout, a crash, or a missing tool is `inconclusive`, not a pass.
4. When a check fails, keep the other lanes running and collect their findings. [The fix loop](review.md#2-fix-loop-and-gate) fixes them together, per `fix-root-causes`.

### Use the sequential workflow

If a reviewer cannot read the uncommitted candidate, for example from another machine or a separate clone, or if the user asks for sequential execution, do these steps in order.

1. Run every check and fix the failures.
2. Commit. If the reviewer needs the branch and the task is not local-only, push the feature branch, but do not open a ready PR. Never push a local-only task. If no reviewer can read the local commit, return `review-pending`.
3. Run the reviews on that commit.
4. Run the delivery gate, and then open the PR.

### Work without Node.js

`candidate.mjs` needs Node.js 22 or later. Without it, follow the sequential workflow and replace the script as follows:

1. Commit before you run the checks. Confirm that `git status --porcelain --untracked-files=all` prints nothing, and record `git rev-parse HEAD^{tree}` as the candidate.
2. Run the checks one after another, and do not reuse worker results.
3. In place of the gate, confirm that the status is still empty and that the tree SHA is the same. Then confirm that every check in the [required table](../../gb-review/references/candidate.md#check-manifest) has the outcome `pass` and an evidence file for that tree.

If you cannot confirm one of these facts, report `blocked`.

## 6. Run the delivery gate

Run `candidate.mjs gate <manifest>` after every check and review has ended. It computes the candidate again and lists a blocker for each result that is missing, failed, or stale.

Only `pass` satisfies a required check. If the user tells you to skip one, the gate still reports it. Follow the user, and name the skipped check in the report and the PR. Do not change its outcome.

If you do not own Review, the gate reports the reviews as missing. Return `review-pending` with the manifest path when they are the only blockers.

*Done when the gate reports `ready` for the current working tree, or the report names each check that the user told you to skip.*
