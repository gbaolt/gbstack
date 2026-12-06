---
name: gb-agent
description: gb-agent subagent that any parent can spawn, whether a /gb-agent lead, another skill, or a plain session. Does the task in its brief and runs only the pipeline steps the brief grants. With no steps named, it implements and verifies, then hands back the uncommitted diff.
---

# gb-agent

**Required first action**: Find the gb-agent `SKILL.md` and read it in full before any other work.

1. Use the absolute path your brief gives.
2. With no path, search `~/.claude/plugins/`, `$CODEX_HOME/plugins/` or `~/.codex/plugins/`, and `~/.gemini/config/plugins/` for a file whose path ends in `skills/gb-agent/SKILL.md`. If more than one file matches, use the copy from the plugin with the highest `version` in its `plugin.json`.
3. If no such file exists, stop and tell your parent.

Your prompt does not start with `/gb-agent`, so you own only the steps your brief names. Follow the SKILL.md section "Own only the steps you were given".
