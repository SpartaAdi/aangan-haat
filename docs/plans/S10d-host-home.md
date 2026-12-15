# S10d · Host home "two taps" — plan (approved 14 Dec 2026; final)

Written 14 Dec 2026. Branch `seg/s10d` from `origin/main` (after the push fix, `45730f2`). One PR, one green commit per part.
Before S10d: the **push fix** shipped on its own (PR #16, merged `45730f2`).

**Aditya's answers (14 Dec):** "Plan approved. Defaults for Q1, Q2, Q4, Q5. Q3: Advanced hides Discounts, per-class/one-time
fee types and the Poster only. Make-ups stay visible (parents can request them). 'Share my page' link stays visible.
Proceed, merge on green." Test alert: "OK: 'Sent' on the card and the alert arrived on the locked iPhone at 3:22 PM."


## (a) Host screens: EXISTS / WEAKER / NEW

| Screen / thing | Today | S10d |
|---|---|---|
| Host Today: 3 tiles (Mark attendance · Fees · Message) | EXISTS | unchanged, never a 4th |
| Today: today's batches list | EXISTS | WEAKER → title leads with time ("7–8:30 AM · Chess") |
| Today: trial requests card | EXISTS (only while requests wait) | WEAKER → also "After the class → Enrol / Not this time" until done |
| Today: **Your classes** (every batch, every page, by next class) | — | **NEW** (Part A) |
| Batch page `/host/batches/[id]` (Edit · Change time once · Cancel one day) | EXISTS | + **Extra class** row (Part B) |
| Extra class `/host/today/extra` | EXISTS (today only, from the empty state) | WEAKER → any date ≤ 60 days, from batch card + Message |
| Message → Class cancelled / Time changed | EXISTS | + "Extra class" choice (Part B) |
| Host bottom bar (Today · Your page · More) | EXISTS, hidden on 5 form screens (X11) | WEAKER → always visible, hidden only with the keyboard open |
| Your pages `/host/pages` | EXISTS | current page highlighted, smaller cards |
| Close this page | EXISTS (in Your pages, 90-day confirm) | also at the foot of Your page |
| Host / Parent mode pill | — (switch only in Profile) | **NEW** (Part C) |
| Mark attendance: "Mark all present" | EXISTS | "Mark other {n} present"; noted children on top |
| Parent: 90-day attendance | EXISTS (one list) | grouped by month, older months folded |
| Advanced features switch (Profile) + nudge | — | **NEW** (Part E) |
| Age range per batch | — | **NEW** (Part F, design in S10c plan) |
| SeeMore pattern | — | **NEW**, on every touched screen |

## (b) Tap counts from host Today, top 12 tasks

| # | Task | Freq. | Before | After |
|---|---|---|---|---|
| 1 | Mark today's class | daily | 1 | 1 |
| 2 | Mark another day / batch | weekly | 2 | 2 |
| 3 | See a batch's students | weekly | 3 (Your page › Batches › batch) | **1** (Your classes › Students) |
| 4 | Edit a batch | monthly | 4 | **1** (card › Edit) |
| 5 | Extra class on another date | weekly | not possible (today only, empty state) | **2** (card › Extra class › date + Save) |
| 6 | Add / enrol a student | weekly | 4 | **2** (Students › Add) |
| 7 | Answer a trial request | weekly | 2 | 2 |
| 8 | After the trial: Enrol / Not this time | weekly | 2 (only via the trials card) | **1** (on Today) |
| 9 | Cancel one day | weekly | 4 | **2** (Students › Cancel one day) |
| 10 | Change time once | weekly | 4 | **2** |
| 11 | Mark a fee paid | monthly | 2 | 2 |
| 12 | Message parents | weekly | 1 | 1 |
| — | Excel export (monthly) | monthly | 2 | 2 |
| — | Close a page (dangerous) | rare | 3 | 3 (stays deep, keeps the 90-day confirm) |

Target met: weekly ≤ 2, monthly ≤ 3, dangerous deeper. e2e S10d-1 counts these.

## (c) Migrations (additive only; fresh `supabase db reset` + full pgTAP before first push)
1. `20261222100000_s10d_advanced_features`: new table `profile_feature (profile_id, feature, enabled, updated_at)` (feature ∈ discounts · fee_types · poster · nudge), RLS owner-read only, no direct writes; `features_mine()` and `feature_set(feature, on)` (security definer, signed-in only). **As built, no backfill:** a tool with no saved choice is On when the host has already used it (a discount on a student; a non-monthly batch; a poster QR scan), computed on every read, so nobody loses a tool even if they first used it between the migration and the merge.
2. `20261222110000_s10d_age_range`: nullable `batch.age_band_to` + order check; `private.band_to`; `batch_save_v2`, `public_page`, `private.live_card`, `trial_slots` re-created adding `age_band_to` only; `host_trial_requests` adds `batch_band`, `batch_band_to`. An older app that omits the key keeps the saved range (dropped if the new start passes it).
3. `20261222120000_s10d_extra_60`: `host_extra_session_create` re-created (same signature) to take dates ≤ today + **60** (was 14; my plan wrongly said 60 was already allowed; S10d-2 caught it). **A second session on a class day is not additive**: `unique (batch_id, session_date)` on extra classes and `unique (enrollment_id, session_date)` on attendance would both have to be dropped. So: one session per day, as the prompt allows.
4. "Your classes" next-class time: computed from existing batch days + extra sessions; no column.

## (d) Tests
- e2e `tests/e2e/s10d-host-home.spec.ts` S10d-1 … 10 (both phones): tap counts; Your classes across 2 pages; trial Enrol on Today; extra class 60 days ahead (61 refused); bar visible / hidden with keyboard; mode pill; "Mark other n present"; noted children on top; parent month groups; Advanced On/Off + existing users keep tools; age range saved / shown / filtered / warning only outside / host sees age group; Hindi + Bigger text at 320 px, no sideways scroll.
- pgTAP `s10d_advanced_features` (owner only; anon nothing), `s10d_age_range`.
- **Existing tests edited (as built):** `host-bar.spec.ts` + `HostNavLinks.test.ts` (bar always visible, hides while typing; waits for the live page) · `class-times.spec.ts` (title leads with the time) · `roster.spec.ts` (fee-type chips sit behind Advanced) · `roster` / `poster` / `phone-pages` (turn the host's Advanced tool on first) · `s10-trials.spec.ts` S10-6 (Enrol now on Today) · `phone-layout.spec.ts` U4 (Save measured against the host bar's top, which now stays on screen) · `s9c-host.spec.ts` S9c-8 (batch page has 4 rows: Extra class) · `s10b-extra-class.spec.ts` S10b-5 (waits for the live screen before typing a date) · `phone-helpers.ts` (midnight guard extends the test's time limit) · pgTAP `s5_roster`, `s6a_attendance` (public batch keys now include `age_band_to`), `s10b_extra_class` (+61 refused, was +15). `attendance.spec` and `s9b-mode.spec` needed no change.
- Part H: CI port clean-up + retry; IST-midnight tests on a fixed clock.
- **Waits (Aditya's final instruction, 14 Dec):** every `waitForLoadState("networkidle")` in the e2e helpers and specs (~30 files) is replaced by `settled(page)` in `helpers.ts`: the page has loaded, React is live, its `main` / heading shows, and nothing is `aria-busy`. Tests only, no app change. Follow-ups it needed: `phone-helpers.ts` `recordResponses` re-fetches (same headers and cookies) a GET body the browser never finished after 10 s and checks that copy, printing the address (always the Sign in page's background pre-load); `phone-resident.spec.ts` R9 reads each screen's responses before the next; `s9b-speed.spec.ts` the same; `s9d-diet.spec.ts` S9d-4 waits for the page's own downloads before the timed tap; `s10-trials.spec.ts` S10-4 counts declined rows and checks the wiped name has left the host's screen (the row can't be found by the name it just lost); `signin.spec.ts` S2-7 waits for the server-drawn Hindi page, and after opening Consent waits to be sent Home before the next page; `gallery.spec.ts` toast ✕ allows 0.01 px sub-pixel rounding (iPhone measured 43.9998).
- **Known flake (Aditya, 15 Dec, rule 4):** `s9d-diet.spec.ts` S9d-2 skipped on CI WebKit only (first Need help open 635 ms vs 300 on the shared runner). Runs on CI Pixel and every local run.
- **Known flake 2 (Aditya, 15 Dec, rule 4):** `s9c-profile.spec.ts` S9c-5 skipped on CI WebKit only (Profile never reached "load" in 30 s, twice). First job for S-INFRA.

## (e) Paid cost
₹0. No new service, no paid plan.

## Advanced features (Part E, as approved)
Hidden when Off: **Discounts** (the discount part of the student sheet), **per-class / one-time fee types** (the "How is it
paid?" chips; new batches are monthly), **Poster** (the Poster link on a class page's Your page). Stay visible: make-ups,
Share my page, Excel export. Off by default for a new host; On for a host who already used the tool; Off never deletes.
Nudge on Today after 28+ days AND attendance on 8+ days, once (No thanks = gone for good); one line at the end of host
onboarding. Food / service pages keep the Poster link (the switch is a class-host card).

## Part G · phone alerts: evidence (read-only)
- Shared database: **1** phone subscription, origin `https://aangan-haat.vercel.app` (Production), push service `web.push.apple.com`, made 14 Dec 10:24 IST: Aditya's iPhone.
- Counters 14 Dec: `push_failed` 1 (the 403 before PR #16), `push_test` 3, `push_enabled` 2 (6 on 13 Dec). No `push_sent` yet: no real class alert has gone out since (test alerts are counted as `push_test`).
- Aditya after PR #16 (14 Dec): **test alert OK**, "Sent" on the card, arrived on the locked iPhone at 3:22 PM.
- Finding: the 403 is gone after PR #16. Nothing else changed in the push system in S10d (as the prompt asks). Still unproven: a **real** alert (present / absent / message) reaching the phone. That is phone step S10d-M6 in the full test.
- Noted for S10e: two similar switches, Profile › Settings › "Alerts" (consent) and Phone alerts (this phone). Merge them in S10e.
