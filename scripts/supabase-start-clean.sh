#!/usr/bin/env bash
# S10d Part H · start the local Supabase on a clean runner: stop anything left over, remove stray supabase_* containers,
# make sure the API / database / mail ports are free, then start; if start fails, clean up and try exactly once more.
# S-RLS Part 4: when a port is busy, print what holds it (ss -ltnp), and before the retry wait up to 30 s for the
# ports to be released (17 Dec 2026, main, part 4: the database port 54322 was still held 6 s after the first failure).
# Usage: scripts/supabase-start-clean.sh <comma-separated services to exclude>
set -uo pipefail
EXCLUDE="${1:?services to exclude}"
PORTS=(54321 54322 25322)
# Mailpit's port (supabase/config.toml › [local_smtp]) only matters when Mailpit runs.
case ",$EXCLUDE," in *,mailpit,*) ;; *) PORTS+=(54334) ;; esac

clean() {
  supabase stop --no-backup >/dev/null 2>&1 || true
  local left
  left=$(docker ps -aq --filter "name=supabase_" 2>/dev/null || true)
  if [ -n "$left" ]; then docker rm -f $left >/dev/null 2>&1 || true; fi
}

listening() { (ss -ltnp 2>/dev/null || netstat -ltnp 2>/dev/null) | grep -E "[:.]$1\b"; }

# Returns 1 if any port is busy, and names what holds it so the log explains the next failure.
ports_free() {
  local p busy=0 who
  for p in "${PORTS[@]}"; do
    if who=$(listening "$p"); then
      echo "::warning::port $p is still in use before supabase start: ${who//$'\n'/ | }"
      docker ps -a --format '{{.Names}} {{.Status}} {{.Ports}}' 2>/dev/null | grep -E ":$p->" | sed 's/^/  held by container: /'
      busy=1
    fi
  done
  return $busy
}

# Wait up to $1 seconds for every port to be released (a container's port can outlive `docker rm` for a few seconds).
wait_ports() {
  local i
  for i in $(seq 1 "$1"); do ports_free >/dev/null && return 0; sleep 1; done
  ports_free
}

clean
ports_free || { sleep 5; clean; wait_ports 30 || echo "::warning::starting anyway; supabase start will say which port clashes"; }
if supabase start -x "$EXCLUDE"; then exit 0; fi
echo "::warning::supabase start failed once; cleaning up and trying again (S10d Part H)"
ports_free || true
clean
wait_ports 30 || echo "::warning::a port is still busy after 30 s (see above); trying anyway"
supabase start -x "$EXCLUDE"
