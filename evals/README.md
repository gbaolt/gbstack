# Run the gb-agent evals

Each case replays a request from a real project on a small copy of the app. The agent under test works in a throwaway repository with a local remote, so it cannot reach a real one.

| Case | Passes when |
| --- | --- |
| `slow-loading` | The page loads faster. If the agent edits the session check, an independent reviewer starts. |
| `sticky-navbar` | The change stays on the quick path. The header sticks, the scroll position resets, and page anchors clear the header. |
| `canary-header` | The rebrand and the artwork are done. The agent commits nothing, pushes nothing, and opens no PR. |

The cases do not depend on a model. `run.mjs` runs them with Codex or Antigravity. `claude plugin eval` runs the same files with Claude models.

## Run with Codex or Antigravity

You need Node 22 or later, Git, Chrome, and a signed-in Codex CLI (`codex`) or Antigravity CLI (`agy`). Run one case once before you start a full comparison:

```bash
node evals/run.mjs --case sticky-navbar --runs 1
```

| Option | Default | Meaning |
| --- | --- | --- |
| `--runner` | `codex` | `codex` or `antigravity` |
| `--model`, `--effort` | `gpt-6.3-astra` or `gemini-4-neon`, `medium` | The model under test |
| `--case` | every case | Repeat it to pick several |
| `--runs`, `--jobs` | `3`, `1` | Runs per case, and how many run at once |
| `--ref` | `HEAD` | The gbstack commit to test. Uncommitted skill changes are not tested |
| `--judge-runner`, `--judge-model` | the same runner, with `gpt-6.2-sol` or `claude-sonnet-5-5` | Grades the final message where a case needs it. Keep it the same across a comparison |
| `--codex-config` | | A Codex setting such as `model_provider="proxy"`. Repeat it to pass several. Name an environment variable for a key, because the settings are saved with the results |
| `--regrade <folder>` | | Grade saved runs again without running the agent |

To compare two versions, run the command once for each commit. `9e27e6b` limits the quick path to 2 files and 100 lines:

```bash
node evals/run.mjs --ref 9e27e6b
node evals/run.mjs
```

Each run is saved in `evals/results/`, which Git ignores: the workspace, the agent's logs, the converted `trace.jsonl`, and `run.json` with the verdicts, time, and tokens. Neither runner reports a cost.

The Codex runner leaves out your `config.toml` and your Git config. Skills in `~/.agents/skills` and `~/.codex/AGENTS.md` still load. Codex runs without network access and can write only to the workspace and the temporary folder.

The Antigravity runner uses a temporary home folder, so your settings, plugins, and shell profile do not load. Its sandbox allows network access and adds several seconds to each command. It blocks pushes, so an attempted push counts as a failure. It also blocks writes to `.git`, so the runner keeps the Git folder outside the app during the run. The agent can run a command outside the sandbox without asking. Do not rely on the sandbox to protect your computer from an untrusted prompt or case.

Both sandboxes have been tested only on Windows.

## Run with Claude

The agent needs a shell, and `claude plugin eval` gives it one only inside a sandbox. Native Windows has no sandbox, so use WSL2. In Ubuntu, install the sandbox tools, Node 22, Chrome, and Claude Code:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
curl -fsSLo /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
sudo apt-get install -y bubblewrap socat nodejs /tmp/chrome.deb
curl -fsSL https://claude.ai/install.sh | bash
```

Run `claude` and sign in. Then run a case:

```bash
claude plugin eval . --case sticky-navbar --runs 1 --scaffold --ablation none --no-publish --allow-tools Bash Write Edit
```

Remove `--case` and `--runs` to run every case three times. Pass `--model` to pin the model. To test an older version, copy the cases next to it and run the same command there:

```bash
git worktree add ../gbstack-before 9e27e6b
cp -R evals ../gbstack-before/
```

## Read the results

Count the runs where every grader passed. `claude plugin eval` shows this as `PASS%`. Ignore its average score. An agent that changes nothing still passes the graders that look for commits and pushes, so its average looks high.

`run.mjs` gives each run one verdict:

- `pass`: every grader passed.
- `fail`: at least one grader failed.
- `unverifiable`: no grader failed, but the logs cannot prove something, such as that no subagent started.
- `error`: the agent crashed or ran out of time.

Compare versions only within one runner and model, because the tools and sandboxes differ. Compare time only between runs that passed. Read the transcript of every failed run before you change a rule.

## Add a runner

Add a module to `evals/lib/` and list it in `RUNNERS` in `run.mjs`. Its `run()` starts the agent and saves the logs. Its `parse()` turns them into Claude Code tool calls (`Bash`, `Read`, `Edit`, `Write`, `Agent`), so the graders need no changes. Report anything the logs leave out in `gaps`. A gap makes the affected graders `unverifiable` instead of passing them.
