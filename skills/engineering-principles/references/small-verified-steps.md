# Small verified steps

Applies to multi-step work: migrations, sweeps, runs of similar edits, and stacked commits.

- Split the work into units that each end in a check that can fail, such as a test, a typecheck, a build, or script output.
- Pass each unit's check before you start the next, so a failure points at one change.
- Order the units so each one leaves the system working, and commit at those points.
- For the same edit across many files, write a codemod or script and run it. The script is what the reviewer reruns.
