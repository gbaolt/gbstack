---
name: neon-performance-tuning
description: Hand a performance goal to the perf-issue model (gemini-4-neon by default), which cuts the bytes an app sends and receives over the wire by at least 50% and opens one benchmarked PR per win. Use for /neon-performance-tuning.
disable-model-invocation: true
---

# Neon performance tuning

## Hand off unless you are the perf-issue model

Resolve the `perf-issue` role as step 1 of gb-agent's pipeline does. It defaults to `antigravity/gemini-4-neon`. This skill doesn't fall back to the parent model. If the `perf-issue` model is unavailable, tell the user and stop. This skill runs it at high effort unless the user names another effort. If you run on that model, skip to Goal. Otherwise start one T3 `delegate_task` with `isolation: "worktree"`, and pass the role's provider and model, with that effort, as target options. Use this brief, then report the task ID and stop:

```text
/gb-agent
Read <absolute path to ../gb-agent/SKILL.md>. You own every step of its pipeline.
Read <absolute path to ../engineering-principles/SKILL.md>. Every change follows it.
Read <absolute path to this SKILL.md>. You are the perf-issue model, so skip its hand-off and start at Goal.
Role table: <the resolved roles, so your reviewers use the same models>
<the user's request>
```

## Goal

Run as a gb-agent that owns every pipeline step. Cut the total bytes the app sends and receives over the wire by at least 50%. Measure against the production build, served locally the way production serves it. Open one PR for each win as you find it. Branch each PR from the default branch, so its before numbers come from the default branch. Never merge. How you find the savings is up to you, and that includes fanning out subagents.

Every change follows `../engineering-principles/SKILL.md`. A byte saving never justifies breaking one. Cut real waste. Do not hand-inline assets, strip behavior or error handling, or add special cases that make the code harder to read or change. Open each PR as a draft and run gb-agent's [Review step](../gb-agent/references/review.md) on it, skipping its report. The independent reviewer judges the change against the principles. Mark the PR ready only after a clean review. A PR still blocked after two fix rounds stays a draft and goes in the final report as rejected. If the Review step returns `blocked`, `review-pending`, or `needs-decision`, report that status instead of marking any PR ready.

## Measure every PR the same way

Write a scenario module that drives the main user flow. It default-exports `async (page, url, shoot) => {}` and calls `await shoot("<name>")` on each page worth a screenshot. Measure with the bundled script, from a checkout that has `playwright` installed:

```bash
node <this skill dir>/scripts/wire-bytes.mjs <url> --scenario <scenario.mjs> --runs 5 --screenshots <dir> --out <file.json>
```

The screenshots come from one extra run that is not measured, so they never change the numbers. Both kinds of run wait for a quiet network at each `shoot()`, so they follow the same flow. Use them only when `screenshots.error` is absent and `screenshots.unsettled` is empty. Trust a measurement only when `failedRequests`, `unfinishedRequests`, `unmeasuredRequests`, and `unsettledRuns` are 0, and `spreadBytes` is under 2% of `medianBytes`. Use `--ignore <regex>` for streams and beacons, and say so in the PR.

## Each PR body has

- A before and after table of bytes per category and in total, from five runs each, with the change in percent.
- Before and after screenshots of every page the scenario visits, so a reviewer can see the app still looks right. Commit them to an orphan `perf-screenshots` branch, checked out in its own worktree, under `<pr-branch>/before/` and `<pr-branch>/after/`. Fetch and rebase before you push, since parallel work pushes there too. Embed each one by the host's raw file URL for that path, such as `https://github.com/<owner>/<repo>/blob/perf-screenshots/<path>?raw=true` on GitHub or `https://gitlab.com/<group>/<project>/-/raw/perf-screenshots/<path>` on GitLab.
- The command that reproduces the numbers.
- The tests you ran and their result, and the review verdict.

## Final report

Give the baseline and the total with every ready PR merged together locally, one row per PR with its saving, and the ideas you rejected with their measured effect. If you missed 50%, name what holds the remaining bytes and what it would take to cut them.
