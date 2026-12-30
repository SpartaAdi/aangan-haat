#!/usr/bin/env bash
# R5a (30 Dec 2026): how many digits has the sign-in code that Supabase mails? The app has 6 boxes. The preview project
# stood at 8, so no code from it could ever work, and no test could see it: the local setting is 6 (supabase/config.toml).
# Reads one number of the project's settings and prints nothing else: that answer also holds keys and passwords.
# Usage: SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF set; scripts/ci-code-length.sh "<which app>" [warning]
set -euo pipefail
which="${1:?which app}"; level="${2:-error}"
n=$(curl -fsS -H "Authorization: Bearer ${SUPABASE_ACCESS_TOKEN:?}" "https://api.supabase.com/v1/projects/${SUPABASE_PROJECT_REF:?}/config/auth" 2>/dev/null | jq -r '.mailer_otp_length // empty' 2>/dev/null) || n=""
if [ -z "$n" ]; then
  echo "::warning::Couldn't read how long the mailed code is in $which."
elif [ "$n" != "6" ]; then
  echo "::$level::The code in the mail has $n digits in $which, but the app has 6 boxes: nobody can sign in by email there. supabase.com → that project → Authentication → Sign In / Providers → Email → Email OTP length: 6 → Save."
  [ "$level" = warning ] || exit 1
else
  echo "The code in the mail has 6 digits in $which."
fi
