# Handoff · S-AUDIT run 1 (audit only) · 24 Dec 2026

## Active context
The pre-launch audit is written: `docs/PRE-LAUNCH-AUDIT.md`. Verdict today: **NO-GO**. Sixteen checks failed as Blockers, which is 9 pieces of work, all size S. Nothing in the app was changed.

## Decisions made
- Aditya answered "Defaults" to all seven questions; they are listed at the top of `docs/STATE.md`.
- SEC-1 to SEC-5 are named in the report without details, because the repo is public. Never write the details in a file, commit, PR or branch name before the fix is live.
- Backups: proposal is a private GitHub repository with release files, same nightly job and restore check.

## Open threads
- Aditya decides: the new class sentence (L.1), and a phone alert for reports and complaints (L.3).
- `LEGAL.md` and the Legal Brief were never attached, so their own rows (A.0, B.1) are still BLOCKED.
- Dashboard list H.1 to H.8, Vercel's free plan (E.5), the two "Tell neighbours" texts (G.3).
- Lawyer: 8 questions before 3 Jan, rows 70 to 72 new.

## Key artifacts
- `docs/PRE-LAUNCH-AUDIT.md`: Blockers, Run 2 order with sizes, what only Aditya or the lawyer can do, the full table.
- `docs/legal/LAWYER-CHECKS.md` rows 70 to 72; `docs/legal/CHANGES-launch-1.md` (go-live of S13g2 run 2).

## Rules for Run 2
- Count Production profiles first. A real resident there = stop and ask before touching `launch-1`.
- Database changes additive only. Never edit a `child-*` sentence: add a new version.
- Every changed legal line in English and Hindi, in CHANGES-launch-1, with a lawyer row.
- Tag tests for the SEC items, the child sentence and account deletion `@critical`. New phone steps start at 148.

## Next step
Aditya says "go Run 2" in a new session and pastes the security details.

## Carry-forward prompt
> S-AUDIT Run 2a, fixes only. Read `docs/STATE.md`, `docs/handoff-S-AUDIT-run1-2026-12-24.md` and `docs/PRE-LAUNCH-AUDIT.md`. Do the nine rows under "What must be fixed before launch", in that order. My answers: new class sentence = [yes/no], phone alert for reports = [yes/no]. The security details are below: keep them out of every file, commit and PR. Questions and plan in one stop, then wait. Merge by 28 Dec.
> [paste the SEC-1 to SEC-5 details here]
