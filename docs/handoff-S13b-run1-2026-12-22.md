# Handoff · S13b run 1 (Levels and badges) · 22 Dec 2026

## Active context
A class host can record which level each student has reached, and give 3 fixed badges, but only after that child's parent has
ticked a box for that class. Only that parent sees it, with "10 / 25 / 50 / 100 classes attended" counted live. **The admin
switch "Levels and badges" is Off** when this merges, so nobody sees any of it. **Run 2 (families list, offer text) is not
started.**

## Decisions made
Aditya: "Go with defaults" (Q1–Q6, listed in `docs/STATE.md`). The 12 small decisions made while building are there too.

## aangan-ui §7 self-audit (changed screens, 320 px, en + हिं, normal + Bigger text)
1. Rules §0: pass. Facts only; a unit test refuses praise, rank, exam boards and "certificate" in every level, badge and line. No comparison, no order by level.
2. Host screens: pass. Row on the class page → tap a student → tap a level. One main button on the editor.
3. No dead ends: pass. No list yet → ready lists; no students → Add students; no yes → a message to send; not linked → the invite.
4. Buttons say what they do: pass ("Save", "Stop levels and badges", "Turn levels and badges Off").
5. Photos: none.
6. Hierarchy: the current level is the coloured line under the name; dates are small.
7. Motion: press feedback, a 220 ms fade when a card opens, the tick. Transform and opacity only; reduced motion = fade.
8. Broken on purpose: 10 levels with 30-letter names and 96-letter meanings, 25 students, 28-letter first names, a student with no name, no students, no list. One very long word breaks at 320 px + Bigger text (real phones are wider).
9. Copy: pass; the longest text is the consent sentence, fixed by the brief.

`animation-performance`: nothing but transform and opacity moves; no work per frame. From code, not recorded on a phone.
`break-ui`: found and fixed: "What it means" showed only 25 of 100 letters (now two lines); badges came in a different order on
different rows; the host could briefly see an old level after the parent stopped and said yes again.

## Open threads
- **23 Dec nightly backup:** the first one with the S13c and S13e tables. Check it first (red = fix #1). S13b's 5 tables come after.
- **Lawyer rows 49, 51–55 and 56–58.** All three switches stay Off until then. Row 56 asks about counting and levels separately.
- **Run 2 must merge before 3 Jan** (its Privacy lines also go inside `launch-1`).
- Hindi to check by eye: the ready lists in `messages/levels.hi.json`.

## Key artifacts
- Database: `supabase/migrations/20270104100000_s13b_levels.sql`, `supabase/tests/database/s13b_levels.test.sql`.
- Code: `src/lib/levels/`, `src/app/host/batches/[id]/levels/`, `src/app/(focus)/activities/progress/[enrollment]/`,
  `src/app/(resident)/progress-actions.ts`, `src/components/aangan/ProgressRow.tsx`, `messages/levels.{en,hi}.json`.
- Tests: `tests/e2e/s13b-levels.spec.ts`. Screenshots: `docs/plans/s13b-shots/`.
- **For run 2:** `tool_offer` + `tool_offer_dismiss` are ready for offer O4 (add its name to the function's list, and to
  `dismissOffer` in `src/app/host/offers/actions.ts`). `families_campaigns` needs its own `available` key in
  `features_all_mine`, the same check in `host_tool_set`, and a line in `TOOL_GROUPS_LIVE`. LAWYER-CHECKS continues at row 59.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY, trust and progress:** "Levels and badges: **V1.0** (S13b run 1, 22 Dec 2026), switch Off. A host records the
  level each student has reached, only after that parent ticks a box (`child-3`) for that class. Only that parent sees it.
  3 fixed badges + classes attended (10 / 25 / 50 / 100), counted, not stored. Stop deletes it at once. No streaks, marks,
  remarks or comparison. Legal lines inside `launch-1`, no re-accept."
- **Phone-test checklist (117–121, run 1–2 Jan):** copy from `docs/PHONE-TESTS.md` › S13b run 1. Switch On before, Off after.
- **Lawyer list:** rows 49 and 51–58 in `docs/legal/LAWYER-CHECKS.md`.

## Next step
Run 2 in a fresh session once this PR has merged: paste the same brief with "Run 2".

## Carry-forward prompt
"Run 2. Read CLAUDE.md, docs/STATE.md and docs/handoff-S13b-run1-2026-12-22.md. S13b run 1 is merged with its switch Off. First
record its merge, CI time, the full `main` run and the 23 Dec nightly backup, then build Parts F–G of the brief below."
