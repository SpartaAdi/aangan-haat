# Handoff · S-RLS · RLS clean-up + 2 CI fixes · 19 Dec 2026

## Active context
S-RLS is built on `claude/brave-pascal-bc9dj6` (this cloud session can push only there), checked locally and pushed once. The PR is open with auto-merge on "Merge gate". This session ends after the push (rule 16). The next session starts by checking the `main` run (rule 14).

## Decisions made
- Aditya, "Go with defaults" (Q1–Q5): merge the 11 policy pairs (exception to "additive only", these tables only, after the equivalence test); tighten-only fixes here (there were none); Mailpit off for the pgTAP job and on 54334 for phone tests; midnight guard right before Playwright + "crossed midnight" message; index items after launch.
- Audit: 0 FIX, 9 ACCEPTED (`docs/RLS-AUDIT.md`).
- Merge migration is one `DO` statement (atomic). Logged-out access to menu / catalogue / drops unchanged.
- The clash on 17 Dec was the **database port 54322**, not Mailpit. The start script now names what holds a busy port and waits up to 30 s before retrying.
- Playwright step stays at 15 min; the phone-test job limit is 46 min (20 + the 25.5-min maximum midnight wait).

## Open threads
- Watch on the next `main` run: every `@critical` file (the policies under them changed); `signin.spec.ts` email-code tests (new Mailpit port); the "Not within 25 min of midnight in India" step now shows in each phone part.
- If a start failure happens again, the log now says which process or container held the port: decide then whether it's the runner or our own leftover container.
- Advisor INFO items (27 unindexed foreign keys, 24 unused indexes): after launch, with real traffic.
- S12's security review now covers storage, admin routes and app server actions only.
- Phone checks: W20 M1–M5 (`docs/PHONE-TESTS.md`).

## Key artifacts
- `docs/RLS-AUDIT.md`, `supabase/migrations/20261227100000_rls_merge_policies.sql`, `supabase/tests/database/rls_merge_equivalence.test.sql`.
- `scripts/supabase-start-clean.sh`, `scripts/ist-midnight-guard.sh`, `scripts/ci-supabase.sh` (optional extra excludes), `.github/workflows/ci.yml`.
- `tests/e2e/midnight.ts`, `tests/e2e/phone-helpers.ts` › `crossedMidnightCheck`, `src/test/midnight.test.ts`.
- `docs/ARCHITECTURE.md` §4 rule 22 (one permissive policy per table, role and action).

## Next step
S12 · Launch hardening, when Aditya pastes the brief.

## Carry-forward prompt
"Read CLAUDE.md, docs/STATE.md and docs/handoff-S-RLS-2026-12-19.md. First check the `main` full-suite run after the S-RLS merge and fix up to 3 failures (rule 14), then wait for my next brief."
