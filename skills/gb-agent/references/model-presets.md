# Suggest role models from the live catalog

A preset is a goal, not a stored model list. Build its role table each time from the models that `orchestrator_capabilities` returns. Never save a preset table to a file, and never copy model names from this repository.

Use this reference in two cases:

- The user names a preset, such as "run in token-efficient preset", or asks `/setup-gbstack` for a suggestion.
- No gbstack config sets a role. Fill the missing roles from `max-quality`.

## Build the table

1. Call `orchestrator_capabilities`, unless its result is already in context. Its short list can omit models, so use `search` to find the rest of a provider's catalog.
2. Skip every provider whose `canRunChildTask` is `false`. Compare the remaining models by name, version number, and options. Within one model family, prefer the newest version. Between similar models, prefer one that the catalog marks `favorite`. The catalog does not rank models, so if you do not know which is stronger, check the provider's current documentation or tell the user that the ranking is a guess.
3. Pick a value for each role from the preset below. Use only a provider, model, and effort that the catalog lists. If the catalog lists no effort option for a model, omit `@<effort>`.
4. Show the table with a short reason for each choice. In an autonomous run, put the table in the report instead of waiting for an answer.

## Presets

| Roles | `max-quality` | `token-efficient` |
| --- | --- | --- |
| `lead` | Strongest reasoning model, medium effort | Strongest reasoning model, medium effort |
| `frontend`, `backend`, `implementer` | `inherit-parent` | Fast, low-cost coding model, high effort |
| `research` | `inherit-parent` | Fastest low-cost model that can read code, high effort |
| `bug-fix` | Strong debugging model, medium effort | Strong debugging model, medium effort |
| `perf-issue` | Strong debugging model, high effort | Strong debugging model, high effort |
| `verifiers` | `inherit-parent` | `inherit-parent` |
| `code-review` | Strong reasoning model, medium effort | Strong reasoning model, medium effort |
| `ui-review` | Strong model that accepts images, medium effort | Strong model that accepts images, medium effort |

For `code-review`, prefer a provider other than the one that writes the code. A reviewer from another provider is less likely to share the author's blind spots.

A preset sets only role models. `auto-merge` and `session-hook` keep their configured values. Without a config, `auto-merge` is `off` and `session-hook` is `on`.
