# Candidate commands and check manifest

`skills/gb-review/scripts/candidate.mjs` identifies the content under review and decides whether the recorded results allow delivery. It needs Node.js 22 or later and Git. Run it from inside the repository under review. It does not start checks or reviewers.

## Commands

| Command | Output |
| --- | --- |
| `candidate.mjs freeze` | The candidate as `revision`, `tree`, and `inputDigest` |
| `candidate.mjs lanes <manifest>` | A list of lanes. Each lane lists the `checkId` values that must run one after another. Different lanes can run at the same time. Only checks with a null `outcome` appear. |
| `candidate.mjs gate <manifest>` | `ready`, `deliverable`, the current candidate, and `blockers`. Each blocker has a `checkId` and a `reason`. With `reReviewWaiver`, also returns `waived` and `unreviewedFiles`. |
| `candidate.mjs gate --committed <manifest>` | The same report, with a blocker if the tree of `HEAD` differs from the candidate |

Exit code 0 means that the command succeeded, and for `gate`, that `deliverable` is `true` (`ready` is `true`, or valid `reReviewWaiver` covers every remaining review blocker). Exit code 1 means that `gate` found a blocker. Exit code 2 means that the input is invalid or a command failed.

## Candidate

| Field | Value |
| --- | --- |
| `revision` | The full SHA of `HEAD`. The checkout can also hold uncommitted edits. |
| `tree` | The SHA of a Git tree with the staged, unstaged, and untracked files as they are on disk |
| `inputDigest` | `sha256:` and the SHA-256 digest of `tree` |

`freeze` does not change the working tree or the staged files. It writes Git objects that no branch refers to. `git diff <base commit> <tree>` shows the full change, and `git diff <first tree> <second tree>` shows a fix. A commit of the whole candidate has the same tree.

The candidate does not include ignored files, such as installed dependencies and `.env`. It also does not include tool versions or external state. If one of them changes, run the affected checks again. `freeze` stops with an error if a submodule has uncommitted changes.

## Check manifest

The manifest is a JSON file. Keep it outside the repository, because a new file changes the candidate. This partial example shows one check that has not run and one excluded review:

```json
{
	"reviewGate": "dual-lens",
	"formalCoverage": {
		"requirement": "none",
		"state": "not-applicable",
		"reason": "No changed path has formal coverage."
	},
	"required": ["verify:behavior"],
	"checks": [
		{
			"checkId": "verify:integrated",
			"owner": "lead",
			"revision": "<revision from freeze>",
			"inputDigest": "<inputDigest from freeze>",
			"command": "npm test",
			"outcome": null,
			"evidencePath": null,
			"resources": ["database:test"]
		},
		{
			"checkId": "review:ui",
			"owner": "lead",
			"revision": "<revision from freeze>",
			"inputDigest": "<inputDigest from freeze>",
			"command": "ui-review",
			"outcome": "not-applicable",
			"reason": "The diff renders no UI.",
			"evidencePath": null,
			"resources": []
		}
	]
}
```

