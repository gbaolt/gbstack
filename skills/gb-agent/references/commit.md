# Step 5: Commit

Create clean, reviewable commit(s) from the verified working tree.

1. Confirm you are on a feature branch, not the default branch. If you are on the default branch, create a feature branch first.
2. Inspect `git status` and `git diff` to ensure no stray files, temporary artifacts, secrets, or unrelated edits are staged.
3. Stage only files belonging to this PR's write scope.
4. Write concise, declarative commit message(s) explaining **why** the change exists and what changed (follow the repo's commit convention if one exists).
5. Confirm `git status` is clean after committing.

*Done when all intended changes are committed on the branch and the working tree is clean.*
