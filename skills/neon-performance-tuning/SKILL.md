---
name: neon-performance-tuning
description: Cut the bytes an application sends and receives over the wire by at least 50%, with a swarm of perf-issue workers (gemini-4-neon by default) and one PR per accepted win. Use for /neon-performance-tuning.
disable-model-invocation: true
---

# Neon performance tuning

You coordinate. Workers find and build the savings, and you measure every one of them yourself before you accept it. Run as a gb-agent lead: read `../engineering-principles/SKILL.md` and `../gb-agent/references/unslop.md` first.

## Defaults

The prompt can override any of these.

- **Target**: the app in the current repository, built and served locally in production mode.
- **Scenario**: the first load of the main routes plus the main user flow's API calls.
- **Goal**: median total bytes at least 50% below the baseline.
- **Stop**: the goal is met, a round accepts no win, or three rounds have run.
- **Merging**: open each PR ready for review. Never merge.

## Measure with `scripts/wire-bytes.mjs`

Run it from the target repository, which must have `playwright` installed:

```bash
node <this skill dir>/scripts/wire-bytes.mjs <url> --scenario <scenario.mjs> --runs 5 --out <file.json>
```

Each run uses a fresh browser context with an empty cache and blocked service workers. It counts request and response bytes, headers included, per category: `document`, `script`, `style`, `image`, `font`, `api`, `media`, and `other`. Trust a measurement only when `failedRequests` and `unfinishedRequests` are 0 and `spreadBytes` is under 2% of `medianBytes`. WebSocket traffic is not counted, and `webSockets` reports how many opened.

## Steps

### 1. Baseline

1. Build the app for production and serve it locally. A dev server skips minification and compression, so its numbers measure the wrong build.
2. Write the scenario as a module that default-exports `async (page, url) => {}`.
3. Measure five runs and save `baseline.json`.
4. Commit the scenario on `wire/baseline`, push, and open a PR whose body gives the baseline bytes per category and the command that reproduces them. Every worker branch and PR starts from `wire/baseline`.

*Done when the baseline passes the trust check above and its PR is open.*

### 2. Partition

Spawn one worker per slice whose category holds at least 5% of baseline bytes. Always spawn `transport`.

| Slice | Category | Where the bytes usually go |
| --- | --- | --- |
| `transport` | all | Missing Brotli or gzip on text, oversized headers and cookies, redirects |
| `script` | `script` | No code splitting, unused or duplicate dependencies, legacy polyfills, unminified output |
| `style` | `style` | Unused CSS, unminified output |
| `image` | `image` | Legacy formats, images larger than their rendered size, eager loading below the fold |
| `font` | `font` | No subsetting, formats other than WOFF2, unused weights |
| `api` | `api` | Fields the client never reads, missing pagination, repeated calls |
| `document` | `document` | Large inlined data, oversized server-rendered payloads |

### 3. Fan out

Check out `wire/baseline`, then start every worker in one message. Use T3 `delegate_task` with `isolation: "worktree"` on the `perf-issue` role model, which defaults to `antigravity/gemini-4-neon` at medium effort. Use this brief:

```text
/gb-agent delegate
Read <absolute path to ../gb-agent/SKILL.md> and follow its Delegate mode.

Task: cut the bytes the <slice> slice sends and receives over the wire, without changing behavior.
Write scope: <files and config that own the slice>
Baseline for <category>: <bytes and requests from baseline.json>
Measure with: <the exact wire-bytes command>
Acceptance bar: lower median total bytes, the repository's tests pass, and the measurement passes the trust check.
Report: the diff summary, your before and after JSON, and each idea you tried and rejected with its measured effect.
```

### 4. Accept each win as it arrives

Handle each report when it lands. Do not wait for the whole round.

1. In the worker's worktree, rebuild and measure five runs yourself. Never accept a worker's number on its own.
2. Accept the change when median total bytes drop by more than the baseline spread and by at least 1% of baseline, tests pass, and the trust check passes. Name which requests shrank and by how much.
3. Commit on `wire/<slice>`, push, and open a ready PR against `wire/baseline`. Its body gives the before and after bytes per category and the command that reproduces them.
4. Run gb-agent's [Review step](../gb-agent/references/review.md) on the PR.

### 5. Combine and loop

1. Merge every accepted branch into a local branch that you never push, and measure five runs.
2. Stop when the combined median is at least 50% below baseline, or when a stop rule from Defaults applies.
3. Otherwise start the next round from step 2. Rank slices by the combined ledger and start workers from `wire/baseline` again, so each PR stays independent of the others.

### 6. Report

Give the baseline and combined medians, a row per PR with its saving, and the ideas workers rejected. If the goal was missed, name what holds the remaining bytes, such as third-party scripts the repository does not control, and what it would take to cut them.
