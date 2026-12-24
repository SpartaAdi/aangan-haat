# Handoff · S-AUDIT run 2a (corrections) · 24 Dec 2026

## Active context
The audit's safety, food, deletion and wording corrections are built in one PR, "S-AUDIT run 2a: corrections", with auto-merge on. The merge time is the go-live time of the corrected legal lines. The redesign hasn't started.

## Decisions made
- Aditya, "Go with the defaults": an Unpublish for child safety waits for an admin · a closed page with a pause is kept until the pause is lifted or the account is deleted · a pause isn't remembered after an account is deleted (lawyer row 73).
- The pages stay `launch-1`, corrected in place: Production had no real resident and no yes to `launch-1`. The class box is `child-5`; `child-1` to `child-4` are untouched.
- Every decision made while building is in the PR's report and in `docs/STATE.md`.

## Open threads
- **Aditya:** private backup repository and token (`docs/RUNBOOK.md` › Backups, 6 clicks), then the delete button · new fixed codes for the test numbers in the Supabase and Firebase dashboards · phone steps 148 to 156.
- **Lawyer:** rows 71 to 76 waiting, with the 8 questions from the audit.
- **Next session:** record the merge in STATE.md and as the go-live time in CHANGES-launch-1.md; check the full `main` run, the migrations, the deployment and the nightly backup; then write the SEC-1 to SEC-5 details into `docs/PRE-LAUNCH-AUDIT.md` (Aditya has them) and mark the fixed rows there.

## Key artifacts
- Database: `supabase/migrations/20270112100000` to `20270112160000`; tests `supabase/tests/database/saudit2a_*.test.sql`.
- Word lists: `src/lib/host/content.ts` (change them there, then `node scripts/content-rules-sql.mjs` for a new migration).
- Backups: `scripts/backup-store.mjs`, `.github/workflows/db-backup.yml`, `delete-old-backups.yml`.
- Legal: `docs/legal/CHANGES-launch-1.md` › S-AUDIT run 2a (every line, before and after, English and Hindi); `docs/legal/LAWYER-CHECKS.md` rows 71 to 76; `docs/RETENTION.md`.
- For Aditya: `docs/RUNBOOK.md`, `docs/LAUNCH.md`.

## Screens: `aangan-ui` §7 self-audit (audit only; 320 px, Hindi, Bigger text)
Checked: Your page, Your pages, Publish, Edit name, Delete my account, What you agreed to, the class consent card, the updated-terms screen, Admin › Flat checks, FSSAI, Pages, Reports. Pictures: `docs/plans/s-audit-2a-shots/`.
1. Non-negotiables: pass. No new badge, count, price or ranking. Admin lists show 4 digits only.
2. Host screens: pass. No new main action, no extra tap in a core flow.
3. Dead ends: pass. "Can't be published right now" links to Help; a refused word says where it can go. One gap (MEDIUM): the same line on the event form has no link; Your page explains the pause and has it.
4. Buttons say what they do: pass.
5. Photos: not touched.
6. Type, radius, hierarchy: pass; only existing cards and tokens.
7. Motion: none added.
8. Break it: long names, Hindi and Bigger text wrap; nothing is cut off or scrolls sideways.
9. Lean copy: two kinds of line are over 12 words on purpose: what the delete screen promises, and why a page can't be published.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY, safety:** "S-AUDIT run 2a (24 Dec 2026): only an admin lifts a pause by Aangan. Food for sale goes live only on a food page. No phone or flat number in public words. A page that was ever live keeps its type."
- **BUILD-SUMMARY, admin:** "Phone numbers show 4 digits until a reason is given; each opening is logged. One neutral alert to admin phones for each report or complaint, day or night."
- **BUILD-SUMMARY, backups:** "Private repository `aangan-backups`, 30 days, restored and compared from there every night. Token expires on ____."
- **LEGAL §5 (consent versions):** "`child-5`, class box, from this merge: 'Attendance is deleted 90 days after {child} leaves the class.' Hindi says 'age group'. `child-1` stays for the trial box."
- **LEGAL §6 (retention):** "Attendance: 90 days after the child leaves that class. Tiffin customer rows: 13 months after the last tiffin. Class messages: 90 days. Page-open totals: 180 days. A closed page: 90 days, longer only while a pause is on it."
- **PHONE-TESTS:** steps 148 to 156.

## Next step
Aditya does the backup clicks, one at a time.

## Carry-forward prompt
> Read docs/STATE.md and docs/handoff-S-AUDIT-run2a-2026-12-24.md. First record the S-AUDIT run 2a merge (its time is also the go-live time of the corrected legal lines: write it in CHANGES-launch-1.md). Check the full `main` run, the migrations, Production and the last nightly backup. Then, only if it is live on Production, add the security details I paste below to docs/PRE-LAUNCH-AUDIT.md and mark the fixed rows. Don't start the redesign.
