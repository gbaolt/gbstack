# Step 8: Review

Run independent reviews before reporting `done`. Never self-approve.

## 1. Dual-lens independent code review

1. Gather the scoped branch diff (`git diff <base>...HEAD`) and list of changed files.
2. Dispatch **two parallel read-only reviewers** in the same turn using the `code-review` model from your Delegation Roles (via `delegate_task`, or the `orchestrate:quality-reviewer` plugin agent / native read-only subagent when matching your own provider, model, and settings):
   - **Correctness and security pass**: pass `lens: correctness` and instruct the reviewer to read `<orchestrate-skill-dir>/references/review-correctness.md` and `<orchestrate-skill-dir>/references/unslop.md`.
   - **Code-quality and maintainability pass**: pass `lens: quality` and instruct the reviewer to read `<orchestrate-skill-dir>/references/review-quality.md` and `<orchestrate-skill-dir>/references/unslop.md`.
3. Synthesize both reports, deduplicating overlapping findings and weighting issues flagged by both reviewers highest.

## 2. UI review (when the PR touches UI)

If the PR modifies UI (components, pages, styles, layout, motion, or interactions):
1. Delegate `/ui-review` via `delegate_task` (or the `orchestrate:ui-reviewer` plugin agent when running on the `ui-review` model) using the `ui-review` role model (default `antigravity/gemini-4-neon` at `medium` effort; if unavailable, report `needs-decision` to the orchestrator rather than switching models silently).
2. If `/ui-review` or its companion skills (`design-taste-frontend`, `emil-design-eng`) are not installed, run an independent read-only UI reviewer that checks layout, overflow, contrast, responsive viewports, keyboard focus, and interactive states in a live browser if available (or marks the verdict `degraded: static-only` when no runnable app is available).

## 3. Fix loop and gate

- Fix every blocking finding from code review and UI review, re-run verification (`verify.md`), commit, push, and re-check with fresh independent reviewer(s).
- **Cap: 2 internal fix rounds.** If blocking findings remain after 2 rounds, or if no independent reviewer can run, stop and report `blocked` to the orchestrator with the exact findings.
- Once all reviewers pass with no unresolved blockers, send the required callback to the orchestrator via `t3_thread_send`.

*Done when independent code review (and UI review if applicable) return clean verdicts on the pushed `HEAD` SHA and the orchestrator callback is sent.*
