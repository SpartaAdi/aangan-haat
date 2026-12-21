# Test suite audit + pyramid plan (S-INFRA, 15 Dec 2026)

Status: **audit done; the small fixes are in S-INFRA; items 2 and 5 DONE in S-TEST (21 Dec 2026); items 1, 3 and 4 wait until after launch.**

## A2 · Audit against Playwright's best practices

Counts are for `tests/e2e` (46 spec files, ~372 tests per phone, 744 runs on two phones).

| Practice | Result | Count / evidence | Done in S-INFRA |
|---|---|---|---|
| Web-first assertions (`await expect(locator)…`) | OK | 4 old-style `expect(await x.isVisible())` checks in the whole suite | — (cosmetic) |
| Role / test-id locators | OK | getByTestId 1,348 · getByRole 519 · getByText 149 · raw `locator(css)` 192 (mostly toasts and layout probes) | — |
| No fixed sleeps | GAP (small) | 15 `waitForTimeout` in 7 files: passkeys 6 (virtual authenticator), s8-alerts 3 (waits out 6–8 s windows), s9b-speed 2, phone-signin 1 (the real 30 s resend wait), onboarding 1, parent-attendance 1, s10c-fixes 1 | — (list below) |
| No `networkidle` | OK | 0 uses (S10d replaced them with the `settled()` helper) | confirmed |
| Ready-before-typing ("wait for page") | OK | `settled()` / `untilLive()` used in every file that types; S9c-7 toast race fixed in Part 0 | Part 0 |
| Test isolation: own data | PARTIAL | 19 files seed by SQL (good); 33 of 46 files are serial chains (setup → step 1 → step 2…); 113 UI sign-ins per phone | — (plan item 2) |
| Never depends on another file or on "today" | PARTIAL | the server decides "today" (IST); browser fake clocks can't move it | midnight guard on 4 more files; CI waits out 23:35–00:00 IST before tests |
| Fake clock for date-sensitive tests | GAP | `page.clock` in 1 file (phone-class-times); the rest use the midnight guard | plan item 3 |
| Trace + screenshot + video on failure | **fixed** | was `--trace off` everywhere | CI keeps trace, screenshot, video of failed tests only; uploaded even on timeout/cancel |
| No ms limits in e2e | **fixed** | 7 timing checks | all now `speedBound()`: fail locally, CI warning only |
| Open requests printed on timeout | **fixed** | — | `tests/e2e/fixtures.ts` |
| Critical journeys tagged | **fixed** | — | `@critical`: 16 groups in 12 files, 113 tests per phone (226 runs) |
| Retries | OK | 0 (by rule) | — |

## Plan (needs approval) — estimates are Claude session time

1. **Move layout-only checks down to component tests** (~33 files check "no sideways scroll / fits at 320 px / Hindi fits").
   Keep one e2e per screen family; move the rest to Vitest + Testing Library with a 320 px container and the Hindi
   messages. Saves ~60–80 e2e runs (≈ 4–6 min of CI per full run). Estimate: 1 segment (~1 day).
2. **Fewer UI sign-ins**: sign in once per role per worker through the API and reuse the saved session
   (`storageState`), keeping UI sign-in only in the sign-in tests. Cuts ~100 sign-ins per phone and most of the
   "SMS codes per hour" limits. Estimate: ½ segment.
   **DONE in S-TEST (21 Dec 2026), changed on Aditya's Q1 default:** a fresh account per call, not one shared per
   worker. `fastSignIn` (`tests/e2e/fast-signin.ts`, local Supabase only) creates the account through the auth admin
   API and puts a real session in the browser, in the same state as an SMS sign-in (checked by `fast-signin.spec.ts`).
   Real-screen sign-ins in a full run: **~128 → ~45 per phone** (counted from the auth log of a full local run, both
   phones: SMS code requests 89 after; 176 fast sign-ins replaced screen ones). The ~45 left are the sign-in,
   consent, passkey, onboarding, re-accept, CSP and admin tests, the "sign in, then land on X" steps and 2 smoke tests.
3. **A real fake clock for the server**: a test-only `E2E_NOW` header the server honours only when
   `VERCEL_ENV` is not production (behind the adapter rule), so every date-sensitive test pins its own day and
   the midnight wait goes away. Touches app code, so it needs its own small segment. Estimate: ½ segment.
4. **Break the longest serial chains** (attendance 15, parent-attendance 16, roster 14, s10-trials 13) into
   independent tests seeded by SQL, so one failure doesn't fail the rest and the 4 CI parts balance better.
   Estimate: 1 segment.
5. **Replace the 15 fixed sleeps**: passkeys → wait for the authenticator event; s8-alerts → `page.clock.runFor`;
   onboarding / parent-attendance → wait for the animation's end state. Estimate: 2 hours (can ride along with 1).
   **DONE in S-TEST (21 Dec 2026): 19 → 2, both marked `// allowed:`.** By the time of S-TEST there were 19.
   passkeys 6 → `watchRequests()` (the screen loaded its Face ID piece and answered its server calls) + `page.clock`
   for the offer sheet's 700 ms browser timer; toasts / step animation 5 → `animationsDone()`; s9b-speed 2 →
   `watchRequests()`; scroll 1 → `expect.poll`. Left, marked: the server's 6 s alert delay (5 "no alert was sent"
   checks share `pushWindowPassed()`; Aditya Q6 option A) and Supabase's 30 s SMS resend rule (phone-signin). Both run
   on the server, so a browser clock can't move them. `tests/unit/no-fixed-sleeps.test.ts` fails on any unmarked
   one, or on a third. The s10c "clearing sends nothing" check used to wait only 1.5 s, less than the 6 s delay, so it
   could not catch a wrong alert; it now waits out the whole window.

Suggested order: 2 → 5 → 1 → 4 → 3.
