# Handoff · S-TEST (fewer UI sign-ins + no fixed sleeps) · 21 Dec 2026

## Where it stands
- Built and checked locally; PR open with auto-merge on (see STATE for the number). Test-only: no change in `src/`,
  `supabase/` or `messages/`; no migration.
- `main` before this segment: S12c (`cdb229e`) green on the full suite with `CSP_ENFORCE=1`.

## What changed
- `tests/e2e/fast-signin.ts`: `fastSignIn(browser, baseURL, first, last, asHost, { locale, mobile })`, same shape as
  `signedIn`. Local Supabase only (`fast-signin-guard.ts`). `fast-signin.spec.ts` proves it equals a UI sign-in.
- Every set-up sign-in in the specs uses it; sign-in, consent, passkey, onboarding, re-accept, CSP sign-in, admin and
  "sign in, then land on X" steps keep the real screens (full list in STATE).
- Fixed sleeps 19 → 2 marked (`pushWindowPassed()` for the server's 6 s alert delay; the 30 s SMS resend in
  phone-signin). New wait helpers in `tests/e2e/helpers.ts`: `animationsDone()`, `watchRequests()`.
  Guard: `tests/unit/no-fixed-sleeps.test.ts` (Vitest now also runs `tests/unit/**`).
- `docs/legal/LAWYER-CHECKS.md` row 45.

## Next session (rule 14, 16)
1. Record this merge in STATE; check `main`'s full CI run (time vs 12 min before) and the 22 Dec nightly backup.
2. If a converted test fails on `main`: first suspect the person's starting state. Compare with
   `fast-signin.spec.ts`'s account rows; switch that one call back to `signedIn` to confirm.
3. Pyramid items 1, 3, 4 wait until after launch.

## Local runs in a cloud session (what worked)
- `dockerd` had to be started by hand; Supabase CLI 3.2.0 from GitHub releases; tests inside
  `mcr.microsoft.com/playwright:v1.63.0-noble` with `--network host` (as CI). WebKit is only in that image.
- Pixel 5 service-worker tests (foundation offline, S9d-6) failed once on this container on unchanged `main` and
  passed on the next run: environment, not code.
