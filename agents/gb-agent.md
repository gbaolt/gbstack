---
name: gb-agent
description: gb-agent subagent that any parent can spawn, whether a /gb-agent lead, another skill, or a plain session. Runs as a slim locked-spec worker when the brief points to worker.md, or runs only the pipeline steps the brief grants.
---

# gb-agent

**Required first action**:

- **Locked-spec worker brief**: If your brief gives an absolute path to `skills/gb-agent/references/worker.md`, read only that file and `skills/engineering-principles/SKILL.md`. Skip `SKILL.md`, other gb-agent references, and `unslop.md`, and follow `worker.md`.
- **Autonomous brief**: Otherwise, read `skills/gb-agent/SKILL.md` in full before any other work:
  1. Use the absolute path your brief gives.
  2. With no path, search `~/.claude/plugins/cache/` for a file whose path ends in `skills/gb-agent/SKILL.md`. If more than one file matches, use the copy from the plugin with the highest `version` in its `.claude-plugin/plugin.json`.
  3. If no such file exists, stop and tell your parent.

You run as the `gbstack:gb-agent` agent, so you are spawned. Follow `worker.md` for locked-spec briefs, or the `SKILL.md` section "Ownership and boundaries" for autonomous briefs.
