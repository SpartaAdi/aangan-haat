# S10 · Free trials + parental consent (+ one-off class, photo count) — plan

Status: **built** (13 Dec 2026) · approved (Aditya, 13 Dec 2026: "Defaults for all 5"). Branch `seg/s10` from `origin/main` `7d51e74` (PR #12; all checks green, including "Backup path").
Paid cost: **₹0** (no new service; Supabase, Vercel, Firebase and web push stay on their free plans).

## Pre-flight
- No `seg/s10` branch, no S10 migration, no S10 commit on any branch before this session.
- `main` = `7d51e74` (not `fb97acc`: PR #12 merged after the prompt was written). CI ✓, Database migrations ✓, Vercel ✓.
- Q11 (JS budget rule) is **already adopted** (13 Dec, CLAUDE.md + SEGMENTS.md). Not asked again.
- `docs/LEGAL.md` doesn't exist in the repo; the legal notes are `docs/legal/LAWYER-CHECKS.md` (#7, #10 cover parental consent) and `content/legal/pilot-1/*`.

## Screens
| Screen | Tag | What changes |
|---|---|---|
| Listing page `/p/<code>` StickyCTA | WEAKER | "Book free trial · Thu 4:30 PM" first when the page offers trials and a slot is open; WhatsApp stays as a link |
| Trial sheet (on tap, preloaded on press) | NEW | slot chips · For my child / For me · child name + band (or a saved child) · consent box · Request trial |
| My activities `/activities` | WEAKER | Trials section on top (Waiting · Accepted with address + note · Ended / Declined); one-time consent card for already-linked parents |
| `/updates` | WEAKER | trial accepted / declined / expired items |
| Your page `/host` | WEAKER | row "Free first class: On/Off" + "What to bring" note |
| Host Today | WEAKER | "Trial requests (n)" card above the 3 tiles, only while requests wait (no 4th tile) |
| Trial requests `/host/trials` | NEW | Accept / Decline; after the slot: Enrol / Not this time |
| Mark attendance | EXISTS | accepted trial children show with the existing "Trial" chip; **no client JS added** |
| `/join/<key>` + "Yes, that's us" card | WEAKER | same consent box before linking |
| Extra class today (replaces "Add a class today") | NEW | batch → time → Save; Message step 2 opens prefilled |
| Parent class page | WEAKER | "Extra class · Sat 14 Dec, 5–6 PM" |
| Feed card | WEAKER | "1/3" pill when ≥ 2 live photos |
| Admin 6-digit box | WEAKER | hint line (X-1) |

## Migration (one file, additive only)
`20261219100000_s10_trials.sql`
- `trial_request` (as in the prompt §A) + indexes; RLS on, all privileges revoked, no policies.
- `business.offers_trial bool default false`, `business.trial_note text null` (≤ 140).
- `consent.purpose` check widened with `child_data`; `consent.subject_ref uuid null`. `child_data` rows only via RPC (trigger refuses a direct insert of that purpose).
- `batch_extra_session` + RLS like `batch_cancel`; `expected_students` / `day_students` / attendance trigger / parent screen / `sync_dues` / push read it (functions replaced with `create or replace`, same signatures).
- `feed_live` / `search_live` / `public_page` gain `photo_count`.
- RPCs: `trial_slots(code)` (anon-safe), `trial_request_create`, `trial_request_cancel`, `my_trials`, `my_children`, `host_trial_requests`, `host_trial_decide`, `host_trial_enrol`, `host_trial_close`, `business_trial_set`, `consent_child_give`, `batch_extra_set`, `batch_extra_remove`, `system_purge_trials`.
- Nightly job: trial child data wiped as in Q7; audit counts only.

## Tests
pgTAP: every RPC + RLS rule in §A (other host, other parent, anon, flat only to requester in window). Unit: slot picker (IST, cancels, holidays, time changes, extras, seats), consent text version. Playwright S10-1 … S10-12 on both phones, step IDs first, rows in `docs/PHONE-TESTS-MAP.md`.

## Order of work (one green commit per part)
A data → B resident → C host → D consent doors → E (extra class, pill, X-1). If context runs short after D, E moves to S10b (allowed by the prompt).

## Answers from Aditya (13 Dec 2026)
1. Mobile needed to enrol → ask for a confirmed mobile before Request trial (same screen as `/join/<key>/mobile`). Default.
2. Consent `child-1` on the trial sheet, `/join`, "Yes, that's us" + one-time card for linked parents. Default.
3. Host sees child first name, age band, parent first name, batch, date (never flat, tower or phone during the trial); parent sees host tower + flat from Accept to 7 days after. Default.
4. "Extra class today" replaces "Add a class today". Default.
5. Saved children = derived from linked students + own open trials; no new child store. Default.
Q1, Q2, Q7, Q8, Q10: prompt defaults. Q11 already adopted.

**Additions:** (1) migration additive only: no drops, renames, or NOT NULL on existing columns (shared DB). If it can't be tested locally, stop and don't push. (2) Log the "Please confirm what we keep" card and the `child-1` wording as pre-launch lawyer items in `docs/legal/LAWYER-CHECKS.md`.

## As built (13 Dec 2026)
- **Moved to S10b:** "Extra class today" (Q9, S10-10) and the `batch_extra_session` table, so none of it is in this migration. Revoking the v1 roster functions also waits for S10b.
- **Different from the plan above:** no `feed_live`/`search_live`/`public_page` change (only `private.live_card` gains `photo_count`); consent is written inside `trial_request_create`, `roster_invite_accept_v2`, `roster_match_answer_v2` and `consent_child_answer` (no separate `consent_child_give`); new `my_consent_cards`, `my_trial_updates`, `host_trial_waiting`, `system_push_trial`.
- **Alerts:** never a child's name or a flat (the host alert names the class only).
- **Numbers, tests, decisions:** `docs/STATE.md` › S10.
