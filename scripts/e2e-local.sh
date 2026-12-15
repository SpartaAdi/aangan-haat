#!/usr/bin/env bash
# S-INFRA · run the phone suite locally the way CI does: both phones (iPhone 13 = WebKit, Pixel 5 = Chromium),
# split into parts, each part with a fresh local Supabase (the 200-codes-an-hour SMS limit is per database) and a
# fresh app server (one long-lived server + WebKit grows past a small machine's memory).
# Usage: scripts/e2e-local.sh [parts=4] [extra playwright args…]   e.g. scripts/e2e-local.sh 4 tests/e2e/s9c-home.spec.ts
# Builds once (skip with E2E_SKIP_BUILD=1). Reports land in e2e-results/local-part-<n>.json.
set -uo pipefail
PARTS="${1:-4}"; shift || true
mkdir -p e2e-results
if [ -z "${E2E_SKIP_BUILD:-}" ]; then pnpm build >/dev/null || { echo "build failed"; exit 1; }; fi
fail=0
for i in $(seq 1 "$PARTS"); do
  echo "=== part $i of $PARTS: fresh local Supabase ==="
  scripts/ci-supabase.sh >/dev/null 2>&1 || { echo "supabase start failed"; exit 1; }
  start=$(date +%s)
  PLAYWRIGHT_JSON_OUTPUT_NAME="e2e-results/local-part-$i.json" E2E_SKIP_BUILD=1 \
    pnpm exec playwright test --trace off --reporter=list,json --shard="$i/$PARTS" "$@" || fail=1
  echo "=== part $i took $(( $(date +%s) - start )) s ==="
done
exit $fail
