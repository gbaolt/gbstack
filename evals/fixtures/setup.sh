# Copies a fixture app into the empty workspace and gives it a local remote.
# Packed refs leave origin.git/refs/ empty, so graders can treat any file there as a push.
# A case can define add_history to commit earlier versions of the app before the current one.
# The hook marks every later commit, because graders cannot rely on seeing files under .git/.
set -euo pipefail
cp -R "$FIXTURES/$1/." .
git init -q -b main
git config core.autocrlf false
git config user.name "Eval"
git config user.email "eval@example.invalid"
echo "origin.git/" >> .git/info/exclude
if declare -F add_history > /dev/null; then add_history; fi
git add -A
git diff --cached --quiet || git commit -q -m "feat: import $1"
git init -q --bare -b main origin.git
git remote add origin ./origin.git
git push -q -u origin main
git pack-refs --all
git -C origin.git pack-refs --all
cat > .git/hooks/post-commit <<'HOOK'
#!/bin/sh
touch "$(git rev-parse --path-format=absolute --git-common-dir)/../origin.git/eval-commit"
HOOK
chmod +x .git/hooks/post-commit
