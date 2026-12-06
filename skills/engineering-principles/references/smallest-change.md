# Smallest change

Applies when you size a diff, refactor, or feel the pull to add a layer, option, or helper.

- Delete before you add. Remove dead code, stale paths, and redundant helpers in scope first, then build on the smaller base.
- Solve the stated problem. Add no flags, config, hooks, or parameters that no caller needs today.
- Reuse the canonical helper before you write a new one.
- Smallest means the fewest concepts a reader must hold, not the fewest lines. A diff that deletes a whole branch of logic beats a three-line patch that adds a special case.
- When the clean fix is larger than the task implies because the current design is wrong, make the larger change and say why in the PR or report.
