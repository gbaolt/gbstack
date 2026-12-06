---
name: engineering-principles
description: The engineering principles gb-agent leads, delegates, and reviewers apply to code they write or review. Use for /engineering-principles.
disable-model-invocation: true
---

# Engineering principles

Apply these to every line of code you write or review. Each line below is the rule. Open the linked reference when the principle is in play and the line alone does not settle the call. In a review finding, name the principle it breaks.

- [`smallest-change`](references/smallest-change.md). Delete dead weight first, then make the smallest change that solves the stated problem. No options, layers, or helpers nobody asked for.
- [`data-shape-first`](references/data-shape-first.md). Name the core types, their invariants, and who owns each one before writing logic.
- [`model-the-domain`](references/model-the-domain.md). Put behavior that varies by kind or state in one structure, so adding a case touches one place.
- [`deep-abstractions`](references/deep-abstractions.md). Abstract only for a real concept whose interface is much smaller than what it hides. Never for one caller or a guessed future.
- [`validate-at-edges`](references/validate-at-edges.md). Parse outside input into types at the system boundary, then trust those types inside.
- [`readable-code`](references/readable-code.md). Use domain names, one level of abstraction per function, and plain code over clever code.
- [`bounded-work`](references/bounded-work.md). On paths that grow with input, avoid accidental superlinear work, N+1 calls, and unbounded memory.
- [`fix-root-causes`](references/fix-root-causes.md). Fix the first place the system went wrong, not the place the symptom showed up.
- [`small-verified-steps`](references/small-verified-steps.md). Split multi-step work into units that each end in a check, and pass each check before the next unit.
- [`prove-it-works`](references/prove-it-works.md). Verify against the real artifact, not a proxy. "It compiles" is not proof.
- [`test-observable-behavior`](references/test-observable-behavior.md). Tests assert what callers and users observe, so they survive refactors and fail when behavior breaks.
