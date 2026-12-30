#!/usr/bin/env bash
# R5a · midnight and month end. The local database and a server on :3400 believe it is another moment and go on from there:
#   LIB=/path/libfaketime.so.1 scripts/probes/new-year/shift.sh "2026-12-31 23:58:45 +0530"     (off = back to the real time)
#   SHIFT_FILE=/tmp/shift-offset npx playwright test -c scripts/probes/new-year/playwright.config.ts --project="Pixel 5"
# Needs a build, the local Supabase, and libfaketime built from source (`pip download --no-binary :all: libfaketime`, then
# `make` in vendor/libfaketime/src). DB and AUTH are the two containers. Sessions get a week, or everybody is signed out.
set -u
DB=${DB:-supabase_db_aangan-haat}; AUTH=${AUTH:-supabase_auth_aangan-haat}; F=${SHIFT_FILE:-/tmp/shift-offset}
case "$DB$AUTH" in *supabase_*) ;; *) echo "local containers only"; exit 1 ;; esac
ready() { for _ in $(seq 90); do docker exec "$DB" pg_isready -U postgres -h 127.0.0.1 >/dev/null 2>&1 && return; sleep 0.5; done; }
[ -f "$F.pid" ] && kill "$(cat "$F.pid")" 2>/dev/null; rm -f "$F.pid"
if [ "$1" = off ]; then
  docker exec -u 0 "$DB" rm -f /etc/ld-nix.so.preload; docker restart "$DB" >/dev/null; ready
  docker inspect "$AUTH-real" >/dev/null 2>&1 && { docker rm -f "$AUTH" >/dev/null; docker rename "$AUTH-real" "$AUTH"; docker start "$AUTH" >/dev/null; }
  docker exec "$DB" psql -U postgres -Atc "select now()"; exit
fi
if ! docker inspect "$AUTH-real" >/dev/null 2>&1; then
  E=$(mktemp); chmod 600 "$E"; docker inspect "$AUTH" --format '{{range .Config.Env}}{{println .}}{{end}}' | grep . | sed 's/^GOTRUE_JWT_EXP=.*/GOTRUE_JWT_EXP=604800/' > "$E"
  NET=$(docker inspect "$AUTH" --format '{{.HostConfig.NetworkMode}}'); IMG=$(docker inspect "$AUTH" --format '{{.Config.Image}}')
  docker stop "$AUTH" >/dev/null; docker rename "$AUTH" "$AUTH-real"
  docker run -d --name "$AUTH" --network "$NET" --network-alias auth --env-file "$E" "$IMG" auth >/dev/null; rm -f "$E"
fi
docker cp "$LIB" "$DB:/tmp/faketime.so" >/dev/null
AHEAD=$(($(date -d "$1" +%s) - $(date +%s))); echo $AHEAD > "$F"
docker exec -u 0 "$DB" sh -c "cp /tmp/faketime.so /usr/lib/faketime.so; chmod 755 /usr/lib/faketime.so; echo '+$AHEAD' > /etc/faketimerc; chmod 644 /etc/faketimerc; echo /usr/lib/faketime.so > /etc/ld-nix.so.preload"
docker restart "$DB" >/dev/null; ready; docker restart "$AUTH" >/dev/null; sleep 3
LD_PRELOAD=$LIB FAKETIME="+$AHEAD" FAKETIME_DONT_FAKE_MONOTONIC=1 nohup node node_modules/next/dist/bin/next start -p 3400 > "$F.log" 2>&1 & echo $! > "$F.pid"
for _ in $(seq 60); do curl -fs -o /dev/null http://localhost:3400/signin && break; sleep 0.3; done
# The API in front of the database takes a few seconds to find it again.
API=$(sed -n 's/^SUPABASE_URL=//p' .env.local); KEY=$(sed -n 's/^SUPABASE_PUBLISHABLE_KEY=//p' .env.local)
for _ in $(seq 60); do curl -fs -o /dev/null "$API/rest/v1/tower?select=code&limit=1" -H "apikey: $KEY" && break; sleep 0.5; done
docker exec "$DB" psql -U postgres -Atc "select now() at time zone 'Asia/Kolkata', private.india_today()"
