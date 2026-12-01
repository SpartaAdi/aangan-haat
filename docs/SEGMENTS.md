# Aangan Haat — V1 build segments

One segment per Claude Code session (or a few sessions). Aditya tests on his phone and reports PASS/FAIL before the next one. A segment that fails twice is split, not patched.

**Milestones**
- **M1 · Looks real** (S1–S3): the app installs, onboards, logs in, and I can run it as admin.
- **M2 · Host pilot** (S4–S7): 1–3 real hosts run attendance and fees on it. ← *first test in the society*
- **M3 · Society opens** (S8–S11): residents discover, join, order.
- **M4 · Launch hardening** (S12): privacy, Hindi, speed, security, legal → open to all residents.
- V1.1 after (see bottom).

**Order (Aditya, 28 Nov):** S2 follow-up (Firebase SMS) → S2b → **S3a** → S3b → S3c → S4 … S7 → S7b (polish) → M2 … Never skip ahead.
**Devices:** every segment is tested on Aditya's iPhone. Android checks are batched for one day at the end (borrowed phone) — Android-only test steps are deferred to that day, not blocking.

Pace estimate: ~1 segment per weekend + weekday fixes → M2 in ~4–5 weeks, M4 in ~10–12 weeks. Confidence 5/10 until S1–S2 show real velocity.

---

## S1 · Foundation + design system
**Goal:** a real, installable, beautiful-but-empty app on the internet.
**In:** Next.js + TS + Tailwind v4 + shadcn/ui; tokens and fonts from DESIGN.md §2; components from §3 (Storybook-free: a hidden `/dev/ui` gallery page, dev-only); next-intl EN/HI with LangToggle (cookie); Serwist PWA (manifest, icons, offline page, install prompt); motion presets; adapters with fakes; Sentry + PostHog; GitHub Actions running lint, typecheck, unit, Playwright on mobile viewports; `docs/STATE.md` updated; deploy to Vercel.
**Out:** login, database, features.
**Test:**
1. Open the preview link on iPhone and Android → cream background, violet brand, fonts load.
2. Tap EN/हिं → every word changes; reload → choice kept.
3. Add to Home Screen → opens full-screen with the Aangan Haat icon.
4. Airplane mode → friendly offline page.
5. `/dev/ui` shows every component; buttons shrink slightly on press.
**Needs:** GitHub repo `SpartaAdi/aangan-haat` (exists), Vercel account (Hobby).

## S2 · Onboarding + login + consent
**Goal:** a new person understands the app, picks a role, and can sign in.
**In:** DESIGN.md §5.0–5.6 exactly: language screen, Welcome (3 cards, skip), role choice, resident journey (tower, interests, kid age bands → `resident_prefs`, stored locally until login then synced), host journey steps 1–4 (type, category, basics, preview) stored as a local draft; Supabase Auth through AuthAdapter: Continue with Google, mobile + SMS code (Message Central VerifyNow via SmsAdapter), email + 6-digit code (Gmail SMTP); 12-month sign-in; Bigger text switch; "Need help? WhatsApp Aditya" button; `society`, `tower`, `profile`, `resident_prefs`, `consent`, `business` (draft) tables + RLS + pgTAP tests; consent screen with adult declaration, each consent logged; host draft saved to `business` on login; draft checklist screen (S-06) with progress 2/5; Profile with role switch and logout.
**Out:** document upload, batches, publishing.
**Test:**
1. Fresh install → Welcome → Skip → lands on Home as guest.
2. Restart → Find for my family → pick B2, Food + Learn & Play, 5–7 → Home says "Showing … near B2".
3. Restart → I run something → Class → Dance → see preview "Tower B2, not flat" → Continue → test number + fixed code → consent → draft checklist shows 2/5.
4. Decline "I am 18 or older" → cannot proceed.
5. Sign in with your real number → SMS arrives within 30 s and the code fills itself on Android.
6. Sign in with Google on the Android → one tap. Sign in with email → code arrives in Gmail.
7. Close the app for a day, reopen → still signed in. Turn on Bigger text → every screen still fits, in Hindi too.
**Needs (one at a time):** Supabase project (Mumbai) · Google OAuth client in aanganhaat.app@gmail.com · Gmail app password for aanganhaat.app@gmail.com · Message Central (VerifyNow) account under aanganhaat.app@gmail.com with ₹200–500 credit · tower list is A1–A6, B1–B24.

