# S10d · Host home "two taps" — plan (draft, waiting for Aditya's OK)

Written 14 Dec 2026. Branch `seg/s10d` from `origin/main` (after the push fix, `45730f2`). One PR, one green commit per part.
Before S10d: the **push fix** shipped on its own (PR #16, merged `45730f2`).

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
1. `s10d_advanced_features`: new table `profile_feature (profile_id, feature, enabled, updated_at)`, RLS owner-only, writes through a security-definer function; a backfill **insert** (not a rewrite) turning **On** each tool for hosts who already used it.
2. `s10d_age_range`: nullable `batch.age_band_to` + check; read functions `create or replace` adding `age_band_to` only; the save keeps the old value when the key is missing (S10c Part F design).
3. Extra class: **no change**. `batch_extra_session` already takes dates ≤ today + 60. **A second session on a class day is not additive**: `unique (batch_id, session_date)` on extra classes and `unique (enrollment_id, session_date)` on attendance would both have to be dropped. So: one session per day, as the prompt allows.
4. "Your classes" next-class time: computed from existing batch days + extra sessions; no column.

## (d) Tests
- e2e `tests/e2e/s10d-host-home.spec.ts` S10d-1 … 12 (both phones): tap counts; Your classes across 2 pages; trial Enrol on Today; extra class 60 days ahead (61 refused); bar visible / hidden with keyboard; mode pill; "Mark other n present"; noted children on top; parent month groups; Advanced On/Off + existing users keep tools; age range saved / shown / filtered / warning only outside / host sees age group; Hindi + Bigger text at 320 px, no sideways scroll.
- pgTAP `s10d_advanced_features` (owner only; anon nothing), `s10d_age_range`.
- **Existing tests that assert the old bar rule (X11), to be edited:** `host-bar.spec.ts`, `attendance.spec.ts` (bar hidden on Mark attendance), `s9b-mode.spec.ts` (bar presence). Each edit listed in the PR.
- Part H: CI port clean-up + retry; IST-midnight tests on a fixed clock.

## (e) Paid cost
₹0. No new service, no paid plan.

## Push fix evidence so far (Part G, read-only)
- Shared database: **1** phone subscription, origin `https://aangan-haat.vercel.app` (Production), push service `web.push.apple.com`, made 14 Dec 10:24 IST: Aditya's iPhone.
- Card line on Production: **waiting for Aditya's tap** after the push fix deploys.
