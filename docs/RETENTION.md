# Retention: what Aangan keeps, for how long, and what deletes it

S12a, 19 Dec 2026. One row per table that can hold something about a person. "Nightly" = the 03:00 IST Vercel cron
`/api/cron/verification-expiry` (it calls each `system_*` function with the server key). "Account deletion" = the
S12a flow: Profile → Delete my account → 7 days → the same nightly job deletes the sign-in user, and the database
cascade removes everything that hangs off the profile. **"Privacy §5"** = `content/legal/launch-1/privacy.en.md` § 5.

No period below was changed in S12a (brief: the DPDP 1-year question is lawyer item §7 Q4). S12a added jobs only
where a row had none: marked **NEW**.
S-AUDIT run 2a (24 Dec 2026) corrected the rows marked (2a), so that this table, Privacy §5 and the jobs say the same.

## People and accounts

| Table | Personal data | Kept | Deleted by | Privacy §5 says |
|---|---|---|---|---|
| `auth.users` (+ passkeys; sessions with browser type, IP and times) | phone, email | until account deletion; a session until sign-out. Supabase's own sign-in log: 24 hours (free plan) (2a) | **NEW** nightly `runAccountDeletion` → `auth.admin.deleteUser` | "Your account … until your account is deleted" |
| `auth.users` of a sign-up nobody finished (R4a) | phone or email | **7 days after the last try**, only if the person never said yes to the terms or the 18+ line (any version) and nothing hangs on the account; admins never | nightly `system_delete_stale_signups` (the rule `private.stale_signup` is asked again under a lock for each one; `audit_log` keeps the count) | "A sign-up you never finished" |
| `profile` | name, phone, email, tower, flat | until account deletion | cascade from `auth.users` | same |
| `account_deletion` | profile id, dates | while waiting (7 days); a cancelled request 30 days | cascade with the account; **NEW** `system_purge_closed_records` (cancelled > 30 days) | *new line needed (S12b)* |
| `consent`, `host_agreement_acceptance` | purpose, yes/no, version, language, date, which child's record; the Host Agreement's version | until account deletion (history: take-back adds a row, never edits) | cascade | "consent records … until your account is deleted" |
| `resident_prefs`, `saved_listing`, `kitchen_follow`, `profile_feature`, `host_tool` (S-IA build), `private.updates_seen` | choices, saved pages, follows | until account deletion (a saved page also goes when that page is deleted) | cascade | (account row); "Pages you save" (added S13f) |
| `push_subscription` | device endpoint + keys | until alerts are turned off or signed out on that phone, or the service says it is gone; **every phone at once on any No to alerts** (2a); 60 days without a working alert; account deletion | trigger `consent_alerts_no`; nightly `system_purge_push`; cascade | Privacy §2, the phone's alert address |
| `private.push_log` | alert de-duplication keys (ids) | 3 days | nightly `system_purge_push` | — (ids only) |
| `verification_request` | flat number typed, document path, result | file: decided or 30 days (1 day if never finished); record until account deletion | nightly `runVerificationExpiry`; account deletion removes the files first, then the cascade | "Flat document", "Record of the flat check" |
| `demand_request` | "What are you looking for?" text (scrubbed), who asked (never shown; the tower only from 3 people, S13f) | 180 days | nightly `system_purge_demand`; cascade | "What you told us you need" (added S13f) |
| `help_request` | your request, reply | open: until account deletion; **closed: 1 year after closing** | cascade; **NEW** `system_purge_closed_records` | "Complaints and help requests: until your account is deleted" → **change (Q6)** |
| `grievance` | complaint text, reply | open: until account deletion; **resolved: 1 year after resolution** | cascade; **NEW** `system_purge_closed_records` | same → **change (Q6)** |
| `grievance_note` (S13g2) | Aditya's private notes on a complaint (words cleaned of phones, flats and Aangan names), date, which admin | **exactly as long as the complaint** | cascade from `grievance`, so both ways above cover it; no job of its own | "The private notes on a complaint go with it" |
| `page_report` | reason, scrubbed words, which page; reporter id (never shown) | **closed: 1 year after closing**; reporter id cleared when the reporter's account goes | **NEW** `system_purge_closed_records`; `reporter_id` on delete set null | *new line needed (S12b)* |
| `audit_log` | account ids, action, reason code, counts | as long as Aangan runs | never (by design) | "admin log … kept for as long as Aangan runs" |
| `private.sms_challenge` | phone, encrypted code | until it expires | cron `aangan-sms-challenge-expiry`, **now every 5 min** (was every minute; sign-in already refuses an expired code, so 5 min only tidies) | — |
| `private.used_phone_token` | hash of a used Firebase token | 2 hours | on the next sign-in | — |
| `private.rate_hit` | hashed key, counts | 1 day | cron `aangan-auth-sweep` (hourly) | — |
| `cron.job_run_details` | job history (no personal data, but grew past 25k rows) | **7 days** | **NEW** cron `aangan-cron-history` (daily 03:11 IST) → `private.purge_cron_history()` | — |

