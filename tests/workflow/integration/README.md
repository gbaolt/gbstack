# Test the integrated workflow

These tests check that the parts of the plugin agree with each other. You need Node.js 22 or later and Git. You do not need pstack, a solver, or T3 Code.

Nobody has run these tests yet. No result exists.

1. Run the integration tests from the root of this repository:

	```sh
	node --test "tests/workflow/integration/*.test.mjs"
	```

2. Run every test in the repository, including the hook tests:

	```sh
	node --test
	```

| File | What the tests assert |
| --- | --- |
| `discovery.test.mjs` | The host manifests, the README, and `/instruction` list every skill. Relative links and their headings exist. |
| `handoffs.test.mjs` | A gate result and a contract digest pass from one script to the next. The examples in the documentation are valid input. A missing proof stops both the review and the delivery. An install with only the skills blocks a check that it cannot confirm. |

The tests do not start an agent. To check how agents behave, [replay the routing cases](../routing/README.md), [replay the dependency callbacks](../dependencies/README.md), and [compare the workflows](../../../docs/benchmarks/compare-the-workflows.md).
