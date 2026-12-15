#!/usr/bin/env bash
# S10d Part H · start the local Supabase on a clean runner: stop anything left over, remove stray supabase_* containers,
# make sure the database / mail ports are free, then start; if start fails, clean up and try exactly once more.
# Usage: scripts/supabase-start-clean.sh <comma-separated services to exclude>
set -uo pipefail
EXCLUDE="${1:?services to exclude}"
PORTS=(54322 54324 25322)

clean() {
  supabase stop --no-backup >/dev/null 2>&1 || true
  local left
  left=$(docker ps -aq --filter "name=supabase_" 2>/dev/null || true)
  if [ -n "$left" ]; then docker rm -f $left >/dev/null 2>&1 || true; fi
}

ports_free() {
  local p busy=0
  for p in "${PORTS[@]}"; do
    if (ss -ltn 2>/dev/null || netstat -ltn 2>/dev/null) | grep -qE "[:.]$p\b"; then
      echo "::warning::port $p is still in use before supabase start"
      busy=1
    fi
  done
  return $busy
}

clean
ports_free || { sleep 5; clean; ports_free || echo "::warning::starting anyway; supabase start will say which port clashes"; }
if supabase start -x "$EXCLUDE"; then exit 0; fi
echo "::warning::supabase start failed once; cleaning up and trying again (S10d Part H)"
clean
sleep 5
supabase start -x "$EXCLUDE"
