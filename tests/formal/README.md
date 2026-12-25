# Test the formal check runner

These tests run the files that `/setup-formal-verify` copies into a project. The fixture is a retry queue with two workers and one job. You need Node.js 22 or later and Git.

1. Run the tests from the repository root:

	```sh
	node --test tests/formal/formal-check.test.mjs
	```

2. To include the TLC test, install Java 11 or later and download [the TLC 1.7.4 jar](https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar).
3. Set `TLA2TOOLS_JAR` to the path of the jar, then run the same command.

Without `TLA2TOOLS_JAR`, Node.js reports the TLC test as skipped. A skipped test is not a pass. The other tests still run the real queue under every order of its atomic steps, within the bounds in `fixtures/job-retry/skills/job-retry/coverage.json`.

The fixture has two formal skills:

- `job-retry` runs `src/job-queue.mjs` itself, so it fails when you replace that file with `broken/job-queue.mjs`.
- `job-retry-model` checks a TLA+ model, so it reports `stale` after the same replacement.
