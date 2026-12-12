---
name: audit-comments
description: Audit code comments across a repository or selected scope. Remove redundant and stale comments, file issues for workarounds, record decisions in ADRs, and enforce a comment ban with a lint ratchet. Use when asked to audit or systematically remove code comments.
disable-model-invocation: true
---

# Audit comments

## Inventory the scope

Use the requested repository, directories, files, or code section. Default to the current repository's maintained source code. Follow repository guidance and keep generated and vendored code out of the default scope. Locate the existing linter, CI checks, issue tracker, ADR conventions, and project skill directory.

Use the language's parser, tokenizer, or linter to find comments, including inline and multiline comments. Keep a per-comment inventory with its original location, category, and disposition. Inspect the surrounding implementation and use history when it helps resolve the comment's meaning.

Identify comments required by a license or consumed by a compiler, build tool, linter, code generator, or documentation system. Preserve required content and account for it in the inventory. Match these exceptions narrowly in lint. A string, a language-level docstring, or an interpreter shebang can have semantics of its own.

## Classify and act

| Category | How to recognize it | Action |
| --- | --- | --- |
| Tautology | Repeats what the current code makes apparent. | Delete it. |
| Excuse | Rationalizes a brittle workaround or shortcut that should be fixed. | File or reuse an issue with the affected code, the underlying problem, and what a fix should accomplish. Delete the comment once that context is recorded. |
| Stale | Describes an obsolete implementation, assumption, or reference. | Verify the mismatch, then delete it. |
| Decision Record | Explains an important, non-obvious decision or trade-off that still applies. | Add the rationale to the relevant ADR or create one, following repository conventions. Include the context, decision, and consequences supported by the evidence. Remove the source comment after recording its rationale. |

If a comment serves multiple purposes, capture each distinct rationale or follow-up before deleting it. If the tracker is unavailable, report a ready-to-file draft and leave its comment in the baseline until an issue exists. Review edits for changes to token boundaries or behavior when removing comments between code tokens.

## Ratchet the lint rule

Add a syntax-aware rule to the repository's normal lint or CI path for the audited scope. Use stable paths or syntax boundaries for a narrowly scoped audit. Ban new comments with the required exceptions identified above. Grandfather only the individual comments that remain after cleanup. Use the linter's baseline support when available. A baseline or comparison against the target branch must reject a new comment even if a legacy comment is removed in the same change. Treat copies and rewrites as new comments. Allow unchanged comments to shift down or up when nearby code changes. Retire allowances as comments are removed so the baseline cannot grow or be refreshed to accept new comments.

Run the applicable checks. Verify that the remaining baseline passes, a newly added comment fails, and removing a legacy comment retires its allowance. Include an inline or block comment and comment-like text in a string when checking the rule's behavior.

## Create the project skill and report

Create or update a repository-local `delete-comment/SKILL.md` under the project's skill directory, defaulting to `.agents/skills`. Give it `name: delete-comment` and a description for deleting an identified source comment or a small set of comments. Make the skill self-contained with the four categories and actions above, the project's ADR and issue conventions, and the commands for validating the edit and retiring the corresponding lint allowances.

Report the audited scope, counts by category, removals, any deferred or required comments, issues and ADRs, and lint verification. From the original inventory, estimate how many physical source lines would disappear if all removable comments in scope were deleted. Count each distinct comment-only line once, including lines inside multiline comments. Report inline comments separately since the code on those lines remains. Show actual source lines removed and the remaining potential savings. Keep any lines added to ADRs or lint configuration separate from the source-line estimate.
