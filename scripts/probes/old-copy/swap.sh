#!/usr/bin/env bash
# R5a · an open copy of the app meets a new release. The old release runs on :3300; the probe then asks for the swap.
#   1. old release: git worktree add ../old <commit> && cp .env.local ../old && (cd ../old && pnpm install)
#      Its build must see the SAME folder path as the new one (the ids of the save buttons depend on it, as on Vercel):
#      unshare -m bash -c "mount --bind $PWD/../old $PWD && cd $PWD && pnpm build"
#   2. new release: pnpm build
#   3. OLD=../old SWAP=/tmp/swap scripts/probes/old-copy/swap.sh &      (local Supabase running)
#   4. SWAP=/tmp/swap npx playwright test -c scripts/probes/old-copy/playwright.config.ts --project="Pixel 5"
set -u
NEW=$PWD; OLD=$(cd "$OLD" && pwd); mkdir -p "$SWAP"; rm -f "$SWAP"/*; PID=
up() { curl -fs http://localhost:3300/signin 2>/dev/null; }
# The server itself is stopped (exec: no shell in between), and a version counts as live only when its own build answers.
# Without both, the old one kept the port, the new one died of it, and the probe was green without any release (31 Dec 2026).
run() {
  if [ -n "$PID" ]; then kill "$PID"; wait "$PID" 2>/dev/null; fi
  if up > /dev/null; then echo "swap: something else answers on :3300" >&2; exit 1; fi
  (cd "$1" && exec node node_modules/next/dist/bin/next start -p 3300) > "$SWAP/server.log" 2>&1 & PID=$!
  for _ in $(seq 60); do up | grep -qF "$(cat "$1/.next/BUILD_ID")" && return; sleep 0.3; done
  echo "swap: the build in $1 never answered" >&2; kill "$PID"; exit 1
}
run "$OLD"; touch "$SWAP/old"
while [ ! -f "$SWAP/stop" ]; do
  [ -f "$SWAP/go" ] && { rm -f "$SWAP/go" "$SWAP/old"; run "$NEW"; touch "$SWAP/new"; }
  [ -f "$SWAP/back" ] && { rm -f "$SWAP/back" "$SWAP/new"; run "$OLD"; touch "$SWAP/old"; }
  sleep 0.2
done
kill "$PID"
