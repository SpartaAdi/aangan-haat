# Handoff — Aangan Haat · S-INFRA (Faster CI, preview database, repo rules) | 16 Dec 2026

## Active Context
S-INFRA is finished and merged. CI before a merge takes about 7 min: only the @critical tests run, in 4 parts on WebKit iPhone + Pixel 5. Merges happen by GitHub auto-merge when "Merge gate" passes, with no session watching. After a merge, the full suite runs on `main` in 6 parts (about 7.5 min). `seg/*` pushes migrate the preview database only; only `main` migrates Production. `main` is green as of merge `c7417ff` (PR #20).

## Decisions Made
- **Merged:** PR #17 (S10d, `418ca9b`), #18 (S-INFRA, `f518069`), #19 (backup ports + After merge fix, `f5e753b`), #20 (6-part full suite + test-window cleanup, `c7417ff`).
- **Merge-blocking = `@critical` only:** sign-in, consent, privacy, RLS/permissions, fees, attendance (113 tests per phone). Everything else runs after merge on `main`.
- **One required check, "Merge gate":** the branch rule on `main` is active, "Allow auto-merge" is on, and "Automatically delete head branches" is on.
- **Preview database `aangan-preview`:** has all 36 migrations plus 4 SAMPLE hosts (`supabase/preview-seed.sql`) and uses email-code sign-in. Vercel Preview env vars point to it; Production env vars are unchanged.
- **Backup restore ports moved 553xx → 253xx:** the old ones sat in Linux's temporary-port range and clashed on GitHub's machines. Production backup + restore check verified: 75 tables, counts match.
- **After merge Action:** every merged `seg/*` PR also deletes all other merged `seg/*` branches, and a branch that's already gone counts as done. All 28 old `seg/*` branches are deleted (their commits are in `main`, checked on GitHub).
- **S9c-4 (Profile, iPhone):** a test problem, not the app. 36 test windows were left open. `tests/e2e/fixtures.ts` now closes windows from earlier spec files. No skip.
- **Known flakes:** 0 of 2 (S9d-2 and S9c-5 skips removed).
- **Test-pyramid plan** (`docs/plans/TEST-pyramid.md`): approved as direction only. It becomes its own segment after the core V1 segments and before the pre-launch audit. Any change to a privacy, RLS, money, sign-in or consent test needs Aditya's explicit OK.
- **Rejected:** automatic retries; plain branch pushes triggering CI; local merge + `git push origin HEAD:main` (now only a fallback when Aditya asks).

## Open Threads
- **Acceptance 3 (auto-merge with no session open):** works in practice (PRs #19 and #20 auto-merged), but always while a session was still open. The next segment's PR is the clean proof.
- **Preview limits:** phone and Google sign-in buttons show but fail on the preview (recommend leaving them). Host screens can't be tested on the preview yet; a later option is a "make my preview account a host" action.
- **Optional:** a GitHub Environment "production" restricted to `main` (needs Aditya's OK).
- **Optional later Production clean-up:** unused Vercel Supabase-integration env vars (needs Aditya's OK, in a later segment).
- **This session can't:** start or re-run Actions, delete branches by API, or reach vercel.app. Aditya taps "Re-run failed jobs" when needed. The network allow-list now includes `productionresultssa1.blob.core.windows.net`, a one-off for downloading CI artifacts; other runs may use a different `productionresultssa…` host.
- **For S10e (from S10d/S-INFRA):** an app-side timeout with a "Try again" message; decide how to measure the speed limits (S9d-2/S9d-4 are now CI warnings); the toast covers the make-up link (UX, not fixed).

## Key Artifacts
- `CLAUDE.md`: "Segment rules" (13 rules).
- `docs/STATE.md`: S-INFRA section, including the test-pyramid decision and the causes of all 4 red runs.
- `docs/plans/INFRA-preview-db.md`, `docs/plans/TEST-pyramid.md`.
- `.github/workflows/ci.yml` (gate → checks → e2e 4 or 6 parts → Merge gate), `db-push.yml` (main → Production, `seg/**` → preview), `after-merge.yml`, `db-backup.yml`.
- `tests/e2e/fixtures.ts` (open-requests printout + leftover-window cleanup), `tests/e2e/bin/psql` (stand-in), `scripts/e2e-local.sh`, `scripts/db-backup.sh`.
- Preview: https://aangan-haat-git-seg-s-infra-spartaadis-projects.vercel.app (gone now that its branch is deleted; each `seg/*` branch gets its own).

## Next Step
Start **S10e** only when Aditya asks. Its first step records the S-INFRA merges (PR #18–#20, `c7417ff`) in STATE.md, then it follows the Segment rules: questions first, and auto-merge on green.

## Carry-Forward Prompt
```
Aangan Haat — new segment. Read CLAUDE.md (Segment rules), docs/STATE.md (S-INFRA section: CI, preview DB, auto-merge) and docs/handoff-S-INFRA-2026-12-16.md first. State: main green at c7417ff; merges go via auto-merge on the "Merge gate" check (@critical tests, 4 parts); full suite runs after merge on main in 6 parts; seg/* pushes migrate the preview DB only. Local iPhone runs = WebKit in the Playwright Docker image (scripts/e2e-local.sh). Segment: [S10e brief here]. Start with 3–5 questions, each with a recommended default, then stop.
```