## S2b · Fingerprint / Face ID (passkeys)
**Goal:** returning users sign in with a touch.
**In:** Supabase Passkeys (beta) behind a feature flag; "Use fingerprint next time?" prompt after first sign-in; "Sign in with fingerprint" first on return; manage/remove passkeys in Profile; codes always remain as fallback.
**Test (production, allowlist, iPhone; Android on the end day):**
1. Sign in with an SMS code → the sheet appears → Turn on → Face ID → "Done".
2. Sign out → /signin shows the Face ID option first → one Face ID → Home.
3. Same from the Home Screen app (its hint cookie may be missing, so the option may sit last; it still works).
4. Cancel the Face ID prompt → back on sign-in with every option, one short line, no error wall.
5. Profile → remove the passkey → sign out → code sign-in works; the Face ID option fails gracefully with "use a code".
6. Sign in with Google in Safari → the offer appears → Turn on works for a Google account too.
7. Hindi + Bigger text: the sheet, the sign-in button and the Profile section read well and fit.
**Dark launch:** merge with `PASSKEYS=off` → Aditya sets `allowlist` + his user ID in Production → tests → PASS → `on`.
**If the beta misbehaves:** ship without it and retry in V1.1 — it must never block sign-in.

## S3a · Admin access + flat verification
**Goal:** Aditya signs in to a protected admin console and confirms residents' flats. The proof file is deleted the moment he decides; only the decision stays.
**Admin account:** the account on Aditya's own mobile number becomes the first admin through the manual "Grant admin" GitHub Action (number in a repo secret, never in git; writes `audit_log`). He also keeps a passkey or Google sign-in on that account so SMS trouble never locks him out.
**In:** admin role + TOTP second factor (aal2, re-asked after 12 h; RLS and every admin function check both); `/admin` desktop console (English, noindex, unlinked); append-only `audit_log` + viewer (newest first, filter by action); resident "Confirm your flat" (flat no., method MyGate / rent agreement / maintenance bill, photo resized ≤ 1600 px + EXIF stripped in the browser, PDF ≤ 5 MB) → private `verification` storage → admin queue (oldest first, ≤ 5 min signed link) → approve / reject with reason → **file deleted in the same action, or the decision isn't saved**; WhatsApp-the-resident button (EN/HI); draft checklist "flat" item live; pending > 30 days → file auto-deleted, "Expired, please upload again" (daily Vercel cron); counts only (verify_submitted / approved / rejected / expired).
**Out:** bulk import, claim links, inboxes, dashboard (S3b) · listing controls (S4) · push · RWA permission and FSSAI verification screens (schema allows the kinds).
**Test (iPhone = resident, laptop = admin):**
1. Laptop: sign in with your number → open /admin → add an email (code from that inbox) → QR → scan → code → console opens. A second account gets "not found" at /admin.
2. iPhone, test account (+91 99999 00011): Profile → Confirm your flat → upload a test bill → "Under review".
3. Laptop: open it → Approve → "file deleted ✓" → WhatsApp button opens a pre-filled chat.
4. iPhone: shows "Flat confirmed"; draft checklist item ticked.
5. Repeat with a reject + reason → iPhone shows the reason and "Try again".
6. Audit log shows the grant, both decisions and both deletions.
7. Passkey polish (production): create a new passkey → the iPhone sheet shows "<name> · Aangan Haat", not your number.
**Needs (one at a time):** repo secret `FIRST_ADMIN_PHONE` + run "Grant admin" · Supabase "Change email address" template with `{{ .Token }}` · TOTP on in Supabase (default) · `CRON_SECRET` in Vercel · an authenticator app on your phone.

