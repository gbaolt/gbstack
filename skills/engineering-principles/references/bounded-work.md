# Bounded work

Applies to paths that grow with input: request handlers, loops over user data, queries, list rendering, and background jobs.

- Know the complexity. Replace nested loops over the same collection, a `find` inside a `map`, and repeated linear scans with a map or an index.
- Avoid N+1. Batch queries and network calls, and fetch related data in one round trip.
- Bound everything that grows. Paginate lists, cap batch sizes, stream large payloads, give caches an eviction policy, and give queues a limit.
- Run independent I/O concurrently, with a concurrency limit.
- This principle is about avoiding accidental cost. Do not tune code that is not hot. Measured performance work goes to the `perf-issue` role.