## Hosts, pages and classes

| Table | Personal data | Kept | Deleted by | Privacy §5 says |
|---|---|---|---|---|
| `business` (+ `business_photo`, `menu_item`, `catalog_item`, `menu_drop`, `batch`, `food_declaration`, `fssai_check`, `tiffin_plan`) | the host's page, photos, FSSAI no. | while the page exists; a closed page 90 days after closing (once no child's details are kept). A closed page with a pause by Aangan stays, closed, until an admin lifts the pause or the account is deleted; its people's rows still go on time (2a) | nightly `system_delete_closed_pages`; photo files via `runPhotoWork`; **account deletion closes every page at once**, then the cascade | "A host's page …", "FSSAI checks … until the page is deleted" |
| `student` | child first name, age band, parent name + phone (as the host typed) | while the child is in the host's classes; 90 days after leaving all of them, names + phone erased. The stub keeps age group, class, joining and leaving dates | nightly `system_purge_left_students`; **NEW** at once when the parent takes back `child_data` (Q3) | "A child on a host's list …" (+ take-back line, S12b) |
| `enrollment`, `enrollment_days`, `attendance`, `roster_invite` | which child, which days, present/absent; a typed discount reason | attendance and its notices: 90 days after the child left **that class** (consent `child-5`) (2a); days and invites with `student`; the enrolment's dates and amounts stay on the stub, **the typed discount reason is erased with the names** (2a) | nightly `system_purge_left_students`; **NEW** at once on take-back | same |
| `attendance_extra`, `extra_slot_student` (S13c) | which child in a second class or a chosen-students class, present/absent | as `attendance` | nightly `system_purge_left_students`; at once on take-back | same |
| `waitlist_entry` (S13c) | child first name, age band (or "for me"), who asked, dates | name wiped at once when it closes (joined, left, removed, taken back, class closed); still waiting after 180 days closes by itself; **row deleted 90 days after closing** | host / parent actions, trigger `waitlist_batch_closed`; nightly `system_purge_scheduling`; cascade with the account | yes |
| `fee_pause` (S13c) | two dates in a month | until the child's 90-day clean-up or a take-back; the `due` row keeps its amount | host Remove; nightly `system_purge_left_students`; at once on take-back; with the page | "Fee pauses" |
| `page_rating` (S13e) | who rated which page, 1–5 stars (overall + 3 optional), the class it came from, dates | until the person removes it, their account or the page goes. Leaving a class doesn't delete it; taking back a child's details does, unless another child of theirs is still linked there | person: Remove (works with the switch Off too); at once on take-back; cascade with the account / page | "Your ratings and recommendations" |
| `page_recommendation` (S13e) | who recommends which page, date | until the person removes it, their account or the page goes | person: tap again or Remove; cascade | same |
| `page_stars_hidden` (S13e) | none (page, reason code, date) | while the stars are hidden | admin Show stars; cascade with the page | — |
| `class_day` (S13e) | **none on purpose** (page, batch, date, second-class id): keeps "classes held" right after children's marks are deleted | with the page or batch | host undoing every mark of that class; cascade | "Dates classes were held" |
| `progress_consent` (S13b) | who said yes to levels and badges for which child and class, wording version, language, date | while the child is in **that class**, then 90 days; at once on Stop, on take-back of the child's details, when the parent is unlinked or changed, and on account deletion | parent: Stop (works with the switch Off too); trigger `student_progress_link`; nightly `system_purge_left_students`; cascade | "A child's level and badges …" |
| `student_level`, `student_badge` (S13b) | level reached or badge given, with its date. No marks, remarks or photos | exactly as long as the `progress_consent` row they hang from (cascade): no yes, no level | same; host: move down, take back | same |
| `batch_level` (S13b) | none (the host's own level names and what they mean) | until she changes it or the class is deleted | host; cascade with the class | "A host's own list of level names" |
| `host_extra` (R4b) | which extra tool a host has on, since when, when it was opened and last used, how often "Not now" was said and until when it stays quiet | until account deletion | cascade | (account row) |
| `tool_offer` (S13b) | which suggestion the host closed, how often | until account deletion; rows for a class or page that is gone | nightly `system_purge_left_students`; cascade | (account row) |
| `family_tag` (S13b run 2) | a host's tag on a family, 1 of 4 fixed ones, and its date. Hangs on one student, trial or waitlist row; never a name, number or free text | exactly as long as that row's details: gone at once when a trial or waitlist entry closes (moved to the student if they join), on take-back, when the host deletes the student, on account deletion (parent or host), and 90 days after the last class. "Asked not to be messaged" is first put on the family's other open rows at that host | triggers `student_family_tag_purged`, `student_family_tag_deleted`, `trial_family_tag_closed`, `waitlist_family_tag_closed`; cascade; nightly `system_purge_left_students` as a second net | "A host's tag on your family" |
| `event_rsvp` (S13d1) | who answered which event, Going or Interested, how many adults and children, dates. Never a child's name or age (a competition entry hangs off this row, next line) | until 90 days after the event ends; at once when the person cancels, on account deletion (at the request, not after the 7 days) and when the host's account or page goes | person: Cancel (works with the switch Off too); nightly `system_purge_events`; `account_delete_request`; cascade | "Your answer to an event" |
| `event_entry` (S13d2) | a child's first name in one competition, the parent's yes (`child-4`, language, date), and the result: took part, 1st, 2nd or 3rd, with its date. Never a surname, age, school, marks or remarks | exactly as long as the `event_rsvp` row it hangs from: until 90 days after the event ends; at once when the parent takes it back, cancels Going or changes to Interested, when the host cancels the event, and on account deletion (parent's or host's, at the request) | parent: Take back, on the event or in What you agreed to (works with every switch Off); `event_rsvp_set`; `host_event_cancel`; cascade from `event_rsvp` (nightly `system_purge_events`, `event_rsvp_cancel`, `account_delete_request`) | "Your child's competition entry and result" |
| `event` (S13d1) | none about people going (a host's own event: name, text, dates, place, price) | until the page goes; at once when the host asks to delete her account | `account_delete_request`; cascade with the page | "A host's events" |
| `guide_version` (S13g2) | every saved version of the FSSAI guide: 16 lines, "Checked on", which admin | as long as Aangan runs, because sellers tick "I have read the FSSAI guide"; the admin id clears if that account goes | never (by design) | — (no personal data of a user) |
| `idea` (S9; new ones since S13g2) | general ideas and kits; no person, no words from a neighbour, no count of who asked | until Aditya deletes the draft | Admin → Ideas | — (no personal data) |
| *(not stored)* the RWA's monthly page (S13g2 run 2) | totals only, worked out when Aditya opens it; a printed copy or PDF is his own. `audit_log` gets who opened it and which month, no number | — | — | Privacy §4 "The RWA" |
| *(not stored)* the clubhouse message (S13d2) | what she types never leaves the host's phone except in her own WhatsApp; it isn't in the address either | — | — | — |
| *(not stored)* the certificate picture (S13d2) | drawn on the parent's phone when the screen opens. A saved copy is the parent's own | — | — | "A certificate you saved stays on your phone" |
| *(not stored)* event message, the host's flat in it | the words never leave the host's phone except in her own WhatsApp | — | — | — |
| *(not stored)* families list, offer text | the list is worked out when the screen opens; an offer's words and who it was shared with never leave the host's phone | — | — | — |
| *(not stored)* attendance badges, 10 / 25 / 50 / 100 | counted from `private.attendance_all` when the parent opens the screen | — | — | "…doesn't save the count" |
| `host_offer` (S13c) | which suggestion the host closed, how often | until account deletion; rows for a class or leave note that is gone | nightly `system_purge_scheduling`; cascade | (account row) |
| `attendance_notice` | parent's leave note | 30 days after its last day | nightly `system_purge_notices`; at once on take-back | "Parent notices" |
| `due` | fee amount, discount, paid date, method; a typed discount reason | while the page exists (host's money records; a removed child's rows stay as "Removed student"); **the typed reason is erased with the names** (2a) | with the page / account; reason: `private.child_remove`, nightly `system_purge_left_students` | "Fee records" |
| `host_message`, `host_message_to` | class messages, who they were for, whether opened, whether WhatsApp was tapped | 90 days | nightly `system_purge_messages` | "Class messages from a host" (added S13f) |
| *(on the phone only)* a trial request while it is being booked (R3a) | class, day, the child's first name and age group, that the box was ticked and in which language, a scrambled id of the account that books; never sent to us before the parent has agreed | until it is sent, cancelled or signed out, or somebody else signs in; one day at most | the app itself (`src/lib/trials/kept.ts`) |
| *(on the phone only)* what a new host typed and the photos picked before signing in (R4a) | page name, tower, price, times, answers; up to six small photos of the place | what was typed before sign-in: until the account has it; the photos and what was typed on the last screens (about you, when, FSSAI number): until they are sent, 7 days at most, and gone at sign-out | the app itself (`src/lib/visit.ts`, `src/lib/onboarding/photos.ts`) | "On your phone" |
| *(on the phone only)* for whom WhatsApp was opened (R2b) | ids of a fee or of a child's place in a class; never a name, number or amount; never sent to us | one day, and gone on sign-out | the app itself, at the next opening and on sign-out | "On your phone" |
| `batch_cancel`, `batch_time_change`, `batch_extra_session` | dates only | 30 days after the date; a `batch_cancel` date stays up to 400 days while a paused month counts on it (S13c) | nightly `system_purge_messages` / host actions | — |
| `batch_extra_slot` (S13c) | date and times only | 30 days after the date, but never while a mark points to it (then until its last mark goes) | nightly `system_purge_messages` / host Remove | — |
| `trial_request` | child first name, age band, a scrambled copy of the name (`child_key`) | name wiped when settled, at the latest 8 days after the class; scrambled copy 1 year after it settled; row 400 days | nightly `system_purge_trials`; take-back wipes the name at once | "Trial requests" (added S13f) |
| *(not stored)* This week (S13f) | worked out from the rows above when My activities opens | — | — | — |
| `food_order`, `food_order_line` | customer name + tower/flat as the seller typed | 180 days after pickup | nightly `system_purge_food_orders` | yes |
| `catalog_job`, `catalog_job_line` | customer as typed | 180 days after the job date | nightly `system_purge_catalog_jobs` | yes |
| `tiffin_subscriber`, `tiffin_notice`, `tiffin_due` | subscriber, flat (seller-only) | notices 180 days after they end; dues 13 months after their month; **the customer's row 13 months after the month of the last tiffin** (end date, plan switched off, or page closed) (2a); a confirmed customer who deletes their account: name, tower and flat blanked at once with it, shown as "Removed customer" (2a) | nightly `system_food_extras_nightly`; account deletion; with the page | yes |
| `import_batch`, `draft_contact`, `claim_token` | owner's phone + first name in a noticeboard draft | 60 days unclaimed; phone + name deleted at once on claim | nightly `system_expire_drafts` | "Noticeboard drafts" |
| `page_open_count` | counts per page per day | **180 days** (2a) | nightly `system_purge_closed_records`; with the page | "Usage" |
| `private.photo_file_purge` | file paths queued for deletion | until the file is gone | `runPhotoWork` | — |

## No personal data

`society`, `tower`, `idea`, `growth_tip`, `private.app_setting`, `private.auth_event_count` (counts only, 180 days, hourly job `aangan-auth-sweep`), `private.csp_report_count` (90 days).

## Download, take back, delete (S12a)

- **Download my data** (Profile → Privacy & data): one Excel file, built on the server, 3 a day (audit `data.exported`,
  counts only). Never another adult's phone, email or flat.
- **Take back** (What you agreed to): optional purposes (alerts; every phone's alert address goes too) and each child's `child_data`. A child's take-back
  deletes the name, attendance, notices, days and invites at once and ends the enrolment; fee rows stay as "Removed
  student" (host's money records, Q3). Required terms can't be taken back alone: "To stop, delete your account".
- **Delete my account**: 7-day wait (Q2), pages close at once, children unlinked; the nightly job deletes flat-proof
  files, then the sign-in user (passkeys with it), then the cascade. Firebase keeps no copy (the phone bridge deletes the
  Firebase user right after sign-in). PostHog holds no account id (`identified_only`, the app never identifies).
  Encrypted backups roll off in 30 days.
- **FKs**: `import_batch.uploaded_by` and `draft_contact.created_by` have no `on delete`; only admins write them, and an
  admin account can't ask for deletion (it says "ask another admin to remove your admin role first"). If an admin ever
  needs deleting, change those FKs to `set null` first (listed for Aditya).
