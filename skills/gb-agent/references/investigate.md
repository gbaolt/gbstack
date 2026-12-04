# Step 2: Investigate

Understand the existing system and design the change before editing code.

1. Inspect the starting pointers and surrounding callers, types, tests, and conventions. For broad codebase surveys or large files, delegate read-only exploration to a `research` subagent with concrete questions and file pointers.
2. For bugs, reproduce first and trace the failure back to its root cause.
3. For performance issues, establish a baseline measurement and identify the actual bottleneck before designing an optimization.
4. Design the change:
   - Name the data shapes, types, and module boundaries up front.
   - Identify existing canonical helpers to reuse and dead code to delete first.
   - Plan the exact files to edit (all inside your disjoint write scope) and how you will verify the result.

*Done when root cause or architecture is confirmed from real code (not guesswork) and you have a concrete edit and verification plan.*
