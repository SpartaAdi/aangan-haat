# Handoff · S-IA plan (navigation and screens re-plan) · 21 Dec 2026

## Where it stands
- **Plan only, approved.** Aditya: "Go with defaults" for Q1–Q5 (21 Dec 2026). Docs-only PR from
  `claude/festive-ride-paqqmv` with auto-merge on (number in STATE once it merges). No change in `src/`, `supabase/`,
  `messages/`; no migration; no phone checks.
- `main` before this segment: S-DOMAIN `2b2477f`, CI green (10 min), migrations green.

## What the PR holds
- `docs/plans/IA-replan.md`: the approved plan (one-screen summary on top). Every route tagged EXISTS / WEAKER / NEW,
  new trees, Advanced-Off map, one-time offers, tap counts, page budgets, data per tool, 3.3 note, road map.
- `docs/plans/ia-shots/before/` (27 shots, en / hi / Bigger text, 320 px, `scripts/ui-audit.mjs`) and
  `docs/plans/ia-shots/after/` (10 low-fi sketches from `sketches.html`).
- `docs/PRODUCT.md` drift fixed; `docs/STATE.md` Step 0 + plan status.

## Decided (defaults)
1. Host More = own screen `/host/more`, 4 groups; account + privacy rows stay on it (shared server component), so no
   basic job gets longer. Host-only rows leave `/profile`.
2. 3.3 second class same day = additive `batch_extra_slot` + `attendance_extra` + one `attendance_all` view (the real
   blocker is `attendance` unique `(enrollment_id, session_date)`).
3. Tools: one switch per group on `/host/more/tools`, all Off; new table `host_tool` (not widening
   `profile_feature`'s check list); 6 offers per plan §B.4.
4. No 5th resident tab. 5. Low-fi only.

## Next session = S-IA build (from its own brief; never start it unasked)
1. Record this merge in STATE; check `main`'s run and the 22 Dec nightly Database backup (rule 12, 14).
2. Build per plan §B.13 row 0: `/host/more`, `/host/more/tools`, `host_tool` (+ RLS pgTAP), host bar More target,
   `hostTabFor` (`/host/more` = more; `/profile` no longer "more" for hosts), Your page footer link, Today nudge target
   `/host/more/tools`, admin nav groups. Tests that point at `/profile` for host rows will need updating
   (`s9c-profile`, `s10d-host-home`, `s13a-helpers`, `host-bar`, `roster`, `poster`, `phone-pages`).
3. Budgets: `/host/more` ≤ 163 KB; Mark attendance and host Today +0; `/profile` must not grow.

## Local runs in a cloud session (what worked here)
- `dockerd &` by hand; Supabase CLI 3.2.0 from GitHub releases into `/usr/local/bin`; `scripts/ci-supabase.sh`;
  `ANALYZE=true pnpm build`; `next start -p 3100`; `node scripts/ui-audit.mjs http://localhost:3100 <dir> --only=… --envs=en-320,hi-320,en-big-320 --flat`.
