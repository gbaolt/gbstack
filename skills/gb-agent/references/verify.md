# Step 4: Verify

Prove the change works per `prove-it-works` before you publish or report it as done. Independent checks and reviews run at the same time on one frozen candidate.

The candidate is the exact content of the working tree, committed or not. [The candidate reference](../../gb-review/references/candidate.md) defines the commands and the check manifest that this step uses.

## 1. Check the diff

Read `git status` and the full diff before you spend time on checks or reviewers. Fix every failure first.

1. **Scope.** Every modified or untracked file is inside `Write scope`. Move temporary files out of the repository. If the checkout holds unrelated edits that you must keep, work in a separate worktree, because the candidate includes every file that Git does not ignore.
2. **File size.** Flag any modified file that crosses 1,000 lines (`review-quality.md`).
3. **Hygiene.** Added lines have no stray debug logs, unused imports, or banned escape hatches (`as any`, `@ts-ignore`, `.skip`, `.only`).
4. **Shared fakes and fixtures.** When you edit a shared fake, fixture, or test helper, list its consumers and run their tests before you freeze the candidate.
5. **New UI contrast.** When you add or restyle a UI state, measure text contrast in that state, including mid-animation frames such as shimmers.

If you own only Implement and Verify in a checkout that you share with sibling workers, run your focused checks and report them. The parent runs the rest of this step on the integrated result.

## 2. Freeze the candidate

Choose the candidate before you start any review.

- For an isolated commit, push, or PR request, [commit locally](pr.md#local-commit) on the feature branch. Let hooks finish. Inspect any changes they made before you freeze the result. Keep the commit local.
- Keep edits uncommitted if you lack commit authority, the user wants uncommitted work, or the checkout is shared. Use the same path for local-only work unless the user requested a commit. You can also defer the commit when slow hooks duplicate integrated checks. Wait for all writers to finish before you freeze a shared checkout.
- If you already have a clean commit for the change, use that commit. Never create an empty commit to start a review.

If Node.js 22 or later is unavailable, follow [the manual steps](#work-without-nodejs) instead of running the candidate script.

Run `node <gbstack skills>/gb-review/scripts/candidate.mjs freeze` and keep its `tree`, `revision`, and `inputDigest`. For a committed candidate, confirm that `revision` matches `HEAD` and `tree` matches `git rev-parse HEAD^{tree}`. Keep generated files outside the checkout. Do not edit the checkout until every check and review ends.

## 3. Match formal coverage

Use the `formalCoverage` field of the routing record as a starting point. If there is no record, start with the requirement `none`. Then match the actual diff:

1. List the changed paths with `git diff --name-status --no-renames <base commit> <tree>`. The `--no-renames` flag shows both the old path and the new path of a renamed file.
2. Compare the list with `sourcePaths` in every `.agents/skills/*/coverage.json`. Compare the covered files with `syncCommit` too, because an older commit can also have changed them.
3. Look for changes outside those paths that can break a covered property. Examples are a function that a covered file calls, a new writer of the same state, and a dependency version in the lockfile. If you find one that the trace table does not account for, treat the record as `stale`, even if its check passes, and follow step 5. A check cannot see a change outside its `sourcePaths`.
4. For each active record that matches, add its command as a `formal:<area>` check and list it in `required`. Set `state` to `covered` if one of these records has the method `model`, `bounded-code`, or `code-proof`. If the only matches are `generated-tests`, set `state` to `gap`, because they are not proofs. If nothing matches, record the reason. Do not install or start a solver for an unrelated change.
5. If a check reports `stale`, or step 3 marked its record `stale`, wait for the other lanes to finish. Compare the code with the trace table. Use [maintain-formal-verify](../../maintain-formal-verify/SKILL.md) to reconcile the coverage. Set `syncCommit` only to a commit that contains the covered code. If the code needs a commit and you lack permission to commit it, report `blocked`. Preserve that commit when you update the coverage. Restart at step 1 after any change.

If `requirement` is `required`, report `blocked` until a check that uses a proof method passes. A draft check and a generated test are not proofs. If no active proof check covers the property, do not start Review. If one does, run it together with the reviews in step 5.

## 4. Plan the checks

Write the check manifest outside the repository. Give each check one owner and list the resources that it changes or needs alone, such as `database:test`, `browser`, `port:3000`, `build-output`, or `host:heavy`. Give heavy suites that compete for host CPU or memory, such as a server suite and a browser E2E suite, the shared `host:heavy` resource so they run one after another. List faster server suites before browser E2E suites. List every check that this diff needs in `required` before you run anything, so the gate can report one that is missing. Include these checks:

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
2. In Round 1, start every lane at once and run the checks inside a lane one after another. Do not wait for the tests before you start the Round 1 reviewers. If `review:ui` shares a lane with another check, tell `gb-review` which check must end first. After a fix, follow [the fix loop](review.md#2-fix-loop-and-gate), which runs checks to green before starting Round 2 reviewers.
3. Record the outcome of each check in the manifest: `pass`, `fail`, `stale`, `inconclusive`, or `not-applicable` with a reason. A timeout, a crash, or a missing tool is `inconclusive`, not a pass.
4. When a check fails, keep the other lanes running and collect their findings. [The fix loop](review.md#2-fix-loop-and-gate) fixes them together, per `fix-root-causes`.

### Use the sequential workflow

Use this sequence when the user requests it or a reviewer cannot access the frozen candidate.

1. Run the checks and fix failures. If you own Commit and need a new commit for reviewer access, follow the [local commit rules](pr.md#local-commit). If hooks change the tree, freeze it again and repeat affected checks.
2. Give reviewers the exact commit or frozen tree. If they need a remote branch before the gate passes, require explicit permission for that push. Never push local-only work. If access is unavailable, return `review-pending`.
3. Run the reviews. Apply the [fix loop](review.md#2-fix-loop-and-gate) in the same order.
4. Run the delivery gate before publication.

### Work without Node.js

`candidate.mjs` needs Node.js 22 or later. Without it, follow the sequential workflow and replace the script as follows:

1. Use a clean local commit. If you cannot commit the edits, report `blocked`. Record the head SHA. Confirm that `git status --porcelain --untracked-files=all` prints nothing, and record `git rev-parse HEAD^{tree}` as the candidate.
2. Apply steps 3 and 4 to the committed tree. Run the checks and reviews in sequence without reusing worker results.
3. In place of the gate, confirm that the status is still empty and both the head and tree SHAs match. Then confirm that every check in the [required table](../../gb-review/references/candidate.md#check-manifest) has the outcome `pass` and an evidence file for that tree.

If you cannot confirm one of these facts, report `blocked`.

## 6. Run the delivery gate

After all checks and reviews end, run `candidate.mjs gate --committed <manifest>` for a local commit. For uncommitted edits, run `candidate.mjs gate <manifest>`. It computes the candidate again and lists a blocker for each result that is missing, failed, or stale.

Only `pass` satisfies a required check. If the user tells you to skip one, the gate still reports it. Follow the user, and name the skipped check in the report and the PR. Do not change its outcome. When the user explicitly waives Round 2 re-review, record `reReviewWaiver` in the manifest ([`candidate.md`](../../gb-review/references/candidate.md#waive-round-2-re-review)) so the gate checks `deliverable` while keeping `ready: false`.

If you do not own Review, the gate reports the reviews as missing. Return `review-pending` with the manifest path when they are the only blockers.

*Done when the gate reports `deliverable: true` (`ready: true`, or a valid `reReviewWaiver`) for the current working tree, or the report names each check that the user told you to skip.*
