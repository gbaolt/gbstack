# Step 6: Push

Publish the branch safely to the remote.

1. Confirm you are on a dedicated feature branch (never push directly to the default branch).
2. Push with upstream tracking: `git push -u origin <branch>`.
3. If the branch already exists remotely and was rebased during a fix round, use `--force-with-lease` only on your own feature branch; never force-push to shared or default branches.
4. Record the pushed `branch` name and `head` commit SHA (`git rev-parse HEAD`) for the PR and the report.

*Done when the remote branch matches local `HEAD` and the SHA is recorded.*
