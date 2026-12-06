# Step 8: Review

Run independent reviews before reporting `done`. Never self-approve.

If your harness can't spawn subagents, as with a Claude Code subagent, no independent reviewer can run from here. Report `review-pending` with the branch, `head` SHA, and Verify output, and let your parent run the review.

## 1. Independent code review (`dual-lens` or `council`)

Choose the code-review path based on the kickoff `Review gate` and branch risk:

- **Default (`dual-lens`)**:
  1. Gather the scoped branch diff (`git diff <base>...HEAD`) and list of changed files.
  2. Dispatch **two parallel read-only reviewers** in the same turn using the `code-review` model from your Delegation Roles (via `delegate_task`, or the `gbstack:quality-reviewer` plugin agent / native read-only subagent when matching your own provider, model, and settings):
     - **Correctness and security pass**: pass `lens: correctness` and instruct the reviewer to read `<gb-agent-skill-dir>/references/review-correctness.md` and `<gb-agent-skill-dir>/references/unslop.md`.
     - **Code-quality and maintainability pass**: pass `lens: quality` and instruct the reviewer to read `<gb-agent-skill-dir>/references/review-quality.md`, `<gb-agent-skill-dir>/../engineering-principles/SKILL.md`, and `<gb-agent-skill-dir>/references/unslop.md`.
  3. Synthesize both reports, deduplicating overlapping findings and weighting issues flagged by both reviewers highest.

- **High-stakes (`council`)**:
  - Run `skills/council/SKILL.md` **instead of** the `dual-lens` pass when the kickoff flags `Review gate: council`, the user asks for `council`, or the branch introduces an unexpected high-risk boundary (auth/security, data migration, public API break) or hits a design deadlock.
  - Follow `council`'s three-provider flagship rule and PR `## Council review` score table. If fewer than three providers are available in `orchestrator_capabilities`, report `needs-decision` to your report target instead of silently downgrading. When you run solo, ask the user.

## 2. UI review (when the PR touches UI)

If the PR modifies UI (components, pages, styles, layout, motion, or interactions):
1. Delegate `/ui-review` via `delegate_task` (or the `gbstack:ui-reviewer` plugin agent when running on the `ui-review` model) using the `ui-review` role model (default `antigravity/gemini-4-neon` at `medium` effort; if unavailable, report `needs-decision` to your report target rather than switching models silently).
2. If `/ui-review` or its companion skills (`design-taste-frontend`, `emil-design-eng`) are not installed, run an independent read-only UI reviewer that checks layout, overflow, contrast, responsive viewports, keyboard focus, and interactive states in a live browser if available (or marks the verdict `degraded: static-only` when no runnable app is available).

## 3. Fix loop and gate

- Fix every blocking finding from code review and UI review, re-run verification (`verify.md`), commit, push, and re-check with fresh independent reviewer(s).
- **Cap: 2 internal fix rounds.** If blocking findings remain after 2 rounds, or if you can spawn subagents but no independent reviewer can run, stop and report `blocked` with the exact findings.
- Once all reviewers pass with no unresolved blockers, send the report as `SKILL.md` step 4 describes.

*Done when independent code review (and UI review if applicable) return clean verdicts on the pushed `HEAD` SHA and the report reaches its target.*
