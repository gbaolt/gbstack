---
name: neon-performance-tuning
description: Hand a performance goal to the perf-issue model (gemini-4-neon by default), which cuts the bytes an app sends and receives over the wire by at least 50% and opens one benchmarked PR per win. Use for /neon-performance-tuning.
disable-model-invocation: true
---

# Neon performance tuning

If you are not running on the `perf-issue` role model, hand this whole skill to it and stop. Start one T3 `delegate_task` with `isolation: "worktree"` on that model, which defaults to `antigravity/gemini-4-neon` at medium effort. Use this brief:

```text
/gb-agent
Read <absolute path to this SKILL.md> and follow it.
<the user's request>
```

Otherwise, run as a gb-agent lead and do the work yourself, as follows.

## Goal

Cut the total bytes the app sends and receives over the wire by at least 50%. Measure against the production build, served locally the way production serves it. Open one ready-for-review PR for each win as you find it. Never merge. How you find the savings is up to you, and that includes fanning out subagents.

## Measure every PR the same way

Write a scenario module that drives the main user flow. It default-exports `async (page, url) => {}`. Measure with the bundled script, from a checkout that has `playwright` installed:

```bash
node <this skill dir>/scripts/wire-bytes.mjs <url> --scenario <scenario.mjs> --runs 5 --screenshot <file.png> --out <file.json>
```

Trust a measurement only when `failedRequests`, `unfinishedRequests`, and `unmeasuredRequests` are 0, and `spreadBytes` is under 2% of `medianBytes`. Use `--ignore <regex>` for streams and beacons, and say so in the PR. When the scenario visits several pages, call `page.screenshot()` in the scenario for each one.

## Each PR body has

- A before and after table of bytes per category and in total, from five runs each, with the change in percent.
- Before and after screenshots of every page the scenario visits, so a reviewer can see the app still looks right. Upload them with the harness's attachment tool. If it has none, push them to an orphan `perf-screenshots` branch and embed their raw URLs.
- The command that reproduces the numbers.
- The tests you ran and their result.

## Final report

Give the baseline and final totals, one row per PR with its saving, and the ideas you rejected with their measured effect. If you missed 50%, name what holds the remaining bytes and what it would take to cut them.
