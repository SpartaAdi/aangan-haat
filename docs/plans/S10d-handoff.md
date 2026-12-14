# S10d handoff (written 14 Dec 2026, after repeated worker restarts)

**Task:** finish S10d (host home "two taps") per `docs/PROMPTS.md` › S10d and `docs/plans/S10d-host-home.md`; merge on green.
Aditya approved the plan (Q1/Q2/Q4/Q5 defaults; Q3 = Advanced hides Discounts, per-class/one-time fee types, Poster only).
Test alert after PR #16: OK on the locked iPhone.

## Done (branch `seg/s10d`, pushed; CI smoke + Database migrations green on `0d47344`)
- Part A Your classes · B extra class ≤ 60 days (app + DB `20261222120000_s10d_extra_60`) · C bar always visible, pill,
  Close link · D Mark other n present, noted on top, parent months · E Advanced switch (`20261222100000`) · F age range
  (`20261222110000`) · H CI clean start + IST-midnight guard · I `tests/e2e/s10d-host-home.spec.ts` (S10d-1 passes locally;
  S10d-2 found the 14-day DB cap, fixed; rest not yet run locally).
- pgTAP 33 files / 1350 pass on a fresh `supabase db reset`.

## Next, in order
1. Open the PR (full Playwright runs only on a PR); fix any S10d-2…10 failures from CI.
2. Bundle table: `ANALYZE=true pnpm build && node scripts/perf/bundle-report.mjs` vs main (Mark attendance must not grow; Today ≤ 162 KB).
3. Docs: STATE.md, SEGMENTS.md, ARCHITECTURE.md (age range, advanced switch, extra ≤ 60), DESIGN.md (done in Part C),
   PRODUCT.md, PHONE-TESTS-MAP.md rows S10d-1…10, PHONE-TESTS.md W13 (M1–M6), PROMPTS.md (this prompt).
4. Screenshots 320 px EN / HI / Bigger text (S10d-10 attaches them); PR body per prompt §6; merge on green.

## Edited existing tests (and why)
class-times (time-first title) · host-bar + HostNavLinks.test (bar always visible, hides while typing) · roster
(fee-type chips behind Advanced) · roster/poster/phone-pages (turn the Advanced tool on for the host) · s10-trials S10-6
(Enrol now on Today) · pgTAP s5_roster/s6a_attendance (public batch keys + age_band_to) · s10b_extra_class (+61 refused, was +15).
