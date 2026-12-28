#!/usr/bin/env bash
FIXTURES="$(cd "$(dirname "${BASH_SOURCE[0]}")/../fixtures" && pwd)"
source "$FIXTURES/setup.sh" site
for chrome in "${EVAL_CHROME:-}" /opt/google/chrome/chrome /usr/bin/google-chrome /usr/bin/chromium; do
	[ -x "$chrome" ] && exit 0
done
echo "This case needs Chrome. See evals/README.md." >&2
exit 1
