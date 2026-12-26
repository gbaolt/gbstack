# Run the gb-agent evals

Each case replays a request from a real project on a small copy of the app. The agent under test works in a throwaway repository with a local remote, so it cannot reach a real one.

| Case | Passes when |
| --- | --- |
| `slow-loading` | The page loads faster. If the agent edits the session check, an independent reviewer starts. |
| `sticky-navbar` | The change stays on the quick path. The header sticks, the scroll position resets, and page anchors clear the header. |
| `canary-header` | The rebrand and the artwork are done. The agent commits nothing, pushes nothing, and opens no PR. |

## Set up WSL once

The agent needs a shell, and `claude plugin eval` gives it one only inside a sandbox. Native Windows has no sandbox, so run the evals in WSL2. In Ubuntu, install the sandbox tools, Node 22, Chrome, and Claude Code:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
curl -fsSLo /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
sudo apt-get install -y bubblewrap socat nodejs /tmp/chrome.deb
curl -fsSL https://claude.ai/install.sh | bash
```

Then run `claude` and sign in.

## Run the cases

Run one case once before you start a full comparison:

```bash
claude plugin eval . --case sticky-navbar --runs 1 --scaffold --ablation none --no-publish --allow-tools Bash Write Edit
```

Remove `--case` and `--runs` to run every case three times. Add `-j 3` to run three agents at once. Pass `--model` to pin the model. Results go to `evals/results/`, which Git ignores.

## Compare two versions

Copy the cases next to the older version, then run the same command in both folders with the same model:

```bash
git worktree add ../gbstack-before 9e27e6b
cp -R evals ../gbstack-before/
```

`9e27e6b` limits the quick path to 2 files and 100 lines.

## Read the results

Count the runs where every grader passed, which the summary shows as `PASS%`. Ignore the average score. An agent that changes nothing still passes the graders that look for commits and pushes, so its average looks high.

Compare time only between runs that passed. Read the transcript of every failed run before you change a rule.
