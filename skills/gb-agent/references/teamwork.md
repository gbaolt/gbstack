# Peer Teamwork Protocol

Use this protocol when running as a lead or specialist thread alongside sibling threads (launched by `/orchestrate`, `/orchestrate-poteto`, or `/teamwork`).

## When to message a sibling directly

Message a sibling thread directly via `t3_thread_send` when:
- **Contract or interface check**: You need to confirm or agree on an API payload, shared type, event name, route, or schema boundary owned by another thread.
- **Shared discovery**: You uncover a broken test fixture, environment quirk, or renamed symbol that affects another active thread.
- **Handoff**: Your branch exposes a contract or upstream commit that another thread is waiting on.

## When to message the coordinator instead

Escalate to the coordinator thread (`orchestratorThreadId`) instead of messaging a sibling when:
- Work requires expanding or changing your disjoint write scope.
- Two siblings disagree on a design or contract decision after two exchanges.
- A sibling is unresponsive or blocked on a product decision.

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
