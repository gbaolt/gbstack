# Orchestrate Skills

Agent skills for orchestrating parallel `/poteto-mode` PR threads in T3 Code and running real-browser UI reviews.

## Installation

Install via [skills.sh](https://skills.sh/gbaolt/orchestrate):

```bash
npx skills add gbaolt/orchestrate
```

Or install as a Claude Code plugin:

```bash
/plugin marketplace add gbaolt/orchestrate
/plugin install orchestrate@gbaolt
```

## Skills

### User-invoked

- **[orchestrate](./skills/orchestrate/SKILL.md)**: Lead-of-leads dispatcher for T3 Code. Slices work into disjoint Wave 1 and Wave 2+ PRs, spawns parallel `/poteto-mode` threads in isolated git worktrees, receives autonomous `t3_thread_send` callbacks, steers on medium confidence (capped at 2 rounds), and auto-stacks Wave 2+ branches when Wave 1 finishes.

### Model-invoked

- **[ui-review](./skills/ui-review/SKILL.md)**: Read-only visual and interaction UI reviewer combining `design-taste-frontend` (App Screen vs. Marketing Page + live-browser `inspect.mjs` / `lint.mjs`) and `emil-design-eng` (motion, transitions, tactile feedback, and `Before | After | Why` fixes). Defaults to `antigravity/gemini-4-neon` (`medium` effort) and asks the user before switching models if unavailable.

## Prerequisites

- `/orchestrate` expects **T3 Code** thread tools (`t3_thread_list`, `t3_thread_launch` / `create_threads`, `t3_thread_read`, `t3_thread_send`, `t3_thread_organize`) and the **pstack** plugin (`poteto-mode`, `thermos`).
- `/ui-review` pairs with [`design-taste-frontend`](https://skills.sh) and [`emil-design-eng`](https://skills.sh).

## License

MIT
