# S-TEST · Fewer UI sign-ins + no fixed sleeps (plan, 21 Dec 2026)

Status: **approved: Aditya "Go with defaults" (Q1–Q5) + Q6 option A, 21 Dec 2026; built.** Test-only. Paid cost: **₹0**. Results in `docs/STATE.md`.
Branch: `claude/charming-volta-wu31kj` (this cloud session can push only its own `claude/*` branch, not `seg/s-test`).

## Step 0 · last merge (read, not yet written to STATE)
- S12c merged as PR #32, `cdb229e` (21 Dec 2026, 10:25 UTC = 15:55 IST).
- `main` after the merge: **CI full suite green** (run 50779966437, the first full run with `CSP_ENFORCE=1`: 0 CSP failures), **Database migrations green** (run 50779966483). Nightly Database backup: last green 21 Dec 00:00 UTC (run 50697928343, before the merge); the first one after the merge runs 22 Dec 00:00 UTC.
- So rule 14 has nothing to fix.

## Part A · `fastSignIn` (test code only, `tests/e2e/fast-signin.ts`)
- Refuses to run unless `SUPABASE_URL` is local (`hasLocalSupabase`); unit test for the guard.
- Per call: a fresh mobile → the local auth admin API creates the user (phone confirmed, as SMS sign-in leaves it) → a
  session is minted Node-side and written into the browser context's cookies with `@supabase/ssr` (same cookie names
  and shape the app writes) → as that user, the same writes the app makes: profile name, consent rows at `launch-1`
  (`adult_declaration`, `terms_privacy`; `alerts` only where the old flow ticked it) through the user's own client,
  as `saveConsent` does (RLS applies) → `NEXT_LOCALE`, `aangan_onboarded` cookies. `asHost` = what the UI host
  sign-in leaves today: lands on `/onboarding/host` (no page yet).
- Returns `{ context, page, mobile, id }`, like `signedIn`, so call sites change by one word.
- To check while building: how the session is minted for a phone-only account without leaving an email on it
  (the equivalence test below fails if anything differs on Home / host Today / Profile).
- One e2e (`fast-signin.spec.ts`): a fast person and a UI person see the same headings on Home, host Today and Profile,
  with no redirect to `/signin/*`. Two UI smoke tests (resident → Home, host → host start).

**Keeps the UI sign-in:** `signin`, `signin-shortcuts`, `phone-signin`, `passkeys`, `onboarding`, `legal`,
`firebase-sms`, `firebase-live`, `s12c-csp` (sign-in screens), `s12b-launch` (`/signin/updated`, Host Agreement),
every "sign in, then land on X" step, and **admins** (`admin`, `phone-admin`: the authenticator-app second step is
part of what they prove).

**Converted (set-up only):** every other `signedIn(` / `signInWithMobile(` / `emailCode(` used to get a person.
Email-code sign-ins that test the email itself stay.

## Part B · the 19 fixed sleeps
| File | Sleeps | What it waits for | Replacement |
|---|---|---|---|
| passkeys | 6 | Face ID button / offer sheet must NOT appear | wait for the screen's own decision (passkey check request answered, page settled), then assert |
| onboarding, parent-attendance, s9c-host ×2, s10e-resident | 5 | toast / step animation finished | wait for the end state (`toBeVisible` / animation done) |
| s9b-speed | 2 | pause between timed taps | wait for the previous page settled (`settled()`) |
| s8-alerts ×3, s11a-f-extras, s10c-fixes | 5 | "no alert was sent" after the **server's** 6 s push delay | **see Q6** |
| phone-signin | 1 | Supabase's 30 s per-number resend rule (**server side**, `supabase/config.toml`) | stays, marked `// allowed:` (real rule, can't be faked from the browser) |

Guard: `scripts/check-sleeps.mjs` (in `pnpm lint`) fails on any `waitForTimeout` in `tests/e2e` without `// allowed:`.

## `@critical` groups touched (set-up only; no assertion removed, loosened or reworded)
admin: none (keeps UI). Converted set-up in: attendance › S6a · fees › S7 · parent-attendance › S6b (+ its sleep) ·
phone-fees · roster › S5 · s10-trials › S10 · s10e-resident › S10e ×2 (+ sleep) · s11a-f-extras › S11a-F ×2 (+ sleep,
Q6) · s11a-food › S11a gate · s11b-services › S11b · s12a-privacy › S12a · s12c-reports › S12c · s13a-helpers.
The exact per-test list (file › test › change) goes into STATE at the end.

## Part C
`docs/legal/LAWYER-CHECKS.md` row 45 (report note "pauses the page at once" vs S12c holds).

## Runs before the push (Q5)
lint + typecheck + unit; full suite both phones in parts with a fresh database each (`scripts/e2e-local.sh`);
`--repeat-each=3` on every Part B file, both phones. Times before/after recorded.
