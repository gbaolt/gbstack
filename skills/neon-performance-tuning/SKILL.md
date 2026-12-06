---
name: neon-performance-tuning
description: Cut the bytes an application sends and receives over the wire by at least 50%, with a swarm of perf-issue workers (gemini-4-neon by default) and one PR per accepted win. Use for /neon-performance-tuning.
disable-model-invocation: true
---

# Neon performance tuning

You coordinate. Workers find and build the savings, and you measure every one of them yourself before you accept it. Run as a gb-agent lead: read `../engineering-principles/SKILL.md` and `../gb-agent/references/unslop.md` first.

## Defaults

The prompt can override any of these.

- **Target**: the app in the current repository, built for production and served locally the way production serves it.
- **Scenario**: the first load of the main routes plus the main user flow's API calls.
- **Goal**: median total bytes at least 50% below the baseline.
- **Stop**: the goal is met, a round accepts no win, or three rounds have run.
- **Merging**: open each PR ready for review. Never merge.

## Measure with `scripts/wire-bytes.mjs`

Run it from a checkout with dependencies and `playwright` installed:

```bash
node <this skill dir>/scripts/wire-bytes.mjs <url> --scenario <scenario.mjs> --runs 5 --out <file.json>
```

Each run uses a fresh browser context with an empty cache and blocked service workers. It counts request and response bytes, headers included, per category: `document`, `script`, `style`, `image`, `font`, `api`, `media`, and `other`.

Trust a measurement only when `failedRequests`, `unfinishedRequests`, and `unmeasuredRequests` are 0 and `spreadBytes` is under 2% of `medianBytes`. When it fails, read `failedUrls` and `unfinishedUrls` in `samples`. Make the scenario wait for requests the user flow needs. Pass `--ignore <regex>` for streams, long polls, and analytics beacons, and list every ignore in the baseline PR. WebSocket traffic is not counted, and `webSockets` reports how many opened. Header sizes are uncompressed, so over HTTP/2 they overstate what the wire carries.

## Steps

### 1. Baseline

1. Find out how production serves the app: its host or CDN, and the `content-encoding` and cache headers on its responses. Read them from the live site when one exists, or from the deploy config.
2. Build for production and serve it locally with the same compression. A dev server skips minification and compression, and a bare preview server may skip compression that production applies. Either one measures the wrong build.
3. Write the scenario as a module that default-exports `async (page, url) => {}`.
4. Measure five runs and save `baseline.json`.
5. Commit the scenario on `wire/baseline`, push, and open a PR. The PR body gives the baseline bytes per category, how production serves the app, every `--ignore`, and the command that reproduces the numbers.

*Done when the baseline passes the trust check and its PR is open.*

### 2. Partition

Each round has a base branch. Round 1 uses `wire/baseline`. A later round uses `wire/combined-r<n-1>` from step 5. Spawn one worker per slice whose category holds at least 5% of the base's bytes. In round 1, always spawn `transport`.

| Slice | Category | Where the bytes usually go |
| --- | --- | --- |
| `transport` | all | Missing Brotli or gzip on text, oversized cookies, redirects |
| `script` | `script` | No code splitting, unused or duplicate dependencies, legacy polyfills, unminified output |
| `style` | `style` | Unused CSS, unminified output |
| `image` | `image` | Legacy formats, images larger than their rendered size, eager loading below the fold |
| `font` | `font` | No subsetting, formats other than WOFF2, unused weights |
| `api` | `api` | Fields the client never reads, missing pagination, repeated calls |
| `document` | `document` | Large inlined data, oversized server-rendered payloads |

Keep write scopes disjoint. The bundler config belongs to `script`. Server and host config belong to `transport`. A worker that needs a change in a file it does not own reports the change as an idea instead of making it.

### 3. Fan out

Check out the round's base branch, then start every worker in one message. Spawn each one as a gb-agent delegate on the `perf-issue` role model, per gb-agent's [delegate rules](../gb-agent/SKILL.md#spawn-code-writing-work-as-gb-agent-delegates), in its own worktree. With T3 `delegate_task`, pass `isolation: "worktree"`. `perf-issue` defaults to `antigravity/gemini-4-neon` at medium effort. Give each worker its own port, and use this brief:

```text
/gb-agent delegate
Read <absolute path to ../gb-agent/SKILL.md> and follow its Delegate mode.

Task: cut the bytes the <slice> slice sends and receives over the wire, without changing behavior.
Write scope: <files and config that own the slice>
Base: <branch>. Already accepted: <PR links, or "none">. Find savings beyond these.
Base bytes for <category>: <bytes and requests from the base measurement>
Serve: install dependencies, build for production, and serve on port <port> with the same compression as production: <how>.
Measure with: <the exact wire-bytes command against http://localhost:<port>>
Acceptance bar: lower median total bytes than the base, the repository's tests pass, and the measurement passes the trust check.
Report: the diff summary, your before and after JSON, each idea you tried and rejected with its measured effect, and changes you need in files you do not own.
```

### 4. Accept each win as it arrives

Handle each report when it lands. Do not wait for the whole round.

1. Stop the worker's server. In its worktree, build and serve on a port no other server uses, then measure five runs yourself. Never accept a worker's number on its own.
2. Accept the change when its median total drops below the base by more than the base spread and by at least 1% of the baseline, tests pass, and the trust check passes. Name which requests shrank and by how much. Accept a `transport` change only when it lives in config that production uses.
3. Commit on `wire/<slice>-r<round>`, push, and open a ready PR against the round's base branch. Its body gives the before and after bytes per category and the command that reproduces them.
4. Run gb-agent's [Review step](../gb-agent/references/review.md) on the PR, without the orchestrator callback. After any review fix, re-measure and update the PR body.

### 5. Combine and loop

1. Merge the round's accepted branches into its base on a new branch, `wire/combined-r<round>`. If a merge conflicts, resolve it and run the repository's tests.
2. Measure five runs. If any accepted PR's saving disappears in the combined build, say which one in the report.
3. Stop when the combined median is at least 50% below the baseline, or when a stop rule from Defaults applies.
4. Otherwise push `wire/combined-r<round>` and start the next round from step 2 with it as the base. Its branch holds only merges of PRs that are already open, so each next-round PR shows only its own change. The operator lands round 1's PRs before round 2's.

### 6. Report

Give the baseline and combined medians, a row per PR with its saving and round, and the ideas workers rejected. If the goal was missed, name what holds the remaining bytes, such as third-party scripts the repository does not control, and what it would take to cut them.
