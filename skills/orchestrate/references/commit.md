# Step 5: Commit

Create clean, reviewable commit(s) from the verified working tree.

1. Inspect `git status` and `git diff` to ensure no stray files, temporary artifacts, secrets, or unrelated edits are staged.
2. Stage only files belonging to this PR's write scope.
3. Write concise, declarative commit message(s) explaining **why** the change exists and what changed (follow the repo's commit convention if one exists).
4. Confirm `git status` is clean after committing.

*Done when all intended changes are committed on the branch and the working tree is clean.*
