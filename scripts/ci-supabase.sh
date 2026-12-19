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
