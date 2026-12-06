# Validate at edges

Applies to input from outside the process: HTTP, CLI arguments, env vars, config, files, rows another writer owns, third-party APIs, and model output.

- Parse at the edge into a typed value. Reject bad input with an error that names the field.
- Inside the system, trust the types. Skip defensive null checks and repeat validation on internal calls.
- Make illegal states unrepresentable. Prefer a union to a combination of booleans, branded types for IDs and units, and required fields when the value always exists.
- Fix the type instead of casting or using `any` to quiet the compiler.
- Keep I/O, framework code, and error translation at the edges. Core logic takes values and returns values.
- Fail loudly on a broken invariant. A silent fallback hides it.
