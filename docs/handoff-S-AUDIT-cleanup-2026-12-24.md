# Handoff · S-AUDIT clean-up (closes run 2a) · 24 Dec 2026

## Active context
Run 2a is live and its loose ends are closed in one PR, "S-AUDIT clean-up: close run 2a", with auto-merge on. The redesign hasn't started.

## Decisions made
- The Hindi "he/she" pairs are kept on one line by how the sentence is drawn (`src/components/aangan/KeepPairs.tsx`). No word, version or fingerprint changed: still `child-5`, `child-1`, `child-2`.
- The trial and waitlist boxes had the same break, so they use the same helper.
- The full test run on `main` keeps its 8 parts, but the iPhone files are shared out by measured time (`PWTEST_SHARD_WEIGHTS` in `ci.yml`), because part 3 had come within 24 seconds of the 14-minute stop.
- `docs/PRE-LAUNCH-AUDIT.md`: 38 PASS, 26 FIXED, 1 open (D.15, backups), 11 moved to the redesign, 9 waiting for a person, 2 not applicable. NO-GO until run 3. No fixed launch date.

## Open threads
- **First check of the next session:** the full `main` run after this merge. Look at the minutes of parts 1 to 4 (expected about 7 to 9 each). It is the first real proof of the new split.
- **Then the 25 Dec nightly backup** (02:30 IST): the first one after run 2a. It should still say 118 tables: run 2a added columns, not tables.
- **Aditya:** the private place for the backups (`docs/RUNBOOK.md` › Backups).
- **Lawyer:** rows 70 to 76. Next free row 77.
- **Phone:** steps 148 to 156 as before; 151 covers this fix. Next free step 157.

## Found, not built
- Two more boxes hold the same kind of pair and could break the same way: a child's competition entry (`src/app/event/[id]/Entries.tsx`) and levels and badges (`src/app/(focus)/activities/progress/[enrollment]/page.tsx`). Both are behind switches that are Off. `<KeepPairs>` fixes each in one line.
- Other Hindi lines outside the consent boxes have such pairs too (about 38 lines in `messages/hi.json`). None was seen breaking in the layout test. The redesign can use the helper wherever it draws one.

## Screens: `aangan-ui` §7 self-audit (audit only; 320 and 390 px, Hindi, Bigger text)
Checked: "Yes, that's us" (with and without a name), the one-time card, the invite link, the trial sheet, the waitlist form. Pictures: `docs/plans/s-audit-cleanup-shots/`.
1. Non-negotiables: pass. The same words, no box ticked in advance.
2. Host screens: not touched.
3. Dead ends, 4. buttons, 5. photos, 6. type and radius, 7. motion: not touched.
8. Break it: every width from 320 to 430 px in steps of 5; a long typed name still wraps, nothing runs off the side.
9. Lean copy: consent sentences are long on purpose; no new line was added.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY, audit:** "Pre-launch audit after run 2a (24 Dec 2026): 26 of 38 failed checks fixed, 15 of 16 Blockers. Open Blocker: backups in a private place. 11 checks moved into the redesign. NO-GO until run 3. No fixed launch date."
- **BUILD-SUMMARY, legal:** "Corrected `launch-1` lines and class sentence `child-5` live since 24 Dec 2026, 13:42 IST."
- **Working rules:** "When a change touches words on a screen, the whole phone-layout test runs on both phones before the push."

## Next step
R0, the redesign plan, in a fresh session, when Aditya says so.

## Carry-forward prompt
> Read CLAUDE.md, docs/STATE.md and docs/handoff-S-AUDIT-cleanup-2026-12-24.md. First record the merge of the clean-up PR in STATE.md, check the full `main` run (minutes of parts 1 to 4) and the 25 Dec nightly backup. Then start R0 as I describe below.
