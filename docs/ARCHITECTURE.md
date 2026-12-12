# Aangan Haat — Architecture (V1)

Supersedes PRD §11. Provisional until S2 passes; changes are recorded in §9.

## 1. Stack
| Layer | Choice | Cost | Notes |
|---|---|---|---|
| App | Next.js (App Router, latest stable), TypeScript, React Server Components | ₹0 | One codebase: public pages, resident, host, admin |
| UI | Tailwind CSS v4, shadcn/ui, `motion` (LazyMotion), Vaul, Sonner, lucide-react | ₹0 | See DESIGN.md |
| i18n | `next-intl` (`en`, `hi`) | ₹0 | Locale in cookie, not URL, for clean share links |
| PWA | Serwist (`@serwist/next`): manifest, offline page, install prompt | ₹0 | iOS push only after Add to Home Screen |
| Hosting | **Vercel Hobby (free)** on `aangan-haat.vercel.app` — founder's decision, 24 Nov 2026 | ₹0 | Hobby terms say non-commercial; accepted risk. **Use no Vercel-only features** (no KV, Blob, Edge Config, Vercel image optimisation limits relied on) so a move to Cloudflare Workers via OpenNext takes ~1 day if needed |
| Database + files | Supabase (region **ap-south-1 Mumbai**): Postgres, Storage, RLS | ₹0 (500 MB DB, 1 GB files) | Free projects pause after 7 idle days — irrelevant once residents use it daily; Pro $25 if outgrown |
| Auth — one system | **Supabase Auth** for every method (RLS uses `auth.uid()`), `@supabase/ssr` with server-set httpOnly cookies | see rows below | One identity system. Firebase is used only to *deliver and check* the SMS code (28 Nov); it holds no sessions |
| · Mobile | SMS one-time code via **Firebase phone auth** (Identity Platform, Google Cloud project ID `aangan-haat-f4031` under aanganhaat.app@gmail.com, Blaze + ₹500 budget alert, SMS region policy India only, reCAPTCHA SMS defense in ENFORCE mode), behind `PhoneVerifyAdapter` (`src/lib/adapters/phone-verify`, env `PHONE_VERIFY_PROVIDER` = `firebase` default · `verifynow` rollback until S12). Browser: `signInWithPhoneNumber` + invisible `RecaptchaVerifier` (lazy-loaded when the number box is touched). Server: checks the Firebase ID token with Google's public keys only (jose; RS256, `aud` = project id, `iss` = securetoken, `exp`, `iat`, `auth_time` ≤ 10 min, `sign_in_provider` = phone), checks it matches the typed number, then completes Supabase's own phone sign-in through the Send SMS Hook (which stores Supabase's code and sends nothing). No service account | Firebase SMS to India, pay-as-you-go on Blaze (₹500 alert) | Firebase fictional test numbers in the console (no SMS). WhatsApp login codes in V1.1. VerifyNow (S2) kept one release as rollback. Twilio rejected (international card); DLT-route providers rejected (own DLT registration) |
| · Email | 6-digit email one-time code (`{{ .Token }}` template, not a magic link — links open the wrong browser from a PWA) via **custom SMTP = Gmail** (`smtp.gmail.com:587`, aanganhaat.app@gmail.com + app password, From name "Aangan Haat") | ₹0 (Gmail ~500 sends/day) | No domain needed. Default Supabase SMTP only mails team members, so custom SMTP is mandatory |
| · Google | "Continue with Google" (Supabase Google OAuth). OAuth consent screen published to *In production* (basic scopes need no Google review) | ₹0 | Without a custom domain the Google screen names the `*.supabase.co` project URL; acceptable for the pilot |
| · Passkeys | Fingerprint / Face ID via Supabase Passkeys (beta). RP ID = `aangan-haat.vercel.app`, the only origin `https://aangan-haat.vercel.app` (one hosted project serves previews too; preview addresses are not subdomains of it and `vercel.app` can't be an RP ID). Server env `PASSKEYS` = `off` (default; always off on previews) \| `allowlist` (`PASSKEYS_ALLOWLIST` = Supabase user IDs may be offered / register; the sign-in button shows for all) \| `on`. Ceremony split: server actions call `auth.passkey.start*/verify*`, the browser only runs `navigator.credentials` (no Supabase, no library). Session `amr` = `passkey`. Max 10 per account | ₹0 | Offered after first sign-in. **Passkeys are tied to the domain: buying a domain means everyone re-creates them** (they fall back to a code). Codes always remain |
| · Sessions | Stay signed in; app forces re-sign-in only after 12 months since last sign-in | — | Server-set cookies avoid Safari's 7-day script-storage wipe |
| Messaging V1.0 | WhatsApp click-to-chat (`https://wa.me/<num>?text=`) from the user's own WhatsApp | ₹0 | No Business API in V1.0 |
| Push | Web Push (VAPID) via `web-push` | ₹0 | |
| Errors / analytics | Sentry, PostHog (EU or US cloud; no child data ever sent) | ₹0 | |
| Email | none | — | Phone is the identity |

Spend cap ₹5,000/month, alert at ₹2,500. Firebase: Blaze budget alert ₹500; SMS-pumping blocked by reCAPTCHA SMS defense (ENFORCE) + India-only region policy. Our sign-in route adds per-IP (60/h) and per-number (6/h) throttles and single-use tokens; blocked/failed sends are counted per day in `private.phone_event_count` (counts only, no numbers). Supabase's own SMS rate limit still counts every phone sign-in (the hook sends nothing, but Supabase counts it).

**Account linking:** one person, one account. Supabase links Google and email sign-ins with the same verified email automatically. A phone sign-in is a separate identity: Profile → "Add mobile number" / "Add email" verifies and links it. Hosts must have a verified mobile (WhatsApp contact). A parent's account links to a host's roster entry for a child only when the parent's mobile is verified **and** matches, or the host confirms the link.

## 2. Repo layout
```
src/
  app/
    (public)/            # listing pages, share pages — SSR, noindex
    (resident)/          # home, search, listing actions, my activities
    (host)/              # today, attendance, fees, message, my page, more/*
    (admin)/admin/       # desktop-first console, TOTP 2FA
    onboarding/          # welcome, role, journeys
    api/                 # route handlers (webhooks, push)
  components/ui/         # shadcn-based primitives
  components/aangan/     # ListingCard, ChoiceCard, StatTile…
  lib/adapters/          # auth, storage, messaging, push, analytics (interface + impl + fake)
  lib/db/                # typed Supabase client, generated types
  lib/rules/             # pure functions: seats left, dues, badge eligibility, visibility
messages/en.json, hi.json
supabase/migrations/, supabase/tests/ (pgTAP RLS tests)
tests/e2e/ (Playwright, mobile viewports: iPhone 13, Pixel 5)
docs/
```

## 3. Data model (V1.0 tables)
```
society(id, name)                                   -- one row: Tulip Violet
tower(id, society_id, block[A|B], number, code, sort)  -- seed: A1–A6, B1–B24 (30 towers); editable in admin
-- flat_no stored as entered in society format, e.g. "B2-102"
profile(id=firebase uid text, phone, full_name, tower_id, flat_no,
        flat_status[unverified|pending|verified], is_adult_declared, roles text[],
        last_mode[resident|host], locale, text_size[normal|large], last_sign_in_at, created_at)
-- profile.id = auth.users.id (uuid)
food_declaration(id, business_id, text_version, accepted_at, accepted_by)  -- Host Agreement §7A
idea(id, kind[business|playdate_kit], category, title, body_md, needs, steps, permissions_md,
     source_url, last_checked, locale)                                   -- admin-editable content
import_batch(id, uploaded_by, file_name, rows_ok, rows_failed, rows_skipped, created_at)  -- S3b. noticeboard sheet; no API grants (admin functions only)
draft_contact(business_id, import_batch_id, contact_phone null, contact_name null, claim_language[en|hi], seen_on,
        admin_note, expires_at, created_by, created_at)   -- S3b. admin-only (no grants, no policies). phone + first name deleted on claim;
                                                    -- unclaimed draft deleted after 60 days. NO flat / fee / child / photo column, ever
claim_token(id, business_id, token_hash, created_by, created_at, expires_at, used_at, used_by, revoked_at)
                                                    -- S3b. SHA-256 only; single use; 14 days; one live link per draft
resident_prefs(profile_id, interests text[], kid_age_bands text[])   -- no child rows
consent(id, profile_id, purpose, granted bool, decided_at, text_version, locale)  -- append-only log; latest row per purpose = current (view consent_current)
-- purposes at sign-up: adult_declaration, terms_privacy (required), alerts (optional). class_photos / batchmate_visibility: add-a-child screens (S10)
verification_request(id, profile_id, kind[flat|rwa_permission|fssai], flat_no, method[mygate|rent_agreement|maintenance_bill],
        file_kind[image|pdf], file_path null, status[uploading|pending|approved|rejected|expired|abandoned],
        reason[unclear|mismatch|wrong_document|other] null, reason_note null, created_at, submitted_at,
        decided_at, decided_by, file_deleted_at)   -- S3a. file deleted on decision (or after 30 days); one open request per person+kind
business(id, owner_id null, type[class|food|service|made|event], category, category_other, name, bio, audience text[],
        location_kind[tower|clubhouse], tower_id, status[draft|live|paused],
        upi_id, fssai_no, fssai_status, rwa_permission_on_file_date,
        created_by_admin bool, claimed_at, source[host|noticeboard|concierge], timings_note, flagged_not_mine_at)
        -- S3b: owner_id is null only for an unclaimed admin draft (check constraint)
business += page_code (6 chars, permanent, no look-alikes), host_answers jsonb {item: true|false} + host_states_at (host_states text[] = retired S4 tick list),
        published_at, status_reason [photos|wrong_details|food_rules|child_safety|complaint|host_asked|other], status_note, status_at
                                                    -- S4. live_has_basics check; publish only via business_publish()
business_photo(id, business_id, status[uploading|pending|live|rejected|removed], sort, width, height, review_mode[pre|post],
        reason[children|not_the_space|unclear|personal_info|other], reason_note, submitted_at, decided_at, decided_by,
        reviewed_at, moved_at, file_deleted_at)    -- S4. space only, never children. Files: <business>/<photo>.jpg + _s.jpg
private.app_setting(key, value)                     -- S4. photo_review = pre | post (admin switch, audit-logged)
-- host_statement(...) from the PRD is NOT built: host states are one jsonb column on business (S4, Yes/No per item).
batch(id, business_id, name, days int[], start_time, end_time, age_band, capacity,
      fee_amount, fee_cycle[monthly|per_session|one_time], active)
student(id, business_id, parent_profile_id null, parent_name, parent_phone,
        child_first_name null, age_band, consent_state[host_only|parent_confirmed])
enrollment(id, batch_id, student_id, status[trial|active|left], joined_on, left_on null,
           discount_pct null [5|10|15|20], discount_off null (₹), discount_reason null)
                                                    -- S5. fee_override not built: the fee after discount is computed when read
                                                    --     (fee_after_discount() in SQL = lib/roster/discount.ts).
batch_time_change(id, batch_id, session_date, start_time, end_time text 'HH:MM' [end > start], created_by, created_at)
                                                    -- S6d. unique (batch_id, session_date): one class at another time on one date.
                                                    --   batch.day_times jsonb {"4": ["18:30","19:30"]} = a different time on some weekdays.
                                                    --   private.batch_start_on/end_on(batch, date): the one-date change, else the weekday time, else the batch's.
enrollment_days(id, enrollment_id, days smallint[] [1=Mon … 7=Sun, non-empty, ⊆ batch.days — trigger], effective_from date)
                                                    -- S6a. unique (enrollment_id, effective_from). History, never edited for the past:
                                                    --   a change writes a row effective today (IST). Backfill = batch days from joined_on.
                                                    --   "enrollment.days" = view enrollment_days_current (latest row ≤ today IST);
                                                    --   private.days_on(enrollment, date) for any date. Not stored twice.
roster_invite(id, student_id, token_hash, created_by, expires_at [30 days], used_at, used_by, revoked_at, misses [locks at 5])
                                                    -- S5. /join/<key>: 32-char random key, only its SHA-256 stored; one live link per student; a new link stops the old.
-- S5 retention: 90 days after the last left_on with nothing trial/active left in that business → parent_phone,
--   parent_name, child_first_name nulled (stub keeps counts); nightly 03:00 IST job step 4; one audit_log row (count).
-- S5 photos: business_photo.content_hash (SHA-256 of the picked file); photo_start(business, hash) refuses a repeat.
attendance(id, batch_id, enrollment_id, student_id, session_date date, status[present|absent],
           absent_reason[sick|travel|other] null, marked_by, marked_at)
                                                    -- S6a. unique (enrollment_id, session_date); reason only when absent (check).
                                                    --   S6b may add late|leave and is_makeup. Written only by attendance_set().
-- S6a functions (all IST): expected_students(batch, date) = active/trial, joined_on ≤ date, not left before date,
--   weekday ∈ that student's days on that date · seats_left(batch) = capacity − busiest day (max over batch days of
--   trial+active whose current days include it), ≥ 0, number only (anon: live page's active batch) · attendance_batches,
--   attendance_sheet, attendance_set (30-day window, no future), attendance_absent (owner only) · enrollment_days_set
--   (asks first when a newly added day goes over capacity) · batch_save_v2 (same ask; removed batch days are dropped
--   from students effective today, emptied → all new days + host notice; students who had all old days get added days).
--   batch_save stays as a wrapper for Production until the merge (drop in S12).
-- S6a retention: the S5 nightly purge also deletes that enrolment's attendance + enrollment_days (audit 'attendance.purged', count).
-- S6b: attendance gains is_makeup bool (present on a day that isn't one of the child's days; same class only) and
--   reason_by [host|parent] (null exactly when absent_reason is null; backfilled 'host').
attendance_notice(id, business_id, batch_id, enrollment_id, student_id, kind[late|absent|leave], date_from, date_to,
                  reason[sick|travel|other] null, created_by, created_at, cancelled_at null, seen_at null)
                                                    -- S6b. late/absent: one day, today only, until the class ends (late opens
                                                    --   2 h before start); leave: from ≥ today, to ≤ from + 60; no reason on late.
                                                    --   One live notice per (enrolment, kind, date_from): a repeat replaces it.
-- S6b functions (all IST, security definer): notice_send (linked parent only, 20 a day, audit notice.sent) ·
--   notice_cancel (late/absent until the class ends; a leave keeps every day whose class has passed — today counts once today's class on the child's day has ended; replaced in 20261211120000) · my_attendance (own child: 90 days,
--   live notices, make-ups this month; never other children or totals) · attendance_parent_reason (absent rows,
--   30 days, never over a host reason) · notices_for_host(from, to ≤ 31 days) · notice_seen(ids) (owner, called from
--   the phone once the list is visible) · makeup_add (30-day window, asks first when over the day's seats) ·
--   makeup_remove · enrollment_makeups_month. attendance_sheet/_set/_batches/_absent use day_students = expected ∪
--   make-ups; attendance_set takes b='parent' only when it matches the parent's notice or reason.
-- S6b retention: notices deleted 30 days after date_to (nightly, system_purge_notices); the leaver purge deletes them too.
due(id, business_id, enrollment_id, period [1st of month], base, amount, discount_pct/off/reason [snapshot], sessions,
    status[due|paid|waived], paid_method[upi|cash|other], parent_said_at, marked_by, marked_at)
                                                    -- S7 (built). unique (enrollment_id, period). Made / refreshed by private.sync_dues
                                                    --   when Fees or the parent's class screen opens; paid / waived rows never change.
                                                    --   batch.fee_by_days jsonb {"2": 1000} = monthly fee by days a week.
menu_item(id, business_id, name, price, unit, diet[veg|egg], allergens text[],
          shelf_note, max_qty, active)
order_log(id, business_id, customer_profile_id null, customer_name, items jsonb,
          pickup_slot, status[logged|ready|collected], paid_status)
service_item(id, business_id, name, price, duration_min)
trial_request(id, batch_id, parent_profile_id, child_first_name, age_band, status, slot)
demand_entry(id, profile_id null, text, normalized, created_at)  -- counts only after 90 days
saved(profile_id, business_id)
report(id, reporter_id, target_kind, target_id, reason, is_child_safety, status)
grievance(id, ref, profile_id, category null, body, status[open|acknowledged|resolved], created_at, ack_due_at (+24 h),
          resolve_due_at (+15 d), acknowledged_at, resolved_at, reply_note, handled_by)   -- S3b. person reads own (not handled_by)
help_request(id, profile_id, business_id null, kind[make_page|fix_details|other|claim_confirm], note,
          status[open|done|approved|refused], created_at, closed_at, closed_by)          -- S3b. person reads own
audit_log(id, at, actor_id null, actor_kind[admin|system|user], action "area.verb", target "table:id", reason code)
                                                  -- S3a. append-only: no INSERT/UPDATE/DELETE grants, trigger blocks UPDATE/DELETE/TRUNCATE; never phone/flat/name
push_subscription(profile_id, endpoint, keys)
```
**Rule:** a public "listing" is a view over business + batch/menu/service, never authored separately.

### 3a. S8 tables (11 Dec 2026)
```
push_subscription(id, profile_id, endpoint unique https, p256dh, auth, origin, created_at, last_ok_at)
                                       -- S8a. one row per phone; origin = the address the phone signed up on (origin guard)
private.push_log(key, created_at)      -- S8a. alerts already sent ('present:<enrolment>:<date>', …); kept 3 days
private.updates_seen(profile_id, seen_at)   -- S8a. unread = newer than this
student.parent_not_them_at null        -- S8a. "This isn't us" answer on the phone-match card; cleared when the number changes
batch_cancel(id, batch_id, session_date, holiday, created_by, created_at, unique(batch_id, session_date))
                                       -- S8b. a sibling of batch_time_change (not a flag on it): a cancelled date has no times
host_message(id, business_id, batch_id null, kind[cancel|time|holiday|custom|fee], body ≤500, created_by, created_at)
host_message_to(message_id, enrollment_id, parent_profile_id null, read_at null, whatsapp_tapped_at null)
                                       -- S8b. 'fee' is reserved (no Fee chip in V1). Deleted after 90 days.
```

### 3b. S9 tables (12 Dec 2026)
```
demand_request(id, profile_id, text ≤80 (scrubbed: [phone] [email] [flat] [name]), term, day, created_at)
                                       -- S9. "What are you looking for?"; one row per person per text per day; ≤ 5 a day;
                                       -- deleted after 180 days by the nightly job; aggregates computed live
saved_listing(profile_id, business_id, created_at, primary key (profile_id, business_id))
                                       -- S9. the Save heart
idea(id, slug unique, kind[idea|kit], type, category, title, summary, body jsonb, rules text[], status[draft|published],
     sort, created_at, updated_at, published_at)
                                       -- S9 Part B. ideas library and kits; `rules` names Terms lines, never holds legal text
```

## 4. RLS principles (enforced in SQL, tested in pgTAP)
1. Default deny on every table.
2. `profile`: owner reads/writes own row; others read only `full_name` + `tower code` via a security-definer view.
3. Public listing view exposes business name, type, category, tower code, batches/menu, photos, fact chips, aggregate counts. **Never** flat_no, phones, student rows.
4. `student`, `enrollment`, `attendance`, `due`: business owner + the linked parent only.
5. Child first name visible to another parent only via mutual opt-in consent (V1.1).
6. "Children from your tower" = `count(*)` grouped by tower, exposed only as an aggregate function.
7. Admin = `public.is_admin()`: `profile.roles` has `admin` **and** JWT `aal` = aal2 **and** a `totp` entry in `amr` younger than 12 h. Used by every admin RLS policy and checked first in every admin function (security definer, `search_path=''`); each admin mutation writes `audit_log` inside the same function. The app checks the same rule (`src/lib/admin/rules.ts`) only to choose the screen.
8. Storage: `verification` bucket private, 5 MB, jpeg/pdf. Owner: INSERT only, only into the path reserved by `verify_flat_start` (`<uid>/<request id>.jpg|pdf`, status uploading); no SELECT/UPDATE/DELETE, so no reading, listing or overwriting. Admin (is_admin): SELECT (signed links ≤ 2 min) + DELETE. A decision is refused in SQL while the file still exists. S4 photos: `photo-review` private (3 MB, jpeg): the host may INSERT only into the two paths `photo_start` reserved, and read files of her own page; the admin reads (signed links ≤ 2 min). `space-photos` public-read (3 MB, jpeg): **no write or delete policy for any API role** — only the server's secret key copies a photo in after the database marked it live (`system_photo_work` / `system_photo_moved`) and deletes rejected / removed files (`system_photo_files_gone` refuses while a file remains). The nightly job finishes anything left half-done.
9. Flat numbers: `profile.flat_no` is set only by an approved check; readable by the owner (RLS) and admins (`admin_verification_list`). No public view or host-facing query includes it.
10. Concierge drafts (S3b): an admin draft has `owner_id = null`, so every owner policy hides it from everyone; the admin reads it only through `admin_draft_list()`. `draft_contact`, `claim_token`, `import_batch` have no grants for any API role. A claim (`claim_accept`) succeeds only when the caller's **confirmed** mobile (`auth.users.phone` with `phone_confirmed_at`) equals `draft_contact.contact_phone`; anyone else can only `claim_ask_confirm` (requests inbox; admin approves with `admin_request_close`). Link states: invalid · revoked · used · expired · claimed · ok. Opening any contact phone is `admin_contact_phone(kind, id, reason)` → `audit_log` `contact.phone_opened` + reason (`claim_link`, `reply_request`, `reply_grievance`, `confirm_claim`, `other`). Lists show only the last 4 digits.
12. Host page (S4): `public_page(code)` (anon + authenticated) returns only name, type, category, tower code, bio, When, audience, ticked host states, the host's **first name** and live photo ids — never flat, phone, surname or reason codes. `page_contact(code)` (authenticated only, live pages, 40 a day per account, counted `page_whatsapp`) returns the host's confirmed mobile for "WhatsApp <name>"; the page never contains it. `business_checklist` / `business_publish` decide publishing in SQL. S5: `public_page` gains `batches` (name, days, time, age band, fee, seats_left = capacity − (trial + active), floored at 0 → "Full") — no names, phones or child counts. Admin: `admin_photo_queue`, `admin_photo_decide`, `admin_set_photo_review`, `admin_page_list`, `admin_page_status` (all is_admin + audit_log).
14. Attendance (S6a): `attendance`, `enrollment_days` — owner host reads; a linked parent reads only own child's rows (policy now, UI in S6b); everyone else nothing. No direct writes for any API role: owner writes go through `attendance_set` / `enrollment_days_set` / `batch_save_v2`. Public gets `seats_left` (a number) and `public_page` seats only — never names, days or marks. PostHog: `attendance_marked` with no ids, no URL path; scrubber drops status/reason/date/batch/enrolment keys and masks UUIDs and dates in strings.
15. Parent notices and make-ups (S6b): `attendance_notice` has RLS on, every privilege revoked from anon, authenticated and service_role, and no policies — reads and writes only through the S6b functions. A parent acts only on an enrolment whose student is linked to them (`parent_profile_id`, `parent_confirmed`, trial/active, not purged); a host only on their own businesses. Nothing about notices, reasons or make-ups reaches public pages, OG images, exports or seats. WhatsApp text never includes the reason; the host's number comes from `page_contact` on the tap. PostHog: `notice_sent` with `kind` only, `makeup_added` with nothing; `audit_log` keeps counts, never reasons.
16. Several pages per login (S6c): no new table. A person may make up to 3 `business` rows (trigger `business_page_limit`, runs as the caller, counts through RLS; seeds and concierge claims are not limited). `host_pages()` lists only `auth.uid()`'s pages; `business_delete_draft()` deletes only her never-published draft with no students and no photos (audit_log). The chosen page is a cookie (`aangan_page`), always checked against her own pages — never trusted on its own. Joining date: `roster_add_joined()` / `enrollment_set_joined()` (owner only; −60 days … today; later than a saved mark refused).
17. Class time changes (S6d): `batch_time_change` has RLS on, all privileges revoked, select granted to authenticated with one policy — the owner host reads her own batches' changes; anon and other users see nothing (pgTAP). Writes only through `batch_time_change_set` / `batch_time_change_remove` / `batch_set_day_times` (owner only, class days only, today … +60). Parents see their own class's changes through `my_attendance`; the public page shows weekday times (no dates). The Tell parents text carries no names or numbers.
18. Fees (S7): `due` has RLS on, every privilege revoked from anon, authenticated and service_role, no policies — only `fees_month` / `due_mark` / `fees_export` (owner host of the business) and `my_fees` / `due_parent_paid` (the linked parent of that enrolment) touch it. The host's UPI ID reaches only parents of her own students (`my_fees`), never public pages. Discounts show only to the host and that student's parent. The platform never holds money: a `upi://pay` link to the host's own UPI ID; "I've paid" is a note, the host confirms. Export writes `audit_log` with a count only.
19. Messages, alerts and cancelled dates (S8): `push_subscription`, `host_message`, `host_message_to` have RLS on, every privilege revoked from anon, authenticated and service_role, no policies; `private.push_log` / `private.updates_seen` the same. `batch_cancel` has RLS on, select granted to authenticated with one policy (owner host of the batch). Only functions touch them: `push_subscribe` / `push_unsubscribe` (own phones), `message_send` / `message_whatsapp_tap` / `batch_cancel_set` / `batch_cancel_remove` / `batch_holiday_set` (owner host of the page, 20 messages a day), `my_updates` / `updates_unread` / `updates_read` / `roster_match_cards` / `roster_match_answer` (the parent, for their own linked children only), `system_push_*` / `system_purge_*` (service role). A parent never sees another child's message, even in the same class; another host and logged-out users see nothing (pgTAP). A WhatsApp parent's number reaches the browser only as the redirect of the one link the host taps (`/api/message-wa`, server-side), never in a page. "Yes, that's us" links only when the caller's confirmed mobile = `student.parent_phone` (match-only). Nothing from messages, cancellations or alerts on public pages, OG images or exports; audit_log counts only, never text.
13. Roster (S5): `batch`, `student`, `enrollment`, `roster_invite` — owner of the business reads/writes; a linked parent (`student.parent_profile_id`) reads only own rows and can only leave (`parent_leave`). `roster_invite` has no grants for any API role: `roster_invite_peek` (anon: class name + host first name only; states ok · mine · used · expired · revoked · invalid) and `roster_invite_accept` (authenticated, server-only) — links only when the caller's **confirmed** mobile equals `student.parent_phone` (§1 match-only), else nothing. Limits: 60 per paste, 200 new a day, 300 kept per business, 30 exports a day; export writes `audit_log` `roster.exported` with `n`.
20. Discovery (S9): `demand_request`, `saved_listing`, `idea` have RLS on, every privilege revoked from anon, authenticated and service_role, no policies — only functions. `feed_live` / `search_live` (anon + authenticated) return live pages only, with only the facts `public_page` already shows (no flat, phone, surname, child or student). `tower_kids` returns counts ≥ 3 for the caller's own tower only, signed in only; a guest gets nothing. `demand_add` (signed in, 5 a day) stores the scrubbed text; `demand_terms` returns only known terms asked by ≥ 2 different people in 90 days, never raw text; `admin_demand` (is_admin) returns term counts and texts with the date only. `save_toggle` / `save_add` / `my_saved` / `my_saved_ids`: a person reads and writes only their own saves. `ideas_published` / `idea_get`: published items for everyone, drafts only for admins; `admin_ideas` / `admin_idea_status` / `admin_idea_save` are is_admin and write `audit_log` (`idea:<id>`). `trending_week` returns page ids only, never counts.
11. Inboxes (S3b): `help_request` and `grievance` rows are written only by `help_request_open` / `grievance_open` / `claim_ask_confirm` (rate-limited: 5 open requests, 5 complaints a day); the person reads their own rows; admin reads and decides through admin functions that write `audit_log`. Host actions on a claim are logged as `actor_kind = 'user'`.

## 5. Adapters
`AuthAdapter` (Supabase Auth: SMS, email code, Google, passkey) · `PhoneVerifyAdapter` (Firebase token check · VerifyNow rollback · fake for dev/CI) · `StorageAdapter` (Supabase) · `MessagingAdapter` (`waLink()` now; Business API later) · `PushAdapter` · `AnalyticsAdapter` (PostHog; strips any child field). Each has a **fake** used in tests and local dev.

## 6. Key rules as pure functions (`lib/rules`, unit-tested)
`seatsLeft(batch)`, `duesFor(enrollment, month)`, `upiLink({vpa, name, amount, note})` → `upi://pay?pa=…&pn=…&am=…&cu=INR&tn=…`, `waLink(phone, text)`, `canPublish(business)` → now SQL `business_checklist()` (S4: ≥ 2 live photos, bio ≥ 20 chars, When line, host states answered, flat confirmed, mobile confirmed; food stays draft until S11; the batch/menu/service item is a nudge from S5, never a blocker), `badgeText()` (whitelist only), `humanDate()`.

## 7. Security
Admin: normal sign-in + TOTP second factor (aal2, re-asked after 12 h; recovery = delete the factor in the Supabase dashboard, see STATE.md). Rate-limit code sends and uploads. CSP headers. Images resized client-side to ≤1600 px and EXIF-stripped before upload. `noindex` on every page (resident-only visibility).

## 8. Environments
`dev` (local Supabase via CLI, or the second free project; Supabase test phone numbers; Mailpit for email codes) · `preview` (Vercel previews per branch) · `prod`. Seed script loads towers and, in dev only, fake hosts labelled "SAMPLE".

## 8a. Accounts
One rule: **aanganhaat.app@gmail.com is the Aangan Haat account for everything new.** Never use any other personal or work email for Aangan. (Aditya, 25 Nov 2026.)

| Service | Account | Notes |
|---|---|---|
| Google Cloud project + OAuth client ("Continue with Google") | aanganhaat.app@gmail.com | Project "Aangan Haat", ID `aangan-haat` (25 Nov), holds the OAuth client whose Client ID is in Supabase → Google provider; also the consent-screen support email. **Two Google Cloud projects is expected:** this one (Google sign-in) and `aangan-haat-f4031` (Firebase SMS, 28 Nov; Firebase added the suffix because `aangan-haat` was taken). Delete neither (to be confirmed: Client ID match, 1 Dec) |
| Gmail SMTP sender (email sign-in codes) | aanganhaat.app@gmail.com | App password (needs 2-Step Verification); From name "Aangan Haat" |
| Firebase project `aangan-haat` (SMS codes, Identity Platform, Blaze) | aanganhaat.app@gmail.com | ₹500 budget alert; web app "aangan-haat-web" (28 Nov 2026) |
| Message Central / VerifyNow (SMS codes — rollback only until S12) | aanganhaat.app@gmail.com | Prepaid INR credit |
| PostHog, Sentry (when added) | aanganhaat.app@gmail.com | The PostHog key from S1 is to be re-created under this account |
| Support / contact email shown in the app and legal pages | aanganhaat.app@gmail.com | `SUPPORT_EMAIL` in `src/lib/society.ts` |
| Google Play Console, Apple developer (future) | aanganhaat.app@gmail.com | |
| Supabase organisation + project `aangan-haat` (Mumbai) | s.aditya.pro@gmail.com | **Exception — stays as is**, not migrated now |
| GitHub (`SpartaAdi/aangan-haat`), Vercel | existing accounts | **Exception — stay as they are** |

Secrets never go into chat or the repo: GitHub repo secrets (migrations Action), Vercel environment variables (app), Supabase dashboard (Google client secret, SMTP password, hook secret).

## 9. Decision log
| Date | Decision |
|---|---|
| 11 Dec 2026 | S7c · Legal text lives in `content/legal/<version>/*.en.md`, not in `messages/*.json`: it is long, English-only (the HI page shows a Hindi summary and says the English applies), and must never reach the browser. A small server-only Markdown reader (`src/lib/legal/markdown.ts`: headings, lists, tables, links, bold) renders it on the server; the files are traced into the functions (`outputFileTracingIncludes`). Contact details come from `src/lib/legal/config.ts` as `{{TOKENS}}` (an unknown token fails the render and a unit test); the WhatsApp number is the same `NEXT_PUBLIC_HELP_WHATSAPP` as "Need help? WhatsApp Aditya". One version constant (`LEGAL_VERSION`, now `pilot-1`) feeds the pages and `CONSENT_VERSION`; `ACCEPTED_CONSENT_VERSIONS` keeps `draft-1` accounts from being asked again (no re-accept screen until S12). Short summaries (EN + HI) are in messages under `legalDoc.*`. Legal pages ship no client JS beyond the shared layout. |
| 11 Dec 2026 | S7c · Backups: `db-backup.yml` (nightly 02:30 IST, Run button, and called by `db-push` before every migration) dumps roles + schema + data with the Supabase CLI over the same IPv4 pooler and secrets as db-push, encrypts with gpg AES-256 (`BACKUP_PASSPHRASE`, on stdin only) before upload, keeps only the `.gpg` as a 30-day artifact, then restores that file into a throwaway database on the runner and compares per-table row counts. Without the passphrase it skips with a warning (never uploads plaintext). Storage files (photos) are not included. Restoring into Production is never automated. CI runs the same path on a local database. Script: `scripts/db-backup.sh`. |
| 5 Dec 2026 | S6a · Attendance (host side). Each student's days are a dated history (`enrollment_days`), so past days keep the pattern in force then; seats left = capacity − busiest day. First tap on an unmarked row = Absent, "All present" fills the rest (Aditya). A newly added day (student or batch) that goes over capacity asks first, like S5 (Aditya). Class hosts get a host bar Today · Your page · More (More = Profile) and opening the app in host view lands on Today (full page loads only). Tell absent parents = one plain wa.me link per parent, "Opened ✓" kept on the phone only. |
| 10 Dec 2026 | S6b · Parent side of attendance (Aditya, Q1–Q4 all a). Notices are their own table, not attendance statuses: they never change the host's mark; All present turns an Absent / On leave notice into Absent + the parent's reason (`reason_by = parent`). Make-ups are attendance rows with `is_makeup` (same class, Present), never counted in public seats. "Seen" is set only by the phone once the list is visible (IntersectionObserver), never on server render or prefetch. Screens send analytics events through a window event the layout forwards, so the analytics code isn't copied into each screen's bundle. |
| 10 Dec 2026 | S6b round 1 · Class times live only on batches (Aditya). A class page with an active batch counts as having "When" for publishing; its `timings_note` / `timings` are no longer shown (Your page shows the batches' times, the public page shows only the batch list). `live_has_basics` no longer requires `timings_note` for class pages. Food, services, events and batch-less classes keep "When". |
| 10 Dec 2026 | S7b · UI polish: worst-case audit (`scripts/ui-audit.mjs`, dev only, local DB) at 320 px in EN and HI + Bigger text, 50 screens, axe + tap-target + text-size + transition checks + screenshots — re-run before M2 and after any big UI change. New tokens `success-ink` / `warn-ink` for text on tinted status chips (AA). Amounts never wrap (StatTile nowrap; callers give room). Admin tables use `.stack-table` (one card per row under 768 px, column name from `data-label`). From/To time pickers use `.time-pair` (stacked when narrow, Hindi or Bigger text). |
| 10 Dec 2026 | S7 · Fees + UPI + ledger: dues are rows made lazily per month (Fees / class screen open), never by a nightly job; unpaid ones follow the fee, discount and attendance, paid ones are frozen with the discount they had. Monthly = full month, per class = fee × present, one-time = joining month; trial = no due. Fee by days a week lives on the batch (monthly only). Parent pays the host's own UPI ID by deep link and taps "I've paid"; the host confirms. Fees actions open inside the row (no sheet library) to stay ≤ 170 KB. |
| 10 Dec 2026 | S6d · Class time changes (Aditya, both kinds): a different time on some weekdays lives on the batch (`day_times`); one date at another time is a row in `batch_time_change`. Everything that reads a class's time on a date (notice windows, Today, Mark attendance, the parent screen) goes through one helper, so both kinds always agree. Parents are told by a ready WhatsApp message the host sends to her group, plus a line on their class screen. |
| 10 Dec 2026 | S6c · Several pages per login (Aditya): up to 3 pages per login; every host screen works on the chosen page (cookie, checked every read); Today and Mark attendance cover every class page; an empty never-published draft can be deleted. Joining date can be set back 60 days; moving it later than a saved mark is blocked (saved marks are never hidden). Class-time changes split into S6d. |
| 4 Dec 2026 | S5 · Batches + roster merged (Aditya PASS 1–18). Discounts stored as pct / ₹ off / reason and computed when read; invites are one-time hashed keys; leavers purged 90 days after `left_on` by the existing nightly job; Add students is a full screen (Vaul sheet + iPhone keyboard was janky); duplicate photos refused by file fingerprint. Per-student days, make-ups, absence reasons → S6; fee by days a week → S7. |
| 24 Nov 2026 | Hosting: Vercel Hobby (free) replaces Cloudflare Workers. Founder accepts the non-commercial-terms risk; code stays portable. |
| 24 Nov 2026 | Auth: all in Supabase Auth — SMS code (Message Central VerifyNow, ~₹0.30), email code (Gmail SMTP), Google, passkeys; 12-month sign-in. Firebase and Twilio dropped. No passwords. |
| 24 Nov 2026 | Towers: A1–A6 and B1–B24 (30). Flats written `B2-102`. |
| 24 Nov 2026 | No domain until the pilot works; everything runs on `*.vercel.app`. |
| 25 Nov 2026 | Still no domain through S2b, QR codes and the pilot. When a domain is bought: keep `aangan-haat.vercel.app` as a permanent redirect to it (old QR codes and shared links keep working); update Google OAuth redirect URLs and Supabase site URL; users re-create passkeys once (codes remain as fallback). Every QR code and share link must use the single canonical `aangan-haat.vercel.app` address, never a per-deployment URL. |
| 24 Nov 2026 | No RWA console; periodic PDF report generated from admin (S12). |
| 24 Nov 2026 | Fonts: Mukta (UI) + Baloo 2 (headlines, big numbers). |
| 25 Nov 2026 | S2 · SMS: VerifyNow cannot send a code we supply (its Send API takes only number, flow type and code length). So VerifyNow sends + checks its own code, and the server completes Supabase's own phone sign-in with Supabase's code, which the Send SMS Hook keeps encrypted in `private.sms_challenge` (≤10 min, deleted on use or after 5 wrong codes). Supabase's own SMS rate limits and cooldown stay in force. |
| 25 Nov 2026 | S2 · Consent at sign-up is account-level only (18+, Terms + Privacy, optional alerts). Class photos and batch-mate visibility move to the add-a-child screens (S10), per the Legal Pack. DESIGN.md §5.5 corrected. Wording version `draft-1` until the Legal Pack text lands (S12). |
| 29 Nov 2026 | S2b · Passkeys behind `PASSKEYS` (off/allowlist/on). Dark launch: CI green + Aditya's OK → merge with `off` in Production → `allowlist` with Aditya's user ID → he tests on production → PASS → `on`. Previews stay `off`; CI tests passkeys locally with Chromium's virtual authenticator (rp_id localhost). Any passkey failure falls back quietly to the code options. Removed-passkey errors: handle both `webauthn_credential_not_found` (docs) and `webauthn_verification_failed` (what the auth server actually sends). Daily counts table renamed `private.auth_event_count` (`auth_event_bump`; `phone_event_bump` alias kept until S12). If a domain is bought, passkeys must be re-created. |
| 30 Nov 2026 | S3a · Admin = role + aal2 + TOTP < 12 h, in SQL and the app. First admin through the manual "Grant admin" Action (number only in repo secret `FIRST_ADMIN_PHONE`). `/admin` strings in `messages/admin.en.json` (English only; kept out of `en.json` because every resident page downloads that file). |
| 30 Nov 2026 | S3a · Supabase TOTP names the authenticator entry after the account's email and refuses phone-only accounts ("AccountName must be set"). So a phone-only admin adds an email (6-digit code, Supabase `email_change`) before the QR. It doubles as a second sign-in if SMS fails. |
| 30 Nov 2026 | S3a · Verification uploads go browser → Supabase Storage directly via a one-time signed upload URL (plain `fetch`, no Supabase code in the browser), because Vercel caps request bodies at 4.5 MB and PDFs may be 5 MB. Photos are re-encoded to JPEG ≤ 1600 px in the browser (strips EXIF). Decision order: delete file (Storage API) → save decision (SQL refuses if the file exists). |
| 30 Nov 2026 | S3a · Retention job on Vercel Cron (daily 03:00 IST, `CRON_SECRET`) — the route is plain Next.js, so it moves to any scheduler if we leave Vercel. Postgres can't delete Storage files itself (Supabase blocks direct deletes), so pg_cron isn't enough. |
| 1 Dec 2026 | S3b · Concierge. Admin drafts have no owner until claimed; noticeboard contact lives in admin-only `draft_contact` (template fields only, never flat / fees / children / photos). Claim link = 24 random bytes from Postgres, only the SHA-256 stored, single use, 14 days, a new link kills the old; direct claim only when the confirmed mobile matches, else "Ask Aangan to confirm". On claim the contact phone + first name are deleted. Unclaimed drafts deleted after 60 days by the existing nightly job (`system_expire_drafts`, audit + count). Claim pages send `Referrer-Policy: no-referrer`; analytics paths scrub long random segments. Links point at the canonical address on Production and at the current deployment on previews (same database). |
| 1 Dec 2026 | S3b · Import files are read on the server only (ExcelJS 4.4.0; never in a phone bundle): first sheet of .xlsx, or UTF-8 .csv; ≤ 1 MB, ≤ 1,000 rows; extra columns refused; the confirm step re-reads the file and inserts everything in one database transaction. Excel's shortened phone numbers (9.81E+09) are refused, not guessed (Aditya: recommendation 1). |
| 1 Dec 2026 | S3b · Help moves into Profile → Help (WhatsApp Aditya · Ask Aangan for help · Raise a complaint · status of each); it moves into host More when the host bottom bar arrives (S6). The complaint reply note is shown to the person. No daily overdue email yet — proposed for S12 (counts only, never complaint text) (Aditya: recommendations 2–4). |
| 1 Dec 2026 | S3b · Flat checks move to `/admin/flats`; `/admin` is the counts-only dashboard with overdue complaints in red at the top. Sign-ins counted by method (`signin_phone`, `signin_email`, `signin_google`, + `pk_signin_ok`). |
| 2 Dec 2026 | S4 · Host page. Share links and QR codes use `/p/<6-char permanent code>/<readable name>`; the code finds the page, a changed or missing name part redirects (308). Previews link to the preview address (same database); Production to the canonical one. `/p/` skips the full-screen language screen (WhatsApp's preview reader would get a redirect, and it costs a 4G round trip): first-time visitors see a slim हिंदी / English bar. |
| 2 Dec 2026 | S4 · Photos: browser makes two JPEGs (≤ 1600 px, ≤ 480 px; EXIF gone) → private `photo-review` via one-time links → pre review: admin approves → server (secret key) copies to public `space-photos`. The review mode lives in the database (`private.app_setting`, admin switch on /admin/photos, audit-logged), not an env var: a host could otherwise call the upload function herself and skip review. Public photos are plain `<img srcset>` from Supabase Storage (no Vercel image service). |
| 2 Dec 2026 | S4 · WhatsApp preview picture `/og/p/<code>` (next/og, 1200×630): cover photo + "Tower B2 · Tulip Violet" + brand. The page name is drawn only when it is Latin script: the renderer can't shape Devanagari; WhatsApp shows the name from og:title in any script. |
| 3 Dec 2026 | S4b · QR + poster. The QR holds only `/p/<code>?s=qr` (no name part: a renamed page never breaks a printed poster), error correction Q, quiet zone 4, dark on white; made on the server (`qrcode`, no phone JS); PNG 1200 px + SVG at `/host/qr`. Poster `/host/poster`: one A5-shaped sheet whose sizes are all shares of its width (`cqw`), `@page { size: A5; margin: 0 }`; A4 is the same shape, so an iPhone that ignores `@page size` prints the same poster bigger; US Letter gets thin margins. Never a phone, flat or surname. Previews watermark "Preview — don't print". |
| 3 Dec 2026 | S4b round 1 · Poster printing moved off the browser's print screen: iPhone ignores `@page size`, adds its own margins and address / date lines, and Safari can block `window.print()` ("blocked from automatically printing"). The phone now draws the poster on a canvas (browser shapes Devanagari with our fonts; server renderers can't) at 300 dpi and wraps the JPEG in a hand-built one-page A5 PDF (`lib/host/pdf.ts`), shared through the Web Share sheet or downloaded. The QR's modules come from the server as a 0/1 string, so the phone loads no QR library. |
| 3 Dec 2026 | S4b · Open counts. `page_open_count` = page, India day, source (`qr` / `wa`), number — nothing about the visitor. Counted in the browser after load (WhatsApp's preview reader runs no scripts), once per phone per page per day (a note in that phone's localStorage), never the owner's own visits, ≤ 500 a day per source; then `?s=` is removed from the address bar. Share / Copy / phone Share sheet all tag `?s=wa`. Counts can be faked by anyone who adds `?s=qr` to a link, so nothing ranks, badges or unlocks on them: only the host sees them, labelled "opens", not "people" (Aditya, 3 Dec). |
| 2 Dec 2026 | S4 · Host states are Yes / No answers shown either way (Aditya after his test): classes/events 6 items, others 4; every item required. A host's page = published first, else most recently edited (accounts can hold several businesses). |
| 2 Dec 2026 | S4 · "WhatsApp <name>": the number is fetched by a server action on tap (`page_contact`), never in the page HTML; WhatsApp opens with `location.assign` (iPhone blocks pop-ups opened after an await). |
| 26 Nov 2026 | Vercel functions run in **bom1 (Mumbai)** (`vercel.json` regions), next to Supabase ap-south-1 and the residents. Default iad1 put an ocean between every page and its database. |
| 25 Nov 2026 | Accounts: aanganhaat.app@gmail.com owns everything new (Google Cloud/OAuth, Gmail SMTP, VerifyNow, PostHog/Sentry, support email, app stores). Supabase stays on s.aditya.pro@gmail.com; GitHub and Vercel unchanged. No other personal or work email is ever used for Aangan. See §8a. |
| 25 Nov 2026 | S2 · Migrations applied by GitHub Action (`db-push.yml`) on every push to main and seg/*, repo secrets SUPABASE_ACCESS_TOKEN / SUPABASE_PROJECT_REF / SUPABASE_DB_PASSWORD; via the IPv4 pooler; already-pushed migrations may never be edited. |
| 25 Nov 2026 | S2 · All Supabase calls are server-side (Server Actions / Route Handlers / proxy). No Supabase code ships to the browser; auth cookies are httpOnly, 400 days, and the proxy forces a fresh sign-in 365 days after the last one (from the token's `amr` time). |
| 25 Nov 2026 | S2 · `consent` uses `decided_at` (one row per decision, append-only) instead of `granted_at`/`withdrawn_at`. `business` gains `category_other` and `audience`. |
| 28 Nov 2026 | S2 follow-up · **SMS codes move from Message Central VerifyNow to Firebase phone auth** (Aditya). Why: VerifyNow's SMS reads "Dear Message Central User… Powered by U2opia" and fixing the brand needs a ₹3,000 / 30-day top-up. How: the browser sends + checks the code with Firebase (invisible reCAPTCHA, SMS defense ENFORCE); the server checks the Firebase ID token against Google's public keys (no service account), requires the token's number = the typed number, a sign-in within 10 minutes and first use of the token, then runs Supabase's normal phone sign-in; the Send SMS Hook now stores Supabase's code and sends nothing; the server releases it once, only after those checks. Supabase stays the only user/session system (profile.id = Supabase uid; RLS unchanged). The Firebase user is deleted right after (no numbers kept at Firebase). If Firebase refuses to send: "Couldn't send the code. Sign in with Google or email instead." + both buttons. VerifyNow stays one release behind `PHONE_VERIFY_PROVIDER=verifynow`, deleted in S12. WhatsApp login codes (Meta authentication template) planned for V1.1. |
| 28 Nov 2026 | Firebase SMS go-live notes: project ID is `aangan-haat-f4031`. reCAPTCHA SMS defense needs three Google Cloud prerequisites the Firebase console toggle does not do — Identity Platform service identity + `roles/identitytoolkit.serviceAgent`, reCAPTCHA Enterprise API enabled, SMS defense enabled under Security → reCAPTCHA → Settings. Without them every real number fails with `invalid-recaptcha-token` (test numbers still work). Enforcement: ENFORCE, toll-fraud threshold 0.5. The screen shows Firebase's error code in small print under the fallback for support. |
| 25 Nov 2026 | S1: Serwist via webpack plugin (`next build --webpack`); ESLint 9 + TypeScript 5.9; first-load JS budget enforced by lazy-loading Sonner/Vaul/PostHog/Sentry and clsx-only `cn()`. Details in STATE.md. |
| 11 Dec 2026 | S7c round 1 · Hosts can't DELETE `business` rows directly (policy dropped, privilege revoked); only `business_delete` (never-published draft, no students). A BEFORE DELETE trigger queues the page's photo files into `private.photo_file_purge`; the nightly photo job removes them from storage. `fees_export_all` = one Excel for all class pages, counted once against the 30/day limit. Waived dues export as 0. |
| 11 Dec 2026 | S7c round 1 · Backups pin Production's Auth and Storage versions (read from `/auth/v1/health` and `/storage/v1/version`) into the throwaway restore project, so the restore check matches Production's schema. |
| 11 Dec 2026 | S7d · **Close this page** = `business_close(page)`: owner only, not while paused by Aangan; sets draft + `closed_at` (keeps `published_at`), ends active batches like `batch_archive`, revokes unused invites, audit counts only. `business_reopen` clears `closed_at` (stays draft; refused if 3 open pages). Closed pages don't count toward the 3 (`page_limit` counts `closed_at is null`); no new batches on a closed page (trigger); `business_publish` refuses a closed page. Nightly `system_delete_closed_pages()` (in the daily cron after the leaver purge): deletes a page whose IST close date is more than 90 days ago and none of whose students still have details kept; dues/enrolments/stubs cascade; photo files queued by the S7c trigger. |
| 11 Dec 2026 | S7d · `student_save(enrollment, changes, allow_over)` saves status, joining date, days, discount and names in one transaction by calling the five existing one-part functions, so every old check still applies; any refusal rolls back the whole save. |
| 11 Dec 2026 | S7d · The host bar is rendered once by `src/app/host/layout.tsx` (class hosts with an open class page); `HostNavLinks` hides it on the five task screens with their own pinned action bar. |
| 11 Dec 2026 | S8 · **Push origin guard**: every phone is saved with the address it signed up on (`push_subscription.origin`). A sender sends only to phones whose origin equals its own: Production → its canonical address, a preview → its `VERCEL_BRANCH_URL`, local → `localhost:PORT`. All environments share one database, so without this a preview would push to Production phones (unit + pgTAP tests). Adapter modes real / fake (writes a local file, for tests) / off; off when the VAPID keys are missing. |
| 11 Dec 2026 | S8 · Alerts go out from `after()` 6 s after the save, so an Undo within that time sends nothing. One "marked present" alert per child per day (`push_log`); a same-day Present→Absent sends one "Update: … marked absent"; Absent alone sends nothing. Needs the person's latest alerts consent = granted plus a saved phone. A host message: one alert per parent, first 120 characters. A parent's note to the host: "{child} · {kind} · {class}", never the reason. Sign-out deletes that phone's row (cookie `aangan_push`). |
| 11 Dec 2026 | S8 · Cancelled dates = sibling table `batch_cancel`, not a flag on `batch_time_change` (a cancelled row has no times; S6d's code keeps working unchanged). `expected_students` / `day_students` / `on_their_day` skip a cancelled date, a trigger refuses attendance rows on it, cancelling is refused once anyone is marked that day, and cancelling removes that date's time change. Seats and fees unchanged. Holiday = every class date of one batch (or every batch of the page) in a from–to range ≤ 30 days. |
| 11 Dec 2026 | S8 · Message tile (`/host/message`): kind → recipients → Send in one `message_send` call (page-scoped; recipients = whole class / some / one; one WhatsApp row per parent number). WhatsApp parents' numbers are fetched only on tap through `GET /api/message-wa?m=&e=` (303 to wa.me, `no-store`, `no-referrer`; the service worker leaves `/api/` alone). S6d's "Tell parents" card is replaced by Message step 2 with the text filled. Nightly purge: messages after 90 days, cancelled dates 30 days after the date, phones not OK for 60 days. |
| 11 Dec 2026 | S8 · PostHog config moved into the lazy PostHog chunk (`analytics/posthog-config.ts`), so S8's new events (`message_sent {kind, n_app, n_whatsapp}`, `push_enabled {}`) add nothing to shared JS. Scrubber also drops body / endpoint / p256dh / auth / subscription / holiday / cancel keys. |
| 12 Dec 2026 | S9 · **k-anonymous demand terms**: residents see a demand term only when ≥ 2 different people asked for it in 90 days, and only from a fixed list of known terms (`private.demand_known_terms`, mirrored by `src/lib/discovery/synonyms.ts`); free text is never public. The stored text is scrubbed in SQL before anyone reads it: phone numbers, emails, flat numbers and the names of residents and children on Aangan become [phone] / [email] / [flat] / [name]. |
| 12 Dec 2026 | S9 · **Recent searches live on the phone only** (localStorage `aangan.recentSearches.v1`, last 5, Clear). A search reaches the server only as `/search?q=…`; it is never logged, and PostHog gets `search_done {results: 0 | 1-3 | 4+, voice}` with no text (scrubber drops `q`, `text`, `term`). Voice uses the browser's speech service (Apple/Google); the app stores no audio. |
| 12 Dec 2026 | S9 · **"Children from your tower" only at ≥ 3** (Aditya, 12 Dec; was ≥ 2 in the brief), own tower only, signed-in residents with a tower only; the count never leaves the server below 3. |
| 12 Dec 2026 | S9 · **CI on pull requests**: the full phone suite (2 parts, iPhone 13 WebKit + Pixel 5) runs on pull requests and manual runs; pushes run lint, typecheck, unit, pgTAP, build and the `@smoke` e2e set. `main` stays fully tested because the PR run tests the merge result. Playwright browsers cached; one run per ref (cancel-in-progress). |
| 12 Dec 2026 | S9 · Server components must not import from `"next-intl"` (only `next-intl/server`): in the RSC layer it pulls `NextIntlClientProvider` into the page's client entry and webpack then made every route load Home's chunk (+5–8 KB). `ListingCardView` (no next-intl) + a small `ListingCard` client wrapper. |
| 12 Dec 2026 | S9 Part B · The ideas permissions card quotes `content/legal/<version>/terms.en.md` word for word (`src/lib/ideas/rules.ts`, unit-tested) and always ends with Terms §5 "Your class, your responsibility" as the disclaimer; the `idea` table stores only which lines apply. Trending = per catalog category with ≥ 4 live pages, ≤ 3 pages whose saves + new enrolments in the last 7 days are ≥ 2 and more than the 7 days before; ids only. |
| 12 Dec 2026 | S9b · **Mode switch:** the mode lives on the server in `profile.last_mode` (no client store, no cookie). `switchMode` calls `revalidatePath("/", "layout")` before its redirect, because App Router layouts persist across client navigations and a redirect alone redraws only the page under the layout that draws the bottom bar. Guards in `src/lib/auth/mode.ts`: `requireHostView()` (layouts of `/host/today`, `/host/attendance`, `/host/fees`, `/host/message` → `/`) and `leaveIfHostView()` (`/saved`, `/activities` → `/host/today`); the host layout draws its bar only in host view. |
| 12 Dec 2026 | S9b · **Caching:** nothing new is cached across requests or people. `staleTimes` unchanged (dynamic 0): most save actions revalidate only their own screen, so a longer client cache would show stale data. Per-request sharing only (React `cache()`: `loadAccount`, `loadMyPagesOnce`, `loadMyPageOnce`, `loadPasskeys`) and independent lookups started together (`Promise.all`). Service worker unchanged (NetworkFirst for pages/RSC). Privacy guard S9b-8: per-person text (tower counts, saved state) never reaches a guest or another tower. |
| 12 Dec 2026 | S9b · **Middleware auth** unchanged: `getClaims` verifies the ES256 JWT locally (JWKS cached per instance), ~1 ms per request (measured with `Server-Timing: proxy`). Server components still check auth themselves. **Regions as measured:** Vercel functions `bom1` (`vercel.json`), Supabase `ap-south-1`; one DB round trip ≈ 50 ms warm, ~180 ms on a fresh connection. No new RPC, index or migration. **Perf tracer** (`src/lib/perf/trace.ts`, `PerfTrace` JSON in the page, `Server-Timing` from the proxy) is off when `VERCEL_ENV=production` (`PERF_TRACE=1/0` overrides); it records paths only, never query values. |