`reviewGate` and `formalCoverage` use the values of the gb-agent routing record. `required` lists every check ID that this diff needs beyond the ones that the gate always requires. Write it while you plan the checks. The gate reports a listed check that has no entry, and it does not accept `not-applicable` for one. Each check has the seven fields of a [check result](../../../docs/benchmarks/workflow-records.md#check-result) and these fields:

| Field | Value |
| --- | --- |
| `resources` | A list of the things that the check changes or needs alone. Use the same name for the same resource. An empty list means that the check is independent. |
| `reason` | One line. Required for `not-applicable`. Add it to every outcome except `pass`. |
| `inputs` | The input paths of a formal check or a reused focused check, relative to the repository root. Its `inputDigest` then comes from `scripts/workflow/record.mjs digest`. |
| `carry` | The reason that a review from an earlier candidate still applies |

`checkId` has a fixed prefix:

| `checkId` | When the gate requires it |
| --- | --- |
| `verify:integrated` | Always |
| `review:combined` | For `single-pass` |
| `review:correctness` and `review:quality` | For `dual-lens` |
| `review:council` | For `council` |
| `review:ui` | Always. It can be `not-applicable` with a reason, unless `required` lists it. |
| `formal:<area>` | When `required` lists it. If `requirement` is `required` or `state` is `covered`, `required` must list a check whose `coverage.json` has the method `model`, `bounded-code`, or `code-proof`. |
| `verify:<name>` | When `required` lists it. Any other listed check must pass or be `not-applicable` with a reason. |

A review with the verdict `PASS` has the outcome `pass`, and `BLOCK` is `fail`. A reviewer that stops or never reports is `inconclusive`. Save each report outside the repository and use its path as `evidencePath`.

## When a result is stale

A result without `inputs` applies when its `inputDigest` equals the digest of the current candidate. The gate accepts an older result in the two cases below.

### Name the inputs of a check

For a check with `inputs`, the gate computes the digest of those paths again and compares it. List every source, test, configuration, and lockfile that can change the result. The gate cannot find a path that you left out. `verify:integrated` cannot use `inputs`. An install that has only the skills cannot compute this digest, so every focused check must run again there, and the gate blocks each formal check. Install the full plugin to deliver a change that needs a formal check.

### Carry a review forward

A second review round can keep the result of a reviewer that found no blocker. Leave its `inputDigest` unchanged and add `carry`:

```json
{
	"tree": "<tree that the reviewer read>",
	"files": ["src/price.mjs"],
	"reason": "The fix changes only the file that holds the correctness finding."
}
```

The gate lists every file that changed between that tree and the candidate. If `files` does not name one of them, the review is stale. For a code lens, `files` can name only the files of the original findings. For `review:ui`, it can also name files that no reviewed screen renders. No other check can use `carry`.

When a Round 2 fix range qualifies for one `single-pass` combined code reviewer under a `dual-lens` gate, record that combined report as `evidencePath` on both `review:correctness` and `review:quality` for the new candidate tree.

### Waive Round 2 re-review

Add `reReviewWaiver` to the manifest only when the user explicitly requests one review pass or no re-review:

```json
"reReviewWaiver": {
	"reviewedTree": "<Round 1 tree>",
	"request": "<user's exact words>",
	"fixLedgerPath": "<path to fix ledger outside the repo>"
}
```

Keep Round 1 review outcomes and digests unchanged. Leave a Round 1 `BLOCK` as `fail`, and never misuse `carry` to hide it. When `fixLedgerPath` exists and `reviewedTree` is readable, the gate waives a `review:*` entry whose `outcome` is `pass` or `fail`, whose `evidencePath` exists, and whose `inputDigest` matches `reviewedTree` (a `fail` is waived only after the tree changes). The gate returns `ready: false`, `deliverable: true`, `waived`, and `unreviewedFiles` computed from Git. It still blocks on missing or `inconclusive` reviews, failed or stale checks, and commit mismatches.

## Record a formal result

`check.mjs` prints more fields than the check result has. Map them as follows, both in the manifest and for `scripts/workflow/record.mjs`:

- Copy `checkId`, `owner`, `revision`, `command`, `outcome`, and `evidencePath`.
- Set `inputs` to the skill directory, `.agents/skills/<area>`, and every entry of `sourcePaths` in its `coverage.json`. Before the check starts, run `scripts/workflow/record.mjs digest` on those paths from the repository root, and use the result as `inputDigest`. This digest covers raw bytes and ignored files, which the candidate tree does not record. The recorder also needs a digest before the check prints its own.
- Put `reason` beside `outcome` in the manifest. For the recorder, pass one line of at most 300 characters with `end --reason`.
- Leave out `method`. The gate reads it from `coverage.json`, and the recorder rejects it.
- Save the JSON output beside the tool log. It holds the digest that the check computed itself.

## Record the timing

Record timing only when the caller gives you a log file and a `runId`. [Workflow run records](../../../docs/benchmarks/workflow-records.md) defines the events.

- Record one `check` span for each manifest check, with the phase `verify` or `review`. `overlapMs.check` then shows how long the reviews and the tests ran together.
- Record one `agent` span for each reviewer or verifier that you start.
- Record one `phase` span for `verify` and one for `review` in each round. Set `attempt` to the round number.
- Leave out `required`, `resources`, `inputs`, and `carry`. The recorder rejects them.
