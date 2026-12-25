# RLS audit · S-RLS · 19 Dec 2026

Read-only audit of the database's privacy rules, done on a fresh local database with every migration up to `20261226100000_s13a_host_helpers` (same as `main` at `5640824`). The local counts match the production advisor of 19 Dec 2026 exactly (11 tables with two read rules, 22 tables with no rule, 14 + 215 functions).

## In plain English
- **Nobody can read anything they shouldn't.** Every table has row rules switched on. Logged-out visitors can read only: the society and tower list, published growth tips, and the menu / catalogue items and menu drops of **live** pages. None of these holds a flat number, a phone, a child's name or a schedule tied to a child.
- **The 22 tables with "no rule"** are locked for app users on purpose: no grant at all, so only the server (and the database's own checked functions) can touch them.
- **The 14 functions a logged-out visitor can call** return only what a public page shows: page name, type, tower code, host first name, bio, timings, batch times, fees, seats left, live photos, menu and catalogue. Never a flat, phone, child name, draft page or another person's data.
- **The 215 functions a signed-in person can call** all fix their search path, and each one either checks the caller (owner, parent, subscriber, admin with a fresh second factor) or returns only safe, tower-level data.
- **Grants** give app users only what the row rules need. New tables and functions start locked (the default grants in `public` give nothing to app users).

| Verdict | Tables | Logged-out functions | Signed-in functions | Grants / other |
|---|---|---|---|---|
| PASS | 49 | 14 | 215 | 3 |
| FIX | 0 | 0 | 0 | 0 |
| ACCEPTED | 3 notes (below) | 2 notes | 2 notes | 2 |

**FIX items: none.** The 11 "two read rules" tables are a speed warning, not a leak (Part 2 merges them).

## ACCEPTED, with why
1. **Two read rules on 11 tables** (advisor WARN): both rules are correct; Postgres checks both for every row. Merged in Part 2 (needs Q1).
2. **Logged-out read on `catalog_item`, `menu_item`, `menu_drop`** (live pages only, items switched on / drops published and not ended): the app itself never reads these tables directly (it uses `public_menu` / `public_catalog`), but the rule is harmless and the brief says keep it. Reading the table directly shows `catalog_item.photo_id` even for a photo not yet reviewed; that is only an id: unreviewed files sit in the private `photo-review` bucket, which logged-out users can't open.
3. **`profile.tower_id` is set by the resident** (column grant): it only decides which tower-level counts `tower_kids` shows (≥ 3 children per page, counts only). Flat status can't be changed by the user.
4. **`public_page` on a paused page** returns its name and code with state "paused" (so the page says "paused" instead of "gone"). Name only, no host data.
5. **`page_open`** (logged-out) writes a view count for a live page; capped at 500 per page, day and source.
6. **`page_contact`** (any signed-in resident) returns the host's confirmed phone for a **live** page, 40 a day per person: this is the "Order / Ask on WhatsApp" bridge (product rule 3), so by design.
7. **`tower_kids`** (any signed-in resident): counts of children per live page in the caller's own tower, only when ≥ 3. Tower-level counts, rule 7.
8. **Leaked-password protection off** (advisor WARN): there are no passwords anywhere (SMS code, email code, Google, passkey).
9. **Unindexed foreign keys (27) and unused indexes (24)** (advisor INFO): out of scope; revisit after launch with real traffic (Q5).

## 1 · Tables (public schema, 49)
Legend: **anon** = logged out, **auth** = signed in. "col:" = only some columns. Every table: RLS on.

| Table | anon | auth | Rules | Who reads | Verdict |
|---|---|---|---|---|---|
| `attendance` | — | SELECT | 2 | owner host (own batch) · linked parent (own child) | PASS · 2 read rules → merge (Part 2) |
| `attendance_notice` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `audit_log` | — | SELECT | 1 | admin (fresh 2nd factor) only | PASS |
| `batch` | — | SELECT | 2 | owner host · parent of a child in that batch | PASS · 2 read rules → merge (Part 2) |
| `batch_cancel` | — | SELECT | 1 | owner host | PASS |
| `batch_extra_session` | — | SELECT | 1 | owner host | PASS |
| `batch_time_change` | — | SELECT | 1 | owner host | PASS |
| `business` | — | SELECT col:INSERT,UPDATE | 3 | owner (own pages); insert = own draft only; update = own, listed columns only; public view only via functions | PASS |
| `business_photo` | — |  col:SELECT | 1 | owner host (listed columns) | PASS |
| `catalog_item` | SELECT | SELECT | 2 | owner host · anyone: items switched on, live pages | PASS · 2 read rules → merge (Part 2) |
| `catalog_job` | — | SELECT | 1 | owner host | PASS |
| `catalog_job_line` | — | SELECT | 1 | owner host | PASS |
| `claim_token` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `consent` | — | SELECT col:INSERT | 2 | own consent log (read, add) | PASS |
| `demand_request` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `draft_contact` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `due` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `enrollment` | — | SELECT | 2 | owner host · linked parent (own child) | PASS · 2 read rules → merge (Part 2) |
| `enrollment_days` | — | SELECT | 2 | owner host · linked parent (own child) | PASS · 2 read rules → merge (Part 2) |
| `food_declaration` | — | SELECT | 1 | owner host | PASS |
| `food_order` | — | SELECT | 1 | owner host | PASS |
| `food_order_line` | — | SELECT | 1 | owner host | PASS |
| `fssai_check` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `grievance` | — |  col:SELECT | 1 | own rows (listed columns) | PASS |
| `growth_tip` |  col:SELECT |  col:SELECT | 1 | anyone: published tips (listed columns) | PASS |
| `help_request` | — |  col:SELECT | 1 | own rows (listed columns) | PASS |
| `host_message` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `host_message_to` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `idea` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `import_batch` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `host_tool` (S-IA build) | — | SELECT | 1 | own rows · admin (read only); writes only via `host_tool_set` | PASS (pgTAP `s_ia_host_tool`) |
| `kitchen_follow` | — | SELECT | 1 | own rows | PASS |
| `menu_drop` | SELECT | SELECT | 2 | owner host · anyone: published, not ended, live page | PASS · 2 read rules → merge (Part 2) |
| `menu_item` | SELECT | SELECT | 2 | owner host · anyone: items switched on, live pages | PASS · 2 read rules → merge (Part 2) |
| `page_open_count` | — | SELECT | 1 | owner host | PASS |
| `profile` | — | SELECT col:UPDATE | 2 | own row; update listed columns (name, language, text size, mode, tower) | PASS |
| `profile_feature` | — | SELECT | 1 | own rows | PASS |
| `push_subscription` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `resident_prefs` | — | DELETE,SELECT col:INSERT,UPDATE | 4 | own row (read/add/change/delete) | PASS |
| `roster_invite` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `saved_listing` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `society` | SELECT | SELECT | 1 | anyone (no personal data) | PASS |
| `student` | — | SELECT | 2 | owner host · parent (own child rows) | PASS · 2 read rules → merge (Part 2) |
| `tiffin_due` | — | SELECT | 1 | owner host | PASS |
| `tiffin_notice` | — | SELECT | 2 | owner host · subscriber (own notices) | PASS · 2 read rules → merge (Part 2) |
| `tiffin_plan` | — | SELECT | 2 | owner host · subscriber (own plan) | PASS · 2 read rules → merge (Part 2) |
| `tiffin_subscriber` | — | SELECT | 2 | owner host · subscriber (own row) | PASS · 2 read rules → merge (Part 2) |
| `tower` | SELECT | SELECT | 1 | anyone (no personal data) | PASS |
| `trial_request` | — | — | 0 | **server only** (no grant; definer functions / service role) | PASS |
| `verification_request` | — |  col:SELECT | 1 | own rows (listed columns) | PASS |

Views `consent_current` and `enrollment_days_current` run as the caller (`security_invoker`), so the table rules above apply. PASS.

## 2 · The 22 "no rule" tables: server only
- **public (14):** `attendance_notice`, `claim_token`, `demand_request`, `draft_contact`, `due`, `fssai_check`, `host_message`, `host_message_to`, `idea`, `import_batch`, `push_subscription`, `roster_invite`, `saved_listing`, `trial_request`. No grant to anon or auth: reached only through the checked functions below or the server's service key. PASS.
- **private (8):** `app_setting`, `auth_event_count`, `photo_file_purge`, `push_log`, `rate_hit`, `sms_challenge`, `updates_seen`, `used_phone_token`. App users have no access to the `private` schema at all. PASS.

## 3 · The 14 functions a logged-out visitor can call
All: security definer, `search_path = ''`.

| Function | Returns | Verdict |
|---|---|---|
| `business_is_live(id)` | true / false | PASS |
| `demand_terms()` | up to 8 fixed request words with counts (≥ 2 people, 90 days), no names | PASS |
| `feed_live()` | live page cards (`private.live_card`): name, type, category, tower code, host first name, audience, first live photo id, batch days/times/ages/fee/seats left | PASS |
| `idea_get(slug)` | a published idea (drafts only for admin) | PASS |
| `ideas_published()` | published ideas list | PASS |
| `page_open(code, source)` | nothing; counts a QR / WhatsApp open of a live page (owner's own opens skipped, cap 500/day) | ACCEPTED (5) |
| `public_catalog(code)` | live service / made page items (switched on, live photos only; the unreviewed photo id is stripped), serves-at, away-until | PASS |
| `public_menu(code)` | live food page: FSSAI no. only once admin-checked, items on, current published drop | PASS |
| `public_page(code)` | live page: name, type, category, tower code, bio, timings, audience, host answers, host first name, live photos, batches (times, ages, fee, seats left) | PASS · paused = name only, ACCEPTED (4) |
| `roster_invite_peek(token)` | invite state + page name + host first name (valid token only) | PASS |
| `search_live(words, categories)` | same cards as `feed_live`, live pages only | PASS |
| `seats_left(batch)` | a number, live page (or the owner) | PASS |
| `trending_week()` | page ids per category (≥ 4 live pages in it, ≥ 2 activity) | PASS |
| `trial_slots(code)` | live class page offering trials: batch name, age band, next free dates/times | PASS |

None returns a flat number, phone, child name, a draft page or another user's data.

## 4 · The 215 functions a signed-in person can call
All 215 are security definer with `search_path = ''` (0 without). The 14 above are also callable when signed in. The other 201, grouped by how they check the caller:

- **Admin (33): `is_admin()` first** = admin role + second factor (TOTP) in the last 12 h. PASS. `admin_claim_link_new`, `admin_contact_phone`, `admin_dashboard`, `admin_decide_verification`, `admin_demand`, `admin_demand_delete`, `admin_draft_delete`, `admin_draft_list`, `admin_draft_save`, `admin_fssai_decide`, `admin_fssai_list`, `admin_grievance_list`, `admin_grievance_update`, `admin_idea_save`, `admin_idea_status`, `admin_ideas`, `admin_import_drafts`, `admin_import_duplicates`, `admin_names`, `admin_note_file_opened`, `admin_note_mfa`, `admin_page_list`, `admin_page_status`, `admin_photo_decide`, `admin_photo_queue`, `admin_photo_review_mode`, `admin_request_close`, `admin_request_list`, `admin_set_photo_review`, `admin_tip_save`, `admin_tip_status`, `admin_tips`, `admin_verification_list`
- **Owner host (68): a `private.my_*` helper first** (`my_business`, `my_batch`, `my_class_business`, `my_enrollment`, `my_food_order`, `my_catalog_job`, `my_trial`), which stops with "not yours" unless the caller owns the page. PASS. `attendance_absent`, `attendance_batches`, `attendance_set`, `attendance_sheet`, `batch_archive`, `batch_cancel_remove`, `batch_cancel_set`, `batch_holiday_set`, `batch_save_v2`, `batch_seats`, `batch_set_day_times`, `batch_set_fee_by_days`, `batch_time_change_remove`, `batch_time_change_set`, `business_checklist`, `business_set_away`, `business_set_upi`, `business_set_where`, `catalog_export`, `catalog_item_save`, `catalog_job_add`, `catalog_job_delete`, `catalog_job_set_paid`, `catalog_job_set_status`, `catalog_jobs`, `catalog_mine`, `catalog_unpaid`, `drop_end_now`, `drop_mine`, `drop_publish`, `drop_save`, `enrollment_days_set`, `enrollment_set_discount`, `enrollment_set_joined`, `enrollment_set_status`, `fees_month`, `follow_count`, `food_day`, `food_export`, `food_order_add`, `food_order_delete`, `food_order_set_paid`, `food_order_set_status`, `food_status`, `food_unpaid`, `food_upi`, `host_answers_save`, `host_extra_session_create`, `host_extra_session_remove`, `host_insights`, `host_trial_close`, `host_trial_decide`, `host_trial_enrol`, `makeup_add`, `makeup_remove`, `menu_item_save`, `menu_mine`, `message_send`, `photo_reorder`, `photo_start`, `roster_add`, `student_save`, `tiffin_dues`, `tiffin_plan_save`, `tiffin_roster`, `tiffin_sub_save`, `timings_save`
- **Linked parent (6): `private.my_child`** = the caller is the confirmed parent of a child in an active batch. PASS. `attendance_parent_reason`, `due_parent_paid`, `my_attendance`, `my_fees`, `notice_cancel`, `notice_send`
- **Own rows (89): filter on the caller's id** (owner, parent, requester, subscriber, follower or own profile) or a caller check (`roster_i_own_*`, `roster_my_*`, confirmed phone for match / claim). PASS, except two by-design ACCEPTED items: `page_contact` (6) and `tower_kids` (7). `business_close`, `business_delete_draft`, `business_hide`, `business_publish`, `business_reopen`, `business_trial_set`, `catalog_item_delete`, `catalog_item_set_on`, `claim_accept`, `claim_ask_confirm`, `claim_preview`, `claim_reject`, `consent_child_answer`, `demand_add`, `due_mark`, `expected_students`, `feature_set`, `features_mine`, `fees_export`, `fees_export_all`, `follow_mine`, `follow_set`, `food_declaration_accept`, `fssai_submit`, `grievance_open`, `has_admin_role`, `help_request_open`, `host_page_location_fix`, `host_pages`, `host_trial_requests`, `host_trial_waiting`, `is_admin`, `menu_item_delete`, `menu_item_set_on`, `message_whatsapp_tap`, `my_children`, `my_classes`, `my_consent_cards`, `my_extra_classes`, `my_saved`, `my_saved_ids`, `my_trial_updates`, `my_trials`, `my_updates`, `notice_seen`, `notices_for_host`, `page_contact`, `page_opens_week`, `parent_leave`, `photo_owner_can_read`, `photo_remove`, `photo_submit`, `photo_upload_allowed`, `push_device_on`, `push_device_state`, `push_subscribe`, `push_test_result`, `push_test_target`, `push_unsubscribe`, `push_unsubscribe_id`, `roster_export`, `roster_i_own_batch`, `roster_i_own_business`, `roster_i_own_enrollment`, `roster_invite_accept_v2`, `roster_invite_create`, `roster_invite_revoke`, `roster_match_answer_v2`, `roster_match_cards`, `roster_my_child_in_batch`, `roster_my_enrollment`, `roster_my_student`, `save_add`, `save_toggle`, `student_delete`, `student_update`, `tiffin_invite_accept`, `tiffin_invite_create`, `tiffin_mine`, `tiffin_notice_add`, `tiffin_notice_cancel`, `tower_kids`, `trial_request_cancel`, `trial_request_create`, `updates_read`, `updates_unread`, `verification_upload_allowed`, `verify_flat_start`, `verify_flat_submit`
- **Checked through another function (5).** PASS: `batch_save` calls `batch_save_v2` (owner check); `roster_add_joined` calls `roster_add` (owner check) before touching rows; `enrollment_makeups_month` and `roster_invite_status` start with `roster_i_own_*`; `tiffin_due_set` updates only where `private.owns_business`.

43 more definer functions in `public` (triggers, cron and service-only helpers such as `rate_limit_hit`) can't be called by app users. 97 functions in `private` are unreachable (no schema access).

## 5 · Grants
- **Tables:** anon has SELECT only on `society`, `tower`, `catalog_item`, `menu_item`, `menu_drop` and 7 columns of `growth_tip`. Signed-in users have SELECT on the tables in §1 plus: `business` INSERT/UPDATE (listed columns; status, owner, FSSAI and flat fields excluded), `consent` INSERT (4 columns), `profile` UPDATE (5 columns), `resident_prefs` INSERT/UPDATE/DELETE. Each grant has a matching rule. PASS.
- **Default grants in `public`** (for objects the migrations create as `postgres`): app users get nothing; every grant is explicit. PASS.
- **Storage:** `space-photos` is public (reviewed photos only); `photo-review` and `verification` are private (owner / admin rules). Full storage review stays in S12.

## After Part 2 (same day)
Migration `20261227100000_rls_merge_policies` merged the 11 pairs: one SELECT policy per table and role. `rls_merge_equivalence` (74 checks) passed before and, unchanged, after; the advisor's "multiple permissive policies" count is now 0. No other row in this audit changed.

## R2b part 2 (26 Dec 2026)
Four new functions, all security definer with `search_path = ''`, for signed-in people only (anon has no grant): `class_tell` and `message_last` start with the page's owner check, `batch_time_weekly` with the batch's, `message_sent` answers only the host who owns the message's page. `my_times_from` filters on the parent's own id. Two new columns with no grant of their own: `batch.times_before`, `host_message.own_to_all`. `public_page` and `waitlist_info` give one more fact, `new_from`: the Monday a new weekly time starts, a date and nothing else. Proved in `r2b2_messages_times.test.sql` (78 checks: another host, a parent and a signed-out visitor get nothing) and by the exact list of a batch's public facts in `s5_roster` and `s6a_attendance`.
