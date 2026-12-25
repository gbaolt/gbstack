# Dependency ledger

`/orchestrate` and `/teamwork` keep one dependency ledger for each run. `skills/orchestrate/scripts/dispatch.mjs` reads the ledger and prints which tasks can start, pause, or deliver. It needs Node.js 22 or later. It does not start threads, run checks, or read Git.

## Command

`node <gbstack root>/skills/orchestrate/scripts/dispatch.mjs next <ledger.json>` prints one JSON object with `actions`, `dependencies`, and `tasks`. `<gbstack root>` is the directory that holds `skills/`. Exit code 0 means that the command succeeded. Exit code 2 means that the ledger is invalid, and the error names the entry to correct.

## Ledger

The ledger is a JSON file. Keep it outside the repository, and do not put prompts, source text, or secrets in it.

| Field | Value |
| --- | --- |
| `tasks` | A list of unique task IDs, such as `orders-api` |
| `dependencies` | One [dependency](#dependency) for each producer and consumer pair |
| `callbacks` | Every [callback](#callback), as the thread sent it, except for a `done` that [fails the ancestry check](#update-the-ledger) |
| `sent` | Every action that you performed, copied from `actions` in the order in which you performed them |
| `merged` | The IDs of the tasks whose PR has merged |

### Dependency

| Field | Value |
| --- | --- |
| `producer` | The task that owns the contract |
| `consumer` | The task that uses it |
| `contractRevision` | The approved revision, as a positive integer |
| `acceptanceChecks` | The IDs of the checks that the contract must pass, such as `contract:orders` |
| `needs` | `contract` if the consumer can work against types and fixtures. `behavior` if it needs the producer's running code. |
| `state` | The command computes this field. Do not write it in the ledger. |

| State | Meaning |
| --- | --- |
| `blocked` | The consumer cannot start. |
| `ready` | The consumer can work. Its result is not proven against the producer's delivered commit. |
| `stale` | The consumer started, and then the contract changed or the producer withdrew what the consumer needs. |
| `integrated` | The newest callback of the consumer is `done`, and its integration check passed on the current revisions of the producer and the consumer. |

### Callback

A lead sends this object in its callback message. The example reports a finished consumer:

```json
{
	"task": "orders-client",
	"sequence": 2,
	"status": "done",
	"branch": "feat/orders-client",
	"head": "<full commit SHA>",
	"inputDigest": "<inputDigest from candidate.mjs gate --committed>",
	"contract": null,
	"contracts": {
		"orders-api": {
			"contractRevision": 2,
			"inputDigest": "<digest of the contract>",
			"head": "<producer commit that this branch contains>",
			"live": true
		}
	},
	"checks": [
		{
			"checkId": "verify:integration-orders-api",
			"owner": "lead",
			"revision": "<revision from freeze>",
			"inputDigest": "<inputDigest from freeze>",
			"command": "npm run test:integration",
			"outcome": "pass",
			"evidencePath": "<path to the check output>"
		}
	],
	"reviews": { "code": "pass", "ui": "not-applicable" },
	"confidence": "high"
}
```

| Field | Value |
| --- | --- |
| `sequence` | 1 for the first callback of a task, and one more for each later callback. The highest number is the current report. |
| `status` | `contract-ready`, `done`, `blocked`, `needs-decision`, or `review-pending` |
| `inputDigest` | The digest of the delivered candidate, or null before the delivery gate passes. A `done` callback without it cannot deliver. |
| `contract` | The `contractRevision` and `inputDigest` that this task publishes, or null. A producer repeats it in every `contract-ready` and `done` callback. |
| `contracts` | For each producer, the entry from the newest coordinator message that this result used, including `live`. Use an empty object if the task has no producer. |
| `checks` | The contract checks of a producer and the integration checks of a consumer, as [check results](../../../docs/benchmarks/workflow-records.md#check-result) |
| `reviews` | The outcomes of the `code` and `ui` reviews, or an empty object before Review. `code` must be `pass` to deliver, and `ui` can be `not-applicable`. |
| `confidence` | `high`, `medium`, or `low` |

The message can also hold prose for the coordinator, such as the PR URL and the blockers. The command ignores fields that this table does not list.

### Contract digest

The `inputDigest` of a contract covers its types, its fixtures, and the files of its contract checks. The producer computes it with `node <gbstack root>/scripts/workflow/record.mjs digest <path>...` and uses the same value in the contract and in the contract check results. A consumer copies the value that it received. It does not compute the value again, because line endings can differ between checkouts.

If any of these files changes, the producer publishes a higher `contractRevision`. The command treats two digests for one revision as a contract change.

## Actions

Each action appears until you add it to `sent` or a later callback removes the reason for it.

| Action | When it appears | What to do |
| --- | --- | --- |
| `launch` | Every dependency of the task allows it to start. | Launch one thread with the [workspace base](#choose-the-workspace-base) and the `contracts` from the action. |
| `pause` | A dependency of a running task became `blocked` or changed. | Tell the thread to stop work, keep its edits, and mark every result that used the old contract as `stale`. Send the `reasons`. |
| `resume` | A paused task can continue, or its thread has an old contract. | Send the `contracts`. Tell the thread to update its branch and run the affected checks and reviews again. |
| `integrate` | A producer delivered a new commit. | Send the `contracts`. Tell the thread to follow [the integration steps](../../gb-agent/references/teamwork.md#integrate-the-producer-commit). |

In `contracts`, `live` is true when the producer's commit is ready to deliver. If `live` is false, the consumer has only the types and the fixtures.

## Delivery

Each entry in `tasks` has these fields:

| Field | Meaning |
| --- | --- |
| `deliverable` | The newest callback is `done` with high confidence, clean reviews, and an `inputDigest`, every published contract is approved, and every dependency is `integrated` |
| `autoMergeAllowed` | The task is deliverable, it has not merged, and every producer has merged. [`merge.md`](../../gb-agent/references/merge.md) can still refuse the merge. |
| `blockers` | Why the task is not deliverable |

A deliverable task can still have a stacked PR. Leave that PR open until its producers merge.

## Update the ledger

Do these steps in order on every wakeup:

1. If the callback has the status `done`, confirm that the branch contains the `head` of each producer in its `contracts`. Run `git merge-base --is-ancestor <producer head> <head>`. If the command fails, change the `status` of the callback to `blocked` before you copy it in the next step. The older result then cannot deliver, and the dependency is no longer `integrated`. Ask the thread to integrate the commit and send a new callback with a higher `sequence`.
2. Copy the callback object into `callbacks`, and keep the older callbacks. A repeated callback is harmless, because the command uses the highest `sequence`. If the ledger already holds a different callback with the same `task` and `sequence`, do not copy the new one. Ask the thread to send the current state with a higher number.
3. Read the state of each open PR. If the user or you merged one, add its task to `merged`.
4. Run `next`. Perform each action, and add it to `sent` immediately after it succeeds. Before you launch a thread, look for its title with `t3_thread_list`, because an earlier turn can have stopped after the launch. If the thread exists, only add the action to `sent`.
5. If a producer published a revision that is not approved, compare it with the approved plan. Approve it yourself only if the scope, the acceptance bar, and every public API stay as the user approved them. Otherwise, ask the user. To approve it, change `contractRevision` in each affected dependency.
6. Run `next` again after each approval or merge, until `actions` is empty.

A blocked producer stops only the tasks whose dependency on it is `blocked` or `stale`. Keep every other thread running while you handle the blocker.

### Choose the workspace base

`stackOn` lists the branches of the producers that have not merged.

- If the list is empty, start from `origin/<default>`.
- If the list has one branch, or one branch contains all the others, stack the worktree and the PR on that branch.
- Otherwise, start from `origin/<default>`, and tell the thread to merge each listed branch into its own branch before it edits. The PR targets the default branch, and its body lists the producer PRs that must merge first.

## Work without the command

The command needs Node.js 22 or later, and the contract digest needs the full plugin. If you do not have both, launch a consumer only after every producer is `done` with high confidence and clean reviews. Then require the integration check on the producer commit that the consumer branch contains. If that producer changes later, pause the consumer and require the check again.
