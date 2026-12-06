# Model the domain

Applies when code branches on a kind, state, or type, or when the same assumption shows up in several files.

- Encode the variation in one structure. Use a table or registry for kinds, a state machine for lifecycles, a discriminated union with an exhaustive match for variants, and a reducer for state driven by events.
- The test is that a new kind or state touches one place plus its tests. If it needs edits in several files, centralize it.
- Let the compiler or one exhaustive match catch a missing case. A `default` branch that silently does nothing hides it.
- Do not bolt new conditionals, booleans, or nullable modes onto a busy flow. Move the case into the structure.
- Two cases with no sign of a third can stay a plain `if`.
