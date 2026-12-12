---
name: maintain-verify
description: Audit and update a project's .agents/skills/verify/ skill and scripts against recent code changes. Use for /maintain-verify or when asked to update or audit the verify skill.
disable-model-invocation: true
---

# Maintain verify

Keep a project's `.agents/skills/verify/` skill and scripts accurate as the app changes, while spending as few tokens as possible.

## Outcomes

End every run with one of these statuses:

- `clean` means every audited feature passed source and live checks with no edits needed.
- `changed` means you updated `.agents/skills/verify/` (or `.claude/skills/verify/`) and proved every fix live.
- `blocked` means checks could not complete or a fix could not be proven. State the exact blocker.

## Edit scope

Edit only files inside `.agents/skills/verify/` and `.claude/skills/verify/`. Never edit product code. If a script fails because the app is broken, record the failure as a product bug for the user instead of weakening the check.

## Steps

### 1. Locate the skill

Read `.agents/skills/verify/SKILL.md`. If it does not exist, stop and tell the user to run `/setup-verify`.

### 2. Scope the audit

Read the `Last verified commit` SHA from `.agents/skills/verify/SKILL.md`.

- If the user passed `--full` or the SHA is missing or invalid, audit every feature in the feature table.
- Otherwise run `git diff --name-only <sha>..HEAD`. Select every feature whose `Source paths` overlap the changed files, plus any new user-facing route, command, or endpoint added in the diff.

If no feature overlaps the diff and no new user-facing entry point was added, run `doctor` and one smoke `drive` check, update `Last verified commit` to `HEAD`, and report `clean`.

### 3. Check source drift

Read the source files for each selected feature. When several features changed, fan out read-only subagents so each subagent inspects one feature and returns changed selectors, commands, startup rules, or new user-facing paths.

### 4. Run the live pass

Run all live checks from the coordinator:

1. Run `doctor`. If `doctor` fails because of script drift, fix `doctor` and retry once before reporting `blocked`.
2. Run `drive` on each selected feature.
3. Run `cleanup` after every failed attempt and after the final run.
4. Confirm that captured evidence files survive `cleanup`.

If a feature cannot be reached because of a missing prerequisite such as auth or external state, note the exact prerequisite and route in the feature table's `Notes` column.

### 5. Update the skill and commit SHA

Apply every proven script or table fix. Re-run `drive` and `cleanup` on every script you edited before finishing. Keep `.agents/skills/verify/SKILL.md` under 60 lines. When the outcome is `clean` or `changed`, update `Last verified commit` to the current `HEAD` SHA.

### 6. Report

Report the outcome (`clean`, `changed`, or `blocked`), the features checked, the files changed, any product bugs found, and the updated commit SHA.
