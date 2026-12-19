# S12a · Your data, your choice — plan (19 Dec 2026)

Status: **waiting for Aditya's answers to Q1–Q6 + "go"**. Paid costs: **none** (no new service, library or plan; `exceljs` is already in the app).
Branch: `claude/keen-gauss-ioabhr` (this cloud session can push only there, as in V2a / V2b / S-RLS).

## What I found in the code (drives the plan)
- **Deleting the sign-in account already cascades** to almost everything: `profile` → `business` (→ batches, students, dues, attendance, menus, orders, jobs…), `consent`, `grievance`, `help_request`, `trial_request`, `saved_listing`, `resident_prefs`, `demand_request`, `push_subscription`, `kitchen_follow`, `tiffin_*`, `food_declaration`. So "Delete my account" is mostly *one* call plus a few clean-up steps before it.
- **Children on a host's list do NOT cascade**: `student.parent_profile_id` is `on delete set null`, so the child's name + parent phone stay on the host's roster. Parts 3 and 4 need an explicit step for this (Q3).
- **Two admin-only tables block deletion** (`import_batch.uploaded_by`, draft `created_by`, no `on delete`). Only admin accounts own these rows. Plan: an admin account can't use Delete my account (row says "Ask another admin"). No FK change.
- **Complaints are deleted with the account today** (`grievance.profile_id … on delete cascade`), and the Privacy page promises exactly that. See Q6.
- `audit_log` has no FK (outlives accounts, ids only) — stays, as Privacy §6 says.
- Firebase: the app already asks Firebase to delete the number right after sign-in (`src/lib/phone/firebase-client.ts`). I'll verify and note it; nothing new to delete there.
- **`grievance` doesn't fit page reports** (body must be ≥ 5 characters but report text is optional; 24 h / 15 d clocks, not 6 h; a report would vanish if the reporter deletes their account). Plan: one **new table `page_report`** (Part 6).
- The 1-minute `aangan-sms-challenge-expiry` cron isn't needed for correctness: both SMS-code functions already delete expired codes before reading. Safe to run every 5 min.
- The Profile screen *is* the host's More screen (same page, host rows on top), so one change covers both.

## Screens and parts — EXISTS / WEAKER / NEW

| # | Piece | Today | Plan |
|---|---|---|---|
| 0 | STATE.md: S-RLS merged (#29, `239e35b`), `main` green; S12a Current | — | Folded into first code commit |
| 1 | Profile / More grouped **Account · Privacy & data · Help** | **WEAKER**: flat list; Terms/privacy sits under Settings/Help | Three headed groups, same row style; no new bottom-bar item. Privacy & data rows: Download my data · What you agreed to · Delete my account · Terms, privacy & complaints (moved) |
| 2 | **Download my data** | **NEW** (today: "ask us, 15 days") | Server action builds one Excel with `exceljs` on the server (no new client code). Sheet 1 "What's in this file" + "don't forward" (EN/HI). One sheet per kind the person owns (list in brief); hosts get pages/batches/students/attendance/fees/menus/orders/jobs/messages. Never another adult's phone, email or flat (host's own roster keeps the parent name as typed, like the Fees export). Limit 3 a day via `audit_log` `data.exported` (count only). Readers = definer functions on `auth.uid()` only |
| 3 | **What you agreed to** (`/profile/consents`) | **NEW** (consent rows exist, no screen) | Lists latest decision per purpose (+ `child_data` per child) with date + version. Optional ones get **Take back** → confirm sheet → new `consent` row `granted=false` (never update). Required terms: "To stop, delete your account". `child_data` take-back deletes the child's record per Q3 |
| 4 | **Delete my account** (`/profile/delete`) | **NEW** | Confirm sheet: what goes, what stays and why (audit ids; backups roll off in 30 days). Host pages close **at once** via existing `business_close` (S7d). Children unlinked per Q3. Grace per Q2. Then `auth.admin.deleteUser` through the **Auth adapter** (server only, service role); cascade does the rest; passkeys go with the auth user. Same number later = brand-new account |
| 5 | `docs/RETENTION.md` + gap jobs | **WEAKER**: 12 nightly purges exist, no single table | One row per table (data, period, job, Privacy line). New jobs only for gaps (expected: resolved complaints/help requests, cron history, page reports, account-deletion rows; any other gap I find gets listed, not invented). **No existing period changes.** Cron history: daily pg_cron job keeps 7 days; SMS sweep every 5 min |
| 6 | **Report this page** | **NEW** | Quiet text link at the foot of public page + host page view, away from WhatsApp. Sheet: Child safety · Wrong or misleading · Food safety · Something else + optional text (≤ 300, S9 scrubber) → reference "R-123". Child safety (Q4 rules) pauses at once with existing `status_reason='child_safety'`, red admin item with 6 h clock. Others → admin inbox, page stays live. Host sees "Paused while we check a report" + Complaints contact, never who. Admin: existing S4 Resume / Keep paused / Unpublish |

## Database (additive only)
- New tables: **`account_deletion`** (user_id, requested_at, due_at, cancelled_at) if Q2 = grace; **`page_report`** (ref identity, business_id, reporter_id `on delete set null`, reason, text, status, created_at, first_response_due_at, handled_at). Both: RLS on, privileges revoked, writes only via functions; logged-out pgTAP test each.
- New definer functions (`search_path=''`, caller checked): `my_data_export` reader(s), `my_consents`, `consent_withdraw`, `child_data_withdraw`, `account_delete_request` / `_cancel`, `system_account_delete_due`, `page_report`, admin `page_report_list` / `_decide`, `system_purge_*` for gaps, cron-history purge.
- No DROP / rename / NOT NULL. Child removal = new function that deletes child rows first (attendance, notices, days) and blanks the student stub, not an FK change. FKs I'd still like changed later (Aditya to decide, not now): none required.

## Tests
- pgTAP: each new table logged-out; each new purge (old row goes, fresh stays); `consent_withdraw` appends; `child_data_withdraw` leaves Q3's result; deletion leaves no row with the user's id except `audit_log`.
- `@critical` Playwright (both phones): export cross-user (A's file never holds B's rows); delete resident / parent / host (public page 404s, child no longer shows the parent); report → page paused for logged-out visitor, host never sees reporter, admin Resume restores; consent take-back.
- Bundle: before/after for Profile; Mark attendance + host Today ±0.1 KB; confirm sheets as on-tap chunks ≤ 30 KB.

## Lawyer / S12b legal-page lines (draft, plain)
Download in app (3/day) · delete in app (+ grace) · take back each optional consent in one tap · child data take-back deletes the record (host keeps fee rows as "Removed student") · report a page, child safety pauses at once, 6 h first response · complaints retention (Q6) · backups roll off in 30 days (unchanged).

## Order of work (small commits)
1 DB migrations + pgTAP → 2 retention + RETENTION.md → 3 Profile groups → 4 Download → 5 Consents → 6 Delete → 7 Report → 8 messages en/hi, shots (320 px, Hindi, Bigger text) in `docs/plans/s12a-shots/`, aangan-ui self-audit → 9 lint/typecheck/test + pgTAP + `@critical` + touched specs on WebKit → one push, PR, auto-merge, handoff.
