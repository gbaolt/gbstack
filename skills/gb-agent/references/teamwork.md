# Peer Teamwork Protocol

Use this protocol when running as a lead or specialist thread alongside sibling threads (launched by `/orchestrate`, `/orchestrate-poteto`, or `/teamwork`).

## When to message a sibling directly

Message a sibling thread directly via `t3_thread_send` when:
- **Contract or interface check**: You need to confirm or agree on an API payload, shared type, event name, route, or schema boundary owned by another thread.
- **Shared discovery**: You uncover a broken test fixture, environment quirk, or renamed symbol that affects another active thread.
- **Handoff**: Your branch exposes an upstream commit that another thread is waiting on. If the kickoff lists a dependency for it, also send the coordinator the callback below. A peer note alone does not start or resume a consumer.

## When to message the coordinator instead

Escalate to the coordinator thread (`orchestratorThreadId`) instead of messaging a sibling when:
- Work requires expanding or changing your disjoint write scope.
- Two siblings disagree on a design or contract decision after two exchanges.
- A sibling is unresponsive or blocked on a product decision.

- You publish or change a contract that a dependency record names, or you need a change to one that you consume.

## Work with a dependency record

Your kickoff lists the dependency records of your task. [`dependencies.md`](../../orchestrate/references/dependencies.md) defines the records, the callback object, and the contract digest. The coordinator decides when a consumer starts, pauses, or resumes. If the kickoff says that the coordinator has no ledger, send the same facts as prose.

### Publish a contract

If another task consumes your contract, publish it before you write the implementation:

1. Write the types, the fixtures, and the contract checks. Compute the contract digest.
2. Run each check in `acceptanceChecks`, and record its result with the contract digest as `inputDigest`.
3. Commit the contract files on your feature branch. This commit comes before the delivery gate, so do not open a PR for it. Push the branch only if a consumer runs on another machine.
4. Send a callback with the status `contract-ready`, the commit as `head`, the `contract`, and the check results. Then continue your work.

To change a published contract, increase `contractRevision` and repeat these steps. Do this even for a small change to a type or a fixture. The coordinator pauses the consumers until it approves the new revision.

### Consume a contract

- Work only against the contract revision in your newest message from the coordinator. If its `live` field is false, use the types and fixtures, and do not claim that the real path works.
- If the coordinator pauses you, stop and keep your edits. Mark every check and review that used the old contract as `stale`, and end your turn.
- If the coordinator resumes you, merge the new producer commit, update your code, and run the stale checks and reviews again.
- If your work is finished and a producer is not `live`, send a callback with the status `blocked` and name the producer. Do not open a PR. The coordinator sends you the producer commit when it is ready.

### Integrate the producer commit

Do these steps for each producer whose `live` field is true, and before you report `done`:

1. Merge the producer's `head` into your branch, unless your branch already contains it.
2. Add `verify:integration-<producer>` to the check manifest, list it in `required`, and do not give it `inputs`. The check runs your code against the producer's real code, not against fixtures.
3. Freeze a new candidate, and run Verify, Review, and the delivery gate on it.
4. Send a callback with your new `head`, the `contracts` that you used, and the integration result. Set the callback's `inputDigest` to the one that `candidate.mjs gate --committed` prints.

## Resolving a sibling's `threadId`

Kickoffs list the planned sibling table (PR or role, thread title, write scope). Resolve a sibling's `threadId` on demand:

1. Call `t3_thread_list` for the current project.
2. Match the sibling's thread title from your kickoff table to its `threadId`.
3. Send one concise message via `t3_thread_send` using the format below.

## Message format

```markdown
Peer note from <your PR / role> (<your branch>):
- Topic: <contract | discovery | handoff>
- Details: <concrete fact, file:line, or proposed interface>
- Ask: <specific confirmation or action needed, or "FYI only">
```

## Guardrails

- **Respect write boundaries**: Never edit files outside your own write scope, even if a sibling asks. Request the change from the owning thread instead.
- **Keep exchanges tight**: Resolve peer questions in at most two round-trips. If still unresolved, escalate to the coordinator with both positions.
- **Reply promptly to incoming peer notes**: When a sibling messages you via `t3_thread_send`, answer with concrete file paths, types, or branch state before continuing unrelated work.
