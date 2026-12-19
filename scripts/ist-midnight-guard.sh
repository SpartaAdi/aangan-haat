#!/usr/bin/env bash
# S-RLS Part 5 · the server and Postgres decide "today" in India time (IST). A phone-test run must not start within
# 25 min of midnight IST, or a file that sets up "today" can check it after the date changed.
# CI runs this inside each phone-test part, right before Playwright starts (after install, database start and build),
# so a part that waited in the runner queue is still covered. Waits at most 25.5 min.
set -euo pipefail
GUARD_MIN="${1:-25}"
left=$(( 1440 - ( ( $(date -u +%s) / 60 + 330 ) % 1440 ) ))
if [ "$left" -le "$GUARD_MIN" ]; then
  echo "::notice::$left min to midnight in India: waiting, so 'today' doesn't change during the tests."
  sleep $(( left * 60 + 30 ))
else
  echo "$left min to midnight in India: starting now."
fi
