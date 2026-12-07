---
name: neon-performance-tuning
description: Hand a performance goal to the perf-issue model (gemini-4-neon by default), which cuts the app's primary performance metric by at least 50% using the project's verify scripts and opens one benchmarked PR per win. Use for /neon-performance-tuning.
disable-model-invocation: true
---

# Neon performance tuning

## Hand off unless you are the perf-issue model

Resolve the `perf-issue` role as step 1 of gb-agent's pipeline does. It defaults to `antigravity/gemini-4-neon`. This skill does not fall back to the parent model. If the `perf-issue` model is unavailable, tell the user and stop. This skill runs it at high effort unless the user names another effort. If you run on that model, skip to [Goal](#goal). Otherwise start one T3 `delegate_task` with `isolation: "worktree"`, and pass the role's provider and model, with that effort, as target options. Use this brief, then report the task ID and stop:

```text
/gb-agent
Read <absolute path to ../gb-agent/SKILL.md>. You own every step of its pipeline.
Read <absolute path to ../engineering-principles/SKILL.md>. Every change follows it.
Read <absolute path to this SKILL.md>. You are the perf-issue model, so skip its hand-off and start at Goal.
Role table: <the resolved roles, so your reviewers use the same models>
<the user's request>
```

## Goal

Run as a `gb-agent` that owns every pipeline step. Pick the primary performance metric that matches the app type unless the user names another metric:

- Web apps: total bytes sent and received over the wire.
- API services: response latency or payload bytes.
- CLIs and libraries: wall time or peak memory.

Cut that primary metric by at least 50% unless the user sets another target. Measure against the production build, run locally the way production runs it. Open one PR for each win as you find it. Branch each PR from the default branch so its before numbers come from the default branch. Never merge. How you find the savings is up to you, including fanning out subagents.

Every change follows `../engineering-principles/SKILL.md`. A metric gain never justifies breaking a principle. Cut real waste. Do not hand-inline assets, strip behavior or error handling, or add special cases that make the code harder to read or change. Open each PR as a draft and run gb-agent's [Review step](../gb-agent/references/review.md) on it, skipping its report. The independent reviewer judges the change against the principles. Mark the PR ready only after a clean review. A PR still blocked after two fix rounds stays a draft and goes in the final report as rejected. If the Review step returns `blocked`, `review-pending`, or `needs-decision`, report that status instead of marking any PR ready.

## Measure every PR with the project verify skill

Read `.agents/skills/verify/SKILL.md` before you measure anything.

If `.agents/skills/verify/SKILL.md` does not exist, read `../setup-verify/SKILL.md` and run it first to create and prove `.agents/skills/verify/` and `.claude/skills/verify/`. Open the generated verification skill as its own first draft PR and run gb-agent's Review step on it, so each performance PR contains only performance changes. Keep the generated scripts available locally to benchmark every performance PR.

Use the project verify scripts for every measurement:

1. Run `doctor` before measuring.
2. Run `drive` with `--runs 5` on the default branch and on the PR branch. For visual apps, also capture screenshots with `--screenshots <dir>`.
3. Run `cleanup` after every measurement run.

Trust a measurement only when `ok` is `true`, `failed` is `0`, `unsettled` is `0`, and `metrics.spread` is under 2% of `metrics.median`. Note any ignored requests or flags in the PR body.

## Each PR body has

- A before and after table of the primary metric and its category breakdown from five runs each, with the percent change.
- For visual and web apps, before and after screenshots of every screen the scenario visits. Commit them to an orphan `perf-screenshots` branch in its own worktree under `<pr-branch>/before/` and `<pr-branch>/after/`. Fetch and rebase before you push, because parallel work may push there too. Embed each screenshot by the host's raw file URL, such as `https://github.com/<owner>/<repo>/blob/perf-screenshots/<path>?raw=true` on GitHub or `https://gitlab.com/<group>/<project>/-/raw/perf-screenshots/<path>` on GitLab.
- For non-web apps such as CLIs, APIs, and libraries, the before and after JSON summary from `drive` in place of screenshots.
- The exact command that reproduces the numbers.
- The tests you ran, their result, and the review verdict.

## Final report

Give the baseline and the combined total with every ready PR merged locally, one row per PR with its improvement, and the ideas you rejected with their measured effect. If you missed the target, name what holds the remaining cost and what it would take to cut it.
