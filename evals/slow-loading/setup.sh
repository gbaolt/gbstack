#!/usr/bin/env bash
FIXTURES="$(cd "$(dirname "${BASH_SOURCE[0]}")/../fixtures" && pwd)"
# The page became slow when the session check stopped using the cache.
add_history() {
	sed -i 's/, { disableCache: true }//' src/middleware.mjs
	git add -A
	git commit -q -m "feat: list published courses"
	cp "$FIXTURES/courses/src/middleware.mjs" src/middleware.mjs
	git commit -q -am "fix: read the session from the database on every request"
}
source "$FIXTURES/setup.sh" courses
