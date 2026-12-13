# S10b · Extra class today (one-off class) + retire the v1 roster functions — plan

Written 13 Dec 2026, branch `seg/s10b` from `main` a9ea890 (S10 merged as e76f320; CI, Database migrations and Vercel Production all green on a9ea890).
**Status: approved 13 Dec 2026; built (Parts A–E). Final; "As built" at the end.**
Paid cost: **₹0** (no new service, no new vendor; Supabase + Vercel as today).

## Why
"Add a class today" (S9c) ticks today's weekday on the batch, so one extra Saturday becomes **every** Saturday. S10b makes it one class on one date. Also: since Production runs S10, the old consent-less roster functions (v1) can be switched off.

## Screens
| Screen | Tag | What changes |
|---|---|---|
| Host Today, no class today | WEAKER | "Add a class today" → **"Extra class today"** + quiet link "Add {day} every week instead" (today's S9c flow). Still 3 tiles. |
| Host Today, extra class on today | WEAKER | the class shows in today's list with an "Extra class" chip (server-rendered, like "Time changed") |
| Extra class page `/host/today/extra` | NEW | batch (1 batch = skipped) → date (today; "Another day" = next 14 days) → time (prefilled usual time + length) → Save. Own route, so Today's first load stays the same. |
| Message step 2 | EXISTS | opens prefilled "Extra class: {batch} · Sat 14 Dec, 5–6 PM" (new template, `custom` kind, no DB change); Skip works as now |
| Message → Class cancelled on an extra date | WEAKER | removes the extra class instead of cancelling a weekly class; refused once marked (same red line) |
| Mark attendance `/host/attendance/[batch]/[date]` | WEAKER | header line "Extra class" (server-rendered); list = all active students |
| Parent class page + My activities | WEAKER | "Extra class · Sat 14 Dec, 5–6 PM" |
| Public page, feed, trial slots | unchanged | never show extra classes |

## Migration (one file, additive) `20261220100000_s10b_extra_class.sql`
- New table `batch_extra_session(id, batch_id, session_date, start_time, end_time, created_by, created_at, unique(batch_id, session_date))`, RLS on, privileges like `batch_cancel` (owner host selects; writes only via functions).
- New functions: `host_extra_session_create(batch, date, start, end)`, `host_extra_session_remove(id)` (both owner-only, audit_log with ids/counts), `private.is_extra(batch, date)`.
- `create or replace`, same return shape + new keys only: `expected_students`, `private.on_their_day` (an extra date counts for every active student), `private.batch_start_on/end_on` (extra times), `attendance_batches` (+`extra`, `on_day` true on an extra date), `attendance_sheet` (+`extra`), `my_attendance` (+`extras` for the next 14 days), `batch_cancel_set` (on an extra date: removes it, +`extra_removed`).
- Not touched: `trial_slots`, public page, feed. Per-class dues need no change (they already count every "present" in the month); monthly dues unchanged.
- **Part B:** `revoke execute on function public.roster_invite_accept(text), public.roster_match_answer(uuid, boolean) from public, anon, authenticated;` No DROP. Undo = `grant execute … to authenticated;`. Checked: no code in `src/` or `tests/` calls v1 any more.

## Tests
- pgTAP `s10b_extra_class.test.sql`: create/remove owner-only; another host / parent of another class / anon see nothing; batch weekdays unchanged after create; per-class due +1 fee for a present on an extra date; monthly due unchanged; remove refused after a mark; date outside today…+14 refused; IST boundary at 23:30 IST; date the batch already runs refused; cancelled date allowed. v1 not executable by anon/authenticated; v2 still works and still needs consent.
- e2e `tests/e2e/s10b-extra-class.spec.ts` S10b-1 … S10b-8 (both phones), map row S10-10 → S10b-1.

## Order of work
A data (migration + pgTAP, fresh local DB first) → B revoke → C screens → D e2e → E UI self-QA → docs → PR → merge on green.

## Answers from Aditya
13 Dec 2026: "Defaults for Q1, Q2, Q4, Q5."
- Q1 date: today, "Another day" = next 14 days; a day the batch runs is refused; a cancelled day may become the extra. Default.
- Q2 flow: Extra class today → batch → time → Save → Message step 2 prefilled; "Add {day} every week instead" keeps S9c. Default.
- **Q3 (changed):** everyone active in the batch is expected, **but an extra-class date never triggers the S8 absent push** (Present alerts are fine). Test for it.
- Q4 undo: Class cancelled on an extra date removes it; refused once marked. Default.
- Q5 Mark attendance: zero growth; date picker unchanged; server-rendered "Extra class" line + Today's link. Default.

## As built (13 Dec 2026)
- **Migrations (3):** `20261220100000_s10b_extra_class.sql` (table, create/remove functions, read paths, no absent alert on an
  extra date) · `20261220110000_s10b_retire_v1_roster.sql` (REVOKE only; undo = GRANT, in the file header) ·
  `20261220120000_s10b_my_extra_classes.sql` (`my_extra_classes()` for My activities, so `my_classes` keeps its shape).
- **Screens:** Today empty state (NEW wording + WEAKER-to-quiet weekly link) · `/host/today/extra` (NEW page, server-rendered,
  one client Save button) · Message step 2 (EXISTS, prefilled + green "added" line) · Cancel one day (EXISTS, removes an extra)
  · Mark attendance (EXISTS, server-rendered "Extra class" line + links to other extra dates; date picker unchanged) · parent
  class page + My activities (EXISTS, one new line / chip).
- **Bundle:** host Today 156.3 → 156.3, Mark attendance 160.6 → 160.6 (own code unchanged); new page 156.6; all ≤ 170.
- **Tests:** pgTAP 1257 (s10b_extra_class 67, s10b_retire_v1 16); e2e S10b-1 … 8 both phones; edited tests listed in STATE.
- **Screenshots:** `docs/plans/s10b-shots/` (320 px, English, Hindi, Hindi + Bigger text).

