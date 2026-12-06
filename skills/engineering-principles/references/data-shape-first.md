# Data shape first

Applies before you write logic.

- Write the core types first. Name their invariants and which module owns and mutates each one.
- Pick the collection by how the code reads it. Use a map for lookup by key, a set for membership, and an ordered list only when order matters.
- Control flow that keeps checking shape (null checks, type sniffing, flag combinations) means the shape is wrong. Fix the shape, not the checks.
- An update that touches several pieces of state applies all of them or none.
- When concurrent actors share state, remove the sharing before you add locks.
