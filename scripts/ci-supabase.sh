#!/usr/bin/env bash
# CI: start the local Supabase (Postgres + Auth + Storage + Mailpit) and write .env.local for the app and tests.
# Usage: scripts/ci-supabase.sh [more services to exclude, comma-separated]   e.g. `mailpit` for the database-only job
# (S-RLS Part 4: pgTAP never reads email, so it starts without the email catcher).
set -euo pipefail
# S10d: the CLI also reads an old .env.local, whose hook secret would win over the new one below. Start clean.
rm -f .env.local
{
  echo "SEND_SMS_HOOK_SECRET=\"v1,whsec_$(openssl rand -base64 32)\""
  echo 'SEND_SMS_HOOK_URI="http://host.docker.internal:3100/api/auth/sms-hook"'
  echo 'SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN="local-placeholder-unused"'
} > supabase/.env
scripts/supabase-start-clean.sh "studio,imgproxy,realtime,edge-runtime,logflare,vector,postgres-meta,supavisor${1:+,$1}"
eval "$(supabase status -o env | grep -E '^(API_URL|PUBLISHABLE_KEY|SECRET_KEY)=')"
{
  echo "SUPABASE_URL=$API_URL"
  echo "SUPABASE_PUBLISHABLE_KEY=$PUBLISHABLE_KEY"
  echo "SUPABASE_SECRET_KEY=$SECRET_KEY"
  grep SEND_SMS_HOOK_SECRET supabase/.env
  echo "CRON_SECRET=$(openssl rand -hex 24)"
} > .env.local

# F3 (2 Jan 2027): the sign-in service fetches its email pages from the gateway (kong) when it starts. When the gateway
# isn't up yet ("connection refused"), a page is missing and that mail goes out without the 6-digit code in its subject:
# "no email code arrived" in the first admin test (seen twice in a row on one machine). Then the sign-in service is
# started once more, and we wait until it has read its pages. Never fails the job; not needed without the email catcher.
case ",${1:-}," in
  *,mailpit,*) ;;
  *)
    auth=$(docker ps --format '{{.Names}}' 2>/dev/null | grep -m1 '^supabase_auth_' || true)
    log=$([ -n "$auth" ] && docker logs "$auth" 2>&1 || true)
    if grep -q templatemailer_template_body_http_error <<<"$log"; then
      echo "::warning::the sign-in service missed an email page at start; starting it once more"
      since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
      docker restart "$auth" >/dev/null 2>&1 || true
      for _ in $(seq 1 30); do
        log=$(docker logs --since "$since" "$auth" 2>&1 || true)
        if grep -q "reloaded template type: magic_link" <<<"$log"; then break; fi
        sleep 2
      done
      if grep -q templatemailer_template_body_http_error <<<"$log"; then echo "::warning::it missed an email page again"; fi
    fi
    ;;
esac
