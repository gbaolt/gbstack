# Replay dependency callbacks

Use this guide to check that `/orchestrate` and `/teamwork` start work only when its dependencies allow. [`dependencies.md`](../../../skills/orchestrate/references/dependencies.md) defines the ledger and the callbacks.

Nobody has run these tests or the replay yet. No result and no baseline measurement exist.

You need Node.js 22 or later. You do not need pstack, a solver, or T3 Code for the tests.

## Run the tests

Run this command from the root of this repository:

```sh
node --test "tests/workflow/dependencies/*.test.mjs"
```

The tests replay made-up callbacks against `fixtures/orders-ledger.json`. Two tasks depend on `orders-api`. `orders-client` needs its contract, and `orders-report` needs its behavior. `docs-site` depends on nothing.

| Requirement | What the tests assert |
| --- | --- |
| One launch for each eligible task | Every order of four callbacks, one of them a duplicate, gives one launch for each task and the same final state. |
| No launch for a blocked task | `orders-report` does not start until `orders-api` delivers. A contract check that did not pass starts no consumer. |
| No delivery with obsolete fixtures | A result that used an old contract, an old producer commit, or an old integration check cannot deliver. |
| A failed producer leaves unrelated work active | `docs-site` receives no pause and can deliver while `orders-api` is blocked. |
| No auto-merge for stacked work | `autoMergeAllowed` stays false until the producer merges. |

The tests cover the decisions of the script. They do not show that a coordinator records callbacks and performs actions correctly.

## Replay with real threads

1. Run `/orchestrate` in T3 Code on a disposable repository, with a plan that has the four tasks in the fixture.
2. Ask the `orders-api` thread to send its `contract-ready` callback twice. Confirm that one `orders-client` thread exists and that no `orders-report` thread exists.
3. Ask the `orders-api` thread to publish a new contract revision. Confirm that the coordinator pauses `orders-client` and that `docs-site` keeps working.
4. Approve the revision. Confirm that `orders-client` runs its checks again before it reports `done`.
5. Confirm that the coordinator does not merge the `orders-client` PR while the `orders-api` PR is open.
6. Record every thread that started, and save the ledger outside the repository as evidence.