## S3b · Concierge tools
**Goal:** Aditya can turn the noticeboard into private drafts, build a page for a host who asks, let her take it over safely from her own account, and run the inboxes.
**In:** import template (CSV + XLSX, one header row: business_name, type, category, tower, contact_phone, contact_name, timings_note, claim_language, seen_on, admin_note; extra columns refused) + a 3-row SAMPLE file; upload → preview (rows OK / failed + why / duplicates skipped) → "Create N drafts" in one transaction + failure report CSV; create-on-behalf form (batches, menu, photos greyed "Coming later"), edit, delete (audit-logged); claim link (single use, 14 days, renewable; WhatsApp message in the draft's language) → sign in → "Is this your business?" → Yes (only if the verified mobile matches) / Not mine / Ask Aangan to confirm; unclaimed drafts deleted after 60 days; requests inbox ("Ask Aangan for help" on the checklist and Profile → Help); grievance inbox (reference, 24 h / 15 day timers, reply note, overdue in red on /admin); dashboard at /admin (counts only); flat checks move to /admin/flats; counts import_rows_ok, import_rows_failed, draft_created, claim_sent, claim_ok, claim_mismatch, claim_rejected, draft_expired, request_opened, grievance_opened.
**Out:** listing controls (S4) · publishing, photos, batches, menus · push · RWA/FSSAI verification screens · in-app document requests · daily overdue email (proposed for S12).
**Test (laptop = admin, iPhone = host):**
1. Download the SAMPLE file, add 2 rows (1 deliberately bad), import → 4 drafts + a failure report naming the bad row.
2. Create one draft by hand using the test number +91 99999 00011 as the phone → Send on WhatsApp → message ready, in the chosen language.
3. iPhone, signed in with the test number: open the link → "Is this your business?" → Yes → it's in my checklist. Open the same link again → "Link already used".
4. Make a draft with a different phone, open its link on the test account → "Ask Aangan to confirm" → it appears in my requests inbox.
5. iPhone: Ask Aangan for help → appears in the inbox → mark done.
6. iPhone: Raise a complaint → reference number → /admin shows it with the 24 h timer → Acknowledge.
7. Dashboard numbers match what I just did; audit log shows every step.

## S3c · Sign-in shortcuts (Aditya's feedback after the S3b test, 1 Dec 2026)
**In:** Welcome → "Already on Aangan? Sign in"; a Sign in button on Home for guests; Profile → "Admin console" row for admin accounts only.
**Test (iPhone + laptop):**
1. iPhone, a fresh preview (language screen shows) → pick English → Welcome shows "Already on Aangan? Sign in" under Get started → tap → sign-in screen.
2. iPhone, sign out → Home shows **Sign in** at the top → tap → sign-in screen. Signed in, the button is gone.
3. Laptop, signed in with your admin number → Profile → **Admin console** → asks for the authenticator code → console.
4. iPhone, test number (not admin) → Profile has no Admin console row; typing /admin still shows "page not found".
5. Switch to हिं on Welcome and Home: the new link/button read in Hindi and nothing is cut off.

## S4 · Host page, photos, share + QR
**Goal:** every host has a page worth sharing.
**In:** finish checklist items: photos (2–6, resized, EXIF stripped, space only — upload screen reminds "no children in photos"), bio (template sentences), host statements ("Host states: …"), UPI ID field with test-pay button; public page S-09 (no login to view, `noindex`); publish rules (`canPublish`); share card with Open Graph image; QR code download + printable poster (A5, Hindi/English); **admin listing controls** (pause / unpublish with a reason code, host sees the reason, audit-logged) — moved from S3 (nothing is published before S4).
**Test:** publish your own test page → share in WhatsApp → preview card shows name, category, tower (no flat) → open on a logged-out phone → page loads in < 2 s → download QR poster → in admin, pause it with a reason → host sees the reason; audit log shows it.

## S5 · Batches + roster (classes)
**In:** create batch with smart defaults (days chips, time, age band, capacity, fee, cycle); add students by paste-a-list, contacts picker (where supported) or one-by-one (parent name, phone, child first name optional); **per-student discount**: chips 5 / 10 / 15 / 20 % or a custom amount, with an optional reason ("sibling"); parent invite link via WhatsApp; seats-left computed; Excel export (`.xlsx`) of roster.
**Test:** create "Kathak · Mon Wed · 4:30" for 10 → paste 6 numbers → listing shows "4 seats left" → export opens in Excel/Sheets.

## S6 · Attendance + parent notices
**In:** Host Today (S-07) with 3 tiles; Mark attendance (S-10) — default batch = now, one tap per child, undo; parent gets push (if installed) and a "Share on WhatsApp" fallback for the host; parent side: "Running late · Absent today · On leave from–to" one-tap notices → host inbox.
**Test:** mark 8/9 present in ≤ 3 taps → parent phone gets "Aarav marked present, 4:32 PM" → parent taps "Absent today" → host sees it on Today.

## S7 · Fees + UPI + ledger
**In:** dues auto-generated per cycle; per-student discount applied and shown only on that parent's dues ("₹1,500 → ₹1,350 · 10% sibling discount"); parent "Pay ₹1,500 to Priya by UPI" (UPI deep link to host VPA) → "I've paid" → host confirms; host "Mark paid" (cash / UPI / other); WhatsApp reminder text; monthly summary StatTiles (collected, pending — computed); export.
**Test:** on Android, Pay opens GPay/PhonePe with amount and note pre-filled → pay ₹1 to yourself → mark "I've paid" → host confirms → ledger shows paid. Mark another as cash.
## S7b · UI/UX polish pass (before the first real hosts)
**Goal:** every built screen feels smooth, obvious and 2026-grade before real hosts touch it (Aditya, 30 Nov).
**In:** audit first, then fix, across every screen from S1–S7 (sign-in, onboarding, Profile, flat check, host Today, attendance, fees, page, admin): `aangan-ui` §7 + `marketplace-ux-architect` (where compatible) + Emil's skills (`emil-design-eng`, `animate`, `review-animations`, `animation-performance`, `mobile-native`, `break-ui`). Shared pieces first (buttons, sheets, page transitions, toasts, skeletons, empty states) so every screen inherits them; then per-screen fixes. Press feedback, transitions and loading states; worst-case data (long names, Hindi +30 %, Bigger text, 0 / 999 counts); 60 fps on a ₹12k Android; tap targets, safe areas, keyboard behaviour on iPhone.
**Out:** new features. JS budget stays ≤ 170 KB per route.
**Test:** Aditya walks every core flow on the iPhone (and the borrowed Android) and reports anything that feels slow, unclear or clumsy; the findings list is closed before M2.

**→ MILESTONE M2: put 1–3 real hosts on it for two weeks before S8.**

## S8 · Messages + WhatsApp bridge
**In:** Message tile: templates (cancel, reschedule, holiday, fee reminder, custom), recipients (batch / selected / one), in-app delivery + **Share to WhatsApp** + Copy; parents not on the app get a pre-filled chat from the host's WhatsApp, one by one; session cancel/reschedule notifies everyone.
**Test:** cancel Wednesday's batch → app parents get push → for 2 non-app parents, two taps each opens WhatsApp with the message ready.

## S9 · Resident discovery
**In:** Resident Home (S-08): search with **voice (bolo)** and zero-click state (recent + "what neighbours are asking for" from real demand counts), demand box, 3 big chips, catalog buckets, feed sorted tower → society; quick filters (age band, day, time, price, open seats) + single-scroll filter sheet with live count; ListingCard with computed counts and "children from your tower"; saved; empty states per DESIGN.md §7; "Trending this week" only once ≥ 4 live listings in a category (else hidden); **ideas library**: business ideas (what it is, what you need, how to start, real permissions) and **playdate / event kits** (what to buy, timeline, run-of-show, group size, safety notes) with a "Host this" button that pre-fills a draft listing — content admin-editable, every permissions card carries the disclaimer; events listed as plain listings with "Ask on WhatsApp" (**no RSVP in V1**).
**Test:** search "swimming" (nothing) → "Tell us what you need" → admin demand view shows it → filter 5–7 + weekday → "Show 3 classes".

## S10 · Trials + My activities
**In:** "Book free trial · Thu 4:30 PM" → login if needed → child first name + age band with **parental consent** → host accept/decline → flat shown to parent only after accept; convert to enrolment; parent "My activities" (attendance history, dues, notices).
**Test:** book a trial from phone B → host accepts on phone A → B sees the address with flat → host converts → B sees first due.

## S11 · Food bridge + services + made-at-home
**In:** menu items (veg/egg mark, mandatory allergens, shelf note, max qty → "8 left"/"Sold out"); guided FSSAI registration guide (step by step, with the link to the official FoSCoS portal https://foscos.fssai.gov.in, shown from the draft food listing to sellers without a number); FSSAI no. entry → admin check → chip "FSSAI reg. no. on file"; **Food Seller Declaration** (Host Agreement §7A): every line ticked before publish, logged with wording version and time; **Order on WhatsApp** pre-filled message; custom order request; seller order log → daily prep list; tiffin roster with skip/pause notices; mark ready/collected/paid; services and made-at-home catalogue + "Request on WhatsApp"; food exclusions enforced (no meat/fish/infant food category).
**Test:** a food page without FSSAI stays draft → add number → admin approves → resident taps Order → WhatsApp opens with items and pickup slot → seller logs it → prep list sums correctly.
**Gate:** a food listing goes live when its FSSAI number is checked and the declaration is accepted.

## S12 · Launch hardening
**In:** data export + account deletion + one-tap consent withdrawal (child record deleted); scheduled retention jobs (Legal Pack table); monthly **RWA PDF report** (types, timings, counts — no flats, fees or names); report-a-listing on every page with child-safety auto-pause; Hindi quality pass; low-end Android speed pass; security review by a separate review agent (RLS, storage, admin); legal pages plugged in (Terms, Privacy, Host Agreement, Grievance, Disclaimer) with versioned acceptance.
**Test:** withdraw consent → child gone; export my data → file arrives; every screen reads well in Hindi; feed < 2 s on the borrowed Android on 4G.
**→ MILESTONE M4: V1.0 opens to residents.**

---

## V1.1 (after V1.0 is live)
Progress levels · mini CRM + campaigns · RSVP for events (interested / going / paid) · competitions · ratings (attendance-gated, ≥ 5 to show average) · "Most loved" badge · Discover Yourself · clubhouse requests · insights cards · host health board (admin) · WhatsApp utility alerts · dark mode · class photos with per-child consent · custom domain (passkeys then re-created) · WhatsApp login codes (Meta authentication template), offered next to SMS.
