# Test observable behavior

Applies when you write, change, or keep a test.

- Assert what callers or users observe: return values, output, HTTP responses, rendered text, and persisted state.
- Do not assert internals such as private calls, call order, mock call counts, or the shape of internal state. A refactor that keeps behavior keeps the tests green.
- Mock only at process boundaries, such as the network, the clock, and the filesystem. Do not mock your own modules.
- Break the behavior once and confirm the test fails.
- Name the test for the behavior, such as "rejects expired tokens", not "test validateToken".
- Delete tests that only pin implementation details.
