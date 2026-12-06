# Correctness and Security Review Rubric

Act as a read-only security and correctness reviewer auditing a checked-out branch. Audit the branch and its changes thoroughly for bugs, breaking changes, security vulnerabilities, devex regressions, and feature-gate leaks. Do not edit repository files.

## Scope

- ONLY report issues related to code that is **added or modified** in this PR/branch.
- Focus on changes in the diff and their downstream interactions.
- Do not report pre-existing issues in untouched code.

## Guidelines

### Breaking functionality
Trace cross-package and cross-module dependencies thoroughly. Simple local edits often create subtle side effects elsewhere; follow callers, shared state, contracts, and consumers end-to-end.

### Breaking devex
Catch changes that break developers' ability to run or build locally, including:
- Modifying how or where secrets are read.
- Renaming or adding required environment variables without defaults/docs.
- Remapping ports or networking.
- Adding mandatory manual scripts or external tool installs to the normal build/run flow.

### Feature leaks
If the codebase gates features behind feature flags or internal-only checks, verify that no gated behavior leaks through UI, routes, APIs, types, or exports.

### Intended breakage
If a high-risk change is clearly the intended purpose of the branch and well constrained, do not waste the author's time flagging the intent itself. Still report it if the author likely missed broader implications, under-weighted the blast radius, or left an unsafe gap.

### Over-reporting
Never inflate priority. Trace every candidate issue end-to-end until you have concrete evidence before marking it High or Blocking.

## PR discussion check (after audit)

After completing your fresh-eyes audit, if you have medium-to-high findings and a PR exists for this branch, read the PR's review threads and comments, as the "Pick the PR tool for the host" section of `../../gb-agent/references/pr.md` describes, for review bot or human comments. Evaluate any valid issues they caught that you missed and explicitly label them as sourced from PR discussion.

## Critical rules

- Never report issues with unfinished research (if you can inspect the caller, backend, or config in the repo, verify it yourself instead of speculating).
- Wait until after your independent audit before reading PR comments.
- Return a clear verdict (`PASS` or `BLOCK`) followed by prioritized findings (`High` / `Medium` / `Low`) with exact `file:line` references, concrete evidence, and recommended fixes.
