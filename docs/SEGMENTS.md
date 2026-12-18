# Aangan Haat — V1 build segments

One segment per Claude Code session (or a few sessions). Aditya tests on his phone and reports PASS/FAIL before the next one. A segment that fails twice is split, not patched.

**Milestones**
- **M1 · Looks real** (S1–S3): the app installs, onboards, logs in, and I can run it as admin.
- **M2 · Host pilot** (S4–S7): 1–3 real hosts run attendance and fees on it. ← *first test in the society*
- **M3 · Society opens** (S8–S11): residents discover, join, order.
- **M4 · Launch hardening** (S12): privacy, Hindi, speed, security, legal → open to all residents.
- V1.1 after (see bottom).

**Order (Aditya, 28 Nov):** S2 follow-up (Firebase SMS) → S2b → **S3a** → S3b → S3c → S4 → S4b → S5 … S7 → S7b (polish) → S7c (M2 gate) → M2 … Never skip ahead.
**Phone steps are automated (standing rule, TEST segment, 11 Dec 2026):** every new phone step gets an e2e test in the same segment, with its step ID at the start of the test title (e.g. `"F7 F8 · …"`), and a row in `docs/PHONE-TESTS-MAP.md`. Aditya's walk lists only manual-only steps (`docs/PHONE-TESTS.md` › Your walk), each with why a machine can't check it. No test is retried into green (CI retries are off), skipped or marked `fixme` to pass.
**Performance budget (standing rule, adopted by Aditya, 13 Dec 2026, S9d Q1):** measured the S7/S9 way (Pixel 5 profile, gzip). (1) **First load** (until idle, before any tap) **≤ 170 KB gz per route.** (2) **Each on-tap chunk ≤ 30 KB gz**, and what it opens is **usable in < 300 ms** on throttled 4G (Pixel 5, Fast 4G + 4× CPU). (3) **Soft target ≤ 155 KB first load for Mark attendance and host Today**, so the daily host screens keep room. Check with `node scripts/perf/bundle-report.mjs` (flags all three) and `S9d-4` (the < 300 ms open). On 13 Dec: Mark attendance 160.4 KB, host Today 156.0 KB (both above the soft target, under the hard rule); Mark attendance after first tap 170.4 KB is now read as 160.4 first load + ~10 KB on tap, inside the rule. Every segment reports these numbers before/after; a route over the hard rule stops the segment.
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

## S4 · Host page, photos, share
**Goal:** every host has a page worth sharing.
**Aditya's decisions (2 Dec 2026):** (1) Publish needs ≥ 2 approved photos, a bio, a confirmed flat, a "When" line, a confirmed mobile and Host states answered (at least one item or "None of these"). The batch / menu / service item returns in S5 as a nudge only, never an auto-unpublish. Food stays draft until FSSAI (S11). (2) "WhatsApp <name>" needs any signed-in account (no flat check); viewing needs no login. (3) Host states — revised after his phone test (2 Dec): every item answered **Yes / No** and shown either way ("Host states: Smoke-free home: Yes · Pets at home: No · …"). Classes + events: Smoke-free home · Pets at home · Air purifier at home · Camera (CCTV) in the class area · First-aid kit at hand · Separate area for the class · Parents may stay and watch. Food, service, made-at-home: the first four (camera reads "where you work"). The camera item replaces the earlier "no CCTV" call (Aditya). "When" is picked (days, From–To time, By appointment / Message me, optional note), with examples to tap. Never verification-sounding or location-revealing items. (4) Photos: pre-approval in the pilot — hidden until an admin approves (/admin/photos, approve / reject with reason, audit-logged); switch "before / after going live" (pre / post, default pre; post = live at once + "New photos" list); a rejected photo is deleted from storage; the host sees "Under review" / the reason. (5) Every share link (and the S4b QR) uses `https://aangan-haat.vercel.app/p/<code>`, a short permanent code; a readable name part may follow and change, old names redirect. QR + poster split into **S4b**; the UPI ID field moves to **S7** (Aditya: recommendations 1–3).
**In:** checklist items photos (2–6, resized in the browser to two sizes, EXIF stripped, private review bucket, reorder / remove, "no children in photos" reminder), About you (tap-to-add sentences, 20–500 characters), "When" line (examples to tap), Host states, add mobile; publish screen (what's left, or preview + "Signed-in neighbours can WhatsApp you on ••••1234" + one button → "You're live!" + Share); hide my page; public page `/p/<code>/<name>` (S-09: no login, `noindex`, opens straight from a shared link with a slim language bar instead of the language screen, tower + first name only, sticky "WhatsApp <name>" / "Sign in to message <name>"); WhatsApp preview card (name, category, tower; photo); Copy link + Share on WhatsApp; admin Photos (queue, switch, New photos) and Pages (pause / resume / unpublish with a reason code + note, host sees both, audit-logged); dashboard tiles (photos waiting, red after 24 h; pages live / paused).
**Out:** QR + poster (S4b) · UPI ID (S7) · batches (S5) · food publishing (S11).
**Test (iPhone = host on the test number, laptop = admin, a logged-out phone or private tab):**
1. iPhone → Your page: the checklist shows Photos, About you, When, Host states, flat ✓, mobile ✓, Publish.
2. Photos → add 2 photos of a room → both say "Under review"; the "No children in photos" reminder is on top.
3. About you → tap two sentences, change the "…" → Save. When → tap an example (or pick days + From–To) → the preview line matches → Save. Host states → answer Yes or No for each → Save. Each item is ticked on Your page, still tappable ("Change"); open Host states again → your answers are filled in → change one → Save.
4. Publish → it lists "photos" as still to do.
5. Laptop → /admin/photos → Approve both. (The dashboard shows "Photos waiting" until then.)
6. iPhone → Publish → shows ••••0011 and "tower, never your flat" → Publish my page → "You're live!" → Share on WhatsApp → send it to yourself.
7. WhatsApp shows a preview card: page name, photo, "Dance · Tower B2 · Tulip Violet" (your category) — no flat number.
8. Logged-out phone or private tab → tap the link → the page opens straight away (no language screen; a slim हिंदी / English bar on top), photos, tower, "Sign in to message <name>"; feels under 2 s on 4G.
9. Signed in as someone else → "WhatsApp <name>" → WhatsApp opens to the host with a hello ready.
10. Laptop → /admin/pages → Pause with a reason + a note → the link now says "This page is paused"; iPhone Your page shows the reason and the note. Resume → the page is back. Audit log shows photo.approved, page.published, page.paused, page.resumed.
11. Switch to हिं on the public page and on Your page screens → reads in Hindi, nothing cut off.
12. Leave and come back: Profile → **Your page** row; Home → **Your page** card; refresh; switch to resident view and back → every tick is still there. After publishing, Your page still shows the full checklist (all ticked) under "Your page is live".
13. (Optional) /admin/photos → "Switch to: after going live" → iPhone adds a photo → it's live at once → laptop Remove it with "A child is in the photo" → iPhone shows "Not accepted" + the reason. Switch back to "before going live".

## S4b · QR code + printable poster
**In:** QR code download (PNG / SVG) of `https://aangan-haat.vercel.app/p/<code>`; printable A5 poster page (Print → Save as PDF), English or Hindi, with the page name, category, tower, QR and "Scan to see the page"; previews mark posters "Preview — don't print" (a preview link would break once printed).
**Aditya's additions (3 Dec 2026):** QR level M or higher (built: Q), proper quiet zone, ≥ 3 cm on A5 (built: ~6.8 cm), encodes `/p/<code>` only (no name part). Poster QR adds `?s=qr`, share links `?s=wa`; the page counts one number per page per day (no visitor data) and removes `?s=` from the address bar; Your page shows "Opens in the last 7 days" (poster / WhatsApp). Poster never shows a phone or flat. Print CSS A5, exactly one page in EN and HI, long names wrap. His answers to the plan: last 7 days (not Mon–Sun); Copy + phone Share count as WhatsApp; no host first name on the poster; iPhone A5 → poster scales to the paper; faked counts → nothing depends on them, host-only.
**Test:** Your page → Poster → pick हिंदी → Print → Save as PDF (iPhone: Share → Print → pinch out → Save to Files) → the PDF is one A5 page; scan the QR with another phone → the live page opens.

## S5 · Batches + roster (classes)
**Status:** ✅ PASS (Aditya, 4 Dec 2026, iPhone, steps 1–18) — merged to `main`.
**In:** the "Add your first batch / menu / service" checklist item comes back as a nudge only — never blocks a live page or unpublishes it (Aditya, 2 Dec); create batch with smart defaults (days chips, time, age band, capacity, fee, cycle); add students by paste-a-list, contacts picker (where supported) or one-by-one (parent name, phone, child first name optional); **per-student discount**: chips 5 / 10 / 15 / 20 % or a custom amount, with an optional reason ("sibling"); parent invite link via WhatsApp; seats-left computed; Excel export (`.xlsx`) of roster.
**Test:** create "Kathak · Mon Wed · 4:30" for 10 → paste 6 numbers → listing shows "4 seats left" → export opens in Excel/Sheets.
**Decisions (3–4 Dec 2026):** batches live on a "Batches and students" card on Your page (class pages only — not a 4th host action, not a checklist blocker); archive marks everyone left the same day; paste name = parent name (blank OK), same phone + same child name = same student; discounts 5/10/15/20 % or ₹ off + reason (Sibling, Early joiner, typed), host only until S7; invite = one-time `/join/<key>` (30 days, hashed, 5 wrong tries lock), links only on a matching confirmed mobile, the parent who used it sees "You're confirmed" on reopen; "Remove from list" (deletes the number) ≠ "Left" (kept 90 days, then purged by the nightly job); over capacity asks first, public shows "Full"; export server-only with a warning row + audit. Round 1–2 phone feedback: Your page shows "Edit your page" once live (checklist only for drafts); one "Need help?" sheet; "Set up your page" on Home/Profile for signed-in people with no page; Add students is a full screen with a seats counter; the same photo twice is refused; the EN/हिं switch no longer flicks back.

## S6a · Today + attendance (host side)
**Status:** ✅ PASS (Aditya, 10 Dec 2026, iPhone, steps 1–17) — merged to `main`.
**In:** Host Today (S-07) for class pages: 3 tiles Mark attendance · Fees · Message (the last two "Coming next", not tappable) + today's batches with "Not marked" / "Marked · 8 of 9"; Mark attendance (S-10) full screen — batch running now (30 min before → 60 min after, IST), else next, else last, else a picker; date back 30 days, never future; expected students only; All present + one tap per child; Undo 5 s; absent reasons Sick · Travel · Other; optimistic saves with "Not saved · Retry"; each student's own days (dated, from today); seats left per day (busiest day); "Tell absent parents" — one WhatsApp chat per parent.
**Test:** mark 8/9 present in ≤ 3 taps; "Mon only" student not listed on a Wednesday; public page "1 seat left" when Mon = 9 of 10.
**Decisions (5 Dec 2026, Aditya):** host bar Today · Your page · More (More = Profile), the app opens on Today in host view; the first tap on an unmarked row = Absent, All present fills the rest; when batch days change, students who had all old days get the new day, custom days keep theirs; a newly added day that goes over capacity asks first (like S5).

## S6b · Parent side of attendance
**Status:** ✅ PASS 1–20 (Aditya, 10 Dec 2026), merged to `main` (8d4efc8).
**Decisions (10 Dec 2026, Aditya — Q1–Q4 all a):** All present marks children with an Absent / On leave notice Absent with the parent's reason (Running late = present) · make-ups from the same class only, any date in the 30-day window, Present + "Make-up" label, ask first when over the day's seats, public seats never change · no "late" attendance status · the Undo message sits at the bottom on Mark attendance only. With the go: "Seen" is set from the phone only once the list is on screen (never on server render or prefetch); "This month" counts marked days only, with "N not marked yet" shown apart.
**In:** parent "Running late · Absent today · On leave from–to" one-tap notices → host inbox on Today; parent's attendance view; make-ups (a one-off swap marked on the day they came); parent sends an absence reason. Push to parents moves to **S8** (with messages).
**Test:** parent taps "Absent today" → host sees it on Today.
**Carry-over from S6a test (Aditya, 10 Dec, pick 1a):** on Mark attendance the Undo message sits at the bottom, just above the two buttons; other screens keep top-centre.
**Added by Aditya (4 Dec, S5 test) — still to build here:** a one-off swap (booked Tue, came Mon instead — a make-up) can be marked on the day they came. Absent with a reason: the parent can send it. (Each student's own days and seats per day were built in S6a.)

## S6c · Several pages per login
**Status:** 🔨 built (10 Dec 2026, branch `seg/s6c`) — phone test in STATE.md (13 steps). Aditya (10 Dec, late): build S6c → S6d → S7 one after another; phone tests later, one fix round per segment; each merges only after his PASS.
**Decisions (Aditya, 10 Dec):** split — the class-time changes moved to **S6d**; up to **3 pages per login**; joining date: moving it later than a saved attendance mark is **blocked** (saved marks are never hidden or lost); Your page order: status → Edit your page + Batches and students → one small Share row → opens in the last 7 days (small) → help, with a page switcher at the top when there are 2+ pages.
**Claude's calls (S6c):** the chosen page is remembered on the phone (cookie, checked against the owner's pages every time); Today and Mark attendance cover every class page; a never-published draft page with no students can be deleted (frees a slot); the 3-page limit is checked by the database when a page is made (a concierge claim is not blocked).
**Added by Aditya (10 Dec, S6a test, pick 2a):** one login can run several pages (e.g. a class page and a food page); one class page already holds many classes (batches, up to 30). Before S7 so fees are built for several pages once.
**In:** "Make another page" (from Profile / More); a page switcher in host view; Today covers every class page the person runs; every host screen (Your page, batches, attendance, photos, poster, Tell parents) works on the chosen page; the DB already allows several pages per owner (no schema change expected beyond any limit Aditya sets).
**Test:** one login makes a second page → switches between them → Today lists classes from both → each page's public link shows only its own details.
**Added by Aditya (10 Dec, S6b test):** host navigation clean-up — Your page has grown into a long list and it's hard to see where things are changed ("where do I change the timing?"). Regroup host screens so each setting has one obvious home, ≤ 3 taps; ask Aditya which parts confused him before designing. (Class times already moved to batches only in S6b.) Aditya's notes (10 Dec): Your page "looks complicated"; should "Share your page" and "Opens in the last 7 days" sit below "Edit your page"? Claude's proposal to agree in the S6c plan: status → Edit your page + Batches and students → one compact Share row → opens counts (small) → help.
**Moved to S6d (Aditya, 10 Dec):** changing a class's time for particular days.
**Added by Aditya (10 Dec, S6b test) — joining date when adding a student:** a child who joined last week but is added this week should count from the real joining date, so the host can mark the classes already held. Add a "Joined on" date (default today, back to about 60 days, never later than today) to Add student and to the student's screen; Mark attendance for past dates then lists the child from that date, and the parent's history and "This month" follow. The database already stores `enrollment.joined_on` (today by default) and attendance already counts from it, so this is mostly the form, a guarded `roster_add`/edit change and tests. Moving the date later must not hide marks already saved (ask Aditya: block, or keep them).

## S6d · Class time changes (split from S6c, Aditya 10 Dec)
**Status:** 🔨 built (10 Dec 2026, branch `seg/s6d`, on top of `seg/s6c`) — phone test in STATE.md (12 steps).
**Claude's calls (tell Aditya):** one-date changes run today … 60 days ahead and only on the batch's class days; the parent screen lists changes for the next 14 days; the "Tell parents" message goes to a WhatsApp chat she picks (her class group) — no names or numbers in it; weekday times are set inside Edit batch ("Different time on some days?"), one start/end per class day; times on the public page group days by time.
**In (Aditya, 10 Dec, S6b test) — change a class's time for particular days, both kinds:** (a) one date only ("this Thursday at 5 PM instead of 6:30"): Today, Mark attendance, the parent screen and the notice windows follow that date, and parents are told (WhatsApp text + on their class screen); (b) a different time on some weekdays, permanently (Mon–Wed 3:30, Thu–Fri 6:30): each batch day can have its own time, shown everywhere the batch's time is shown, including the public page. Touches attendance, notices and the public page.
**Test:** move one date's class → Today, Mark attendance and the parent screen show the new time for that date only; set Thu–Fri to a different time → every screen (and the public page) shows both times.

## S7 · Fees + UPI + ledger
**Status:** 🔨 built (10 Dec 2026, branch `seg/s7`, on top of `seg/s6d`) — phone test in STATE.md (15 steps).
**Claude's calls (tell Aditya):** dues are made when Fees or the parent's class screen opens (no nightly job); monthly = a full month for anyone active in it (no part-month maths; the host can tap "No fee this month"); per class = fee × classes marked present; one-time = in the joining month; trial students have no due; unpaid dues follow fee / discount / attendance changes, paid ones are frozen; fee by days a week only for monthly batches; Fees covers the chosen page (Your pages switches); the host's UPI ID is shown only to parents of her own students; the WhatsApp reminder goes one parent at a time; 12 months back.
**In:** host UPI ID field with a ₹1 test-pay button to her own UPI ID (moved from S4, Aditya 2 Dec); dues auto-generated per cycle; per-student discount applied and shown only on that parent's dues ("₹1,500 → ₹1,350 · 10% sibling discount"); parent "Pay ₹1,500 to Priya by UPI" (UPI deep link to host VPA) → "I've paid" → host confirms; host "Mark paid" (cash / UPI / other); WhatsApp reminder text; monthly summary StatTiles (collected, pending — computed); export.
**Test:** on Android, Pay opens GPay/PhonePe with amount and note pre-filled → pay ₹1 to yourself → mark "I've paid" → host confirms → ledger shows paid. Mark another as cash.
**Added by Aditya (4 Dec, S5 test):** fee by days a week — the batch can have a fee per plan (e.g. 2 days ₹1,000 · 3 days ₹1,300 · 5 days ₹1,500); each student's days pick their plan, and the per-student discount applies on top.
## S7b · UI/UX polish pass (before the first real hosts)
**Status:** 🔨 built (10 Dec 2026, branch `seg/s7b`, on top of `seg/s7`) — findings list + phone walk in STATE.md (12 steps; 6 "your call" items).
**Claude's calls (tell Aditya):** audited at 320 px (narrower than any real phone) in English and Hindi + Bigger text with worst-case data (`scripts/ui-audit.mjs`, dev only); fixed layout, wording, contrast, tap targets and motion only — no flow passed in S6a/S6b/S7 was changed (6 such ideas listed for Aditya); admin tables stack into cards on a phone but admin stays English-only and desktop-first; bottom-bar labels stay 12 px (DESIGN Micro); top-bar titles keep wrapping (never cut Hindi); Terms/Privacy placeholder text and Home search/feed belong to S12/S9.
**Goal:** every built screen feels smooth, obvious and 2026-grade before real hosts touch it (Aditya, 30 Nov).
**In:** audit first, then fix, across every screen from S1–S7 (sign-in, onboarding, Profile, flat check, host Today, attendance, fees, page, admin): `aangan-ui` §7 + `marketplace-ux-architect` (where compatible) + Emil's skills (`emil-design-eng`, `animate`, `review-animations`, `animation-performance`, `mobile-native`, `break-ui`). Shared pieces first (buttons, sheets, page transitions, toasts, skeletons, empty states) so every screen inherits them; then per-screen fixes. Press feedback, transitions and loading states; worst-case data (long names, Hindi +30 %, Bigger text, 0 / 999 counts); 60 fps on a ₹12k Android; tap targets, safe areas, keyboard behaviour on iPhone.
**Out:** new features. JS budget stays ≤ 170 KB per route.
**Test:** Aditya walks every core flow on the iPhone (and the borrowed Android) and reports anything that feels slow, unclear or clumsy; the findings list is closed before M2.

## S7c · Ready for real hosts (M2 gate)
**Status:** 🔨 built (11 Dec 2026, branch `seg/s7c`, on top of `seg/s7b`) — phone steps L1–L10 in PHONE-TESTS.md; merges after S6c → S6d → S7 → S7b, only after Aditya's PASS.
**Picked by Aditya:** "M2-ready, auto-proceed" (11 Dec 2026, 00:31 IST).
**In:** pilot legal pages `/terms`, `/privacy`, `/contact` (version `pilot-1`: summary EN/HI + full English text from `content/legal/pilot-1/`), consent version `pilot-1`, links from consent, Profile ("Terms, privacy & complaints"), Help and the public page footer; encrypted, restore-tested database backups (`db-backup.yml`); `docs/PILOT.md` (M2 runbook); `docs/legal/CHANGES-pilot-1.md` and `LAWYER-CHECKS.md`.
**Out:** S8; deletion/export/withdrawal screens, re-accept screen, Report button (S12); in-app Host Agreement (S11/S12); a separate preview database (Aditya's decision); restoring into Production; the optional complaint alert email (P4, not built).
**Claude's calls (tell Aditya):** draft-1 accounts are not asked again; the page date is 11 Dec and moves to the merge day if later; the WhatsApp number on /contact is the help button's number, shown as text; no PostHog event for legal pages (the pages are server-only, so it wasn't trivial).

## S7d · Round 2 of the 11 Dec walk
**Status:** 🔨 built (11 Dec 2026, branch `seg/s7d`, on top of `seg/s7c`) — phone steps X1–X12 in PHONE-TESTS.md; merges last, after S7c, only after Aditya's PASS.
**Picked by Aditya:** "Round 2 as S7d before M2" (11 Dec 2026), from his phone-walk suggestions.
**In:** Close this page (off Aangan, batches end, invites stop, Open again within 90 days, nightly delete after); one Save on the student sheet (all-or-nothing, Discard changes?); host bar (Today · Your page · More) on every host screen except the five task screens with their own pinned buttons.
**Out:** notifications corner for parents and the "Yes, that's us" card (S8); logo and Help order (kept as they are).

**→ MILESTONE M2: put 1–3 real hosts on it for two weeks before S8.** Runbook: `docs/PILOT.md`.

## S8 · Messages + WhatsApp bridge
**In:** push notifications (moved from S6, 5 Dec: e.g. "Aarav marked present, 4:32 PM" to an installed parent app); Message tile: templates (cancel, reschedule, holiday, fee reminder, custom), recipients (batch / selected / one), in-app delivery + **Share to WhatsApp** + Copy; parents not on the app get a pre-filled chat from the host's WhatsApp, one by one; session cancel/reschedule notifies everyone.
**Test:** cancel Wednesday's batch → app parents get push → for 2 non-app parents, two taps each opens WhatsApp with the message ready.

### S8 · as built (11 Dec 2026, branch `seg/s8`)
**Status:** 🔨 built, PR open, not merged — phone steps S8-1 … S8-8 in STATE.md, run after S10 and before any real host (Aditya, 11 Dec).
**Picked by Aditya:** "build S8 now and continue to S10 before M2"; all recommended defaults (11 Dec, 18:58 IST).
**In:** phone alerts (one Alerts switch per person: top of /updates for parents, More → Phone alerts for hosts; no permission prompt on first open; iPhone needs Add to Home Screen first) — "{child} marked present · {class} · {time}" once a day, a same-day "Update: … marked absent", host messages (first 120 characters), and for the host "{child} · {kind} · {class}" when a parent sends a note; origin guard (a preview never pushes to a Production phone); the parents' updates corner `/updates` (90 days, unread dot, bell on Home and My activities); the "Yes, that's us" card (match-only on the confirmed mobile); the Message tile `/host/message` (Class cancelled · Time changed · Holiday · Custom → Whole class · Some · One → editable text ≤ 500 → Send: "Sent in the app to N parents", one Send on WhatsApp row per parent who isn't on Aangan, Share to WhatsApp + Copy; 20 a day); Cancel one day and Holiday (≤ 30 days, one batch or All my classes): Today, Mark attendance, the parent's buttons and the parent's class screen follow; undo = Remove under "Coming up"; after a save, Message step 2 opens with the text filled (replaces S6d's Tell parents card); nightly purge; preview clean-up button counts message rows.
**Out:** Fee chip (fee kind reserved; reminders stay on Fees) · quiet hours · per-kind alert settings · "picked up" alerts · make-up offers on cancel · two-way chat · WhatsApp Business API / SMS / email alerts · group sends with numbers · anything on the public page.
**Claude's calls (tell Aditya):** see STATE.md → S8 → Decisions I made.

## S9 · Resident discovery
**In:** Resident Home (S-08): search with **voice (bolo)** and zero-click state (recent + "what neighbours are asking for" from real demand counts), demand box, 3 big chips, catalog buckets, feed sorted tower → society; quick filters (age band, day, time, price, open seats) + single-scroll filter sheet with live count; ListingCard with computed counts and "children from your tower"; saved; empty states per DESIGN.md §7; "Trending this week" only once ≥ 4 live listings in a category (else hidden); **ideas library**: business ideas (what it is, what you need, how to start, real permissions) and **playdate / event kits** (what to buy, timeline, run-of-show, group size, safety notes) with a "Host this" button that pre-fills a draft listing — content admin-editable, every permissions card carries the disclaimer; events listed as plain listings with "Ask on WhatsApp" (**no RSVP in V1**).
**Test:** search "swimming" (nothing) → "Tell us what you need" → admin demand view shows it → filter 5–7 + weekday → "Show 3 classes".
**As built (12 Dec 2026, PR #7):** Part 0 · CI: full phone suite on pull requests only; a push runs checks + `@smoke` e2e (~4 min). Part A · Home = search (EN/HI synonyms, mic feature-detected and loaded on tap, device-only recent searches) → "What are you looking for?" (signed in, 5 a day, text scrubbed of phone numbers, emails, flats and residents' names before storage, raw text only in `/admin/demand`, public terms only when ≥ 2 people asked in 90 days) → Learn & Play · Food · Services & Made at home → feed (own tower → clubhouse → society, newest first; no ranking). Learn & Play buckets (only with a live page); quick filters + one sheet with a live count, shown only from 6 live pages; "N children from your tower" only at **≥ 3** (Aditya, 12 Dec), own tower, signed in; Save heart (no JS) + `/saved` ("No longer taking students"); empty states with Tell us + Invite; events "Ask on WhatsApp". Part B · `/ideas` (6 business ideas + 4 kits, seeded as drafts, published by an admin in `/admin/ideas`; permissions card quotes the Terms word for word + the §5 disclaimer; "Host this" pre-fills a draft page), entry = Profile row; Trending this week inside a chip (≥ 4 live pages in the category, ≤ 3 pages whose saves + new students grew over last week, no numbers).
**Scope note (Aditya, 12 Dec 2026):** the ideas library, kits and Trending were pulled from PRD §5c's V1.1 into V1.0 ("Full S9").
**Out (as built):** ratings and reviews · RSVP / interested-going-paid · Most loved · trials (S10) · food menus and ordering (S11) · Discover Yourself · host demand dashboard · RWA demand summary · maps · AI or external search · push alerts about listings · any change to the host side.
**Claude's calls (tell Aditya):** see STATE.md → S9 → Decisions I made.

## S9b · Speed + mode switch (fix segment)
**In:** the bottom bar follows the Host/Resident switch at once, both directions, no page reload (`revalidatePath("/", "layout")` in the switch; mode stays in `profile.last_mode`, so it survives closing the app); route guards (host daily screens → Home in resident view; Saved / My activities → Today in host view; Back can't bring the old bar back); speed from measured causes only: database lookups started together instead of in waves (Home, Saved, Profile), per-tab skeletons (Home, Saved, My activities, Profile, Today); a request-timing tracer (off on Production) + `scripts/perf/` (measure, taps); the demand box line "Please don't add children's names or flat numbers." (EN/HI). Mode-switch flow: Profile (resident) or More → Profile (host) → "Switch to resident view" / "Switch to host view" → one tap → the new bar and home screen.
**Test:** Profile → Switch to resident view → resident bar at once; switch back → host bar, Today; close and reopen → same mode; tap through the tabs → each tap answers at once.
**Out:** new features · S10 · redesign · moving the switch or adding a nav item · changing the 3-tile Today · another hosting or database provider · paid or region changes (ASK items) · client caching (`staleTimes`) · trimming the words sent on full loads.
**Claude's calls (tell Aditya):** see STATE.md → S9b → Decisions I made.

## S9c · UX simplify (fix segment)
**In:** only remove, merge, move, reorder and re-word existing screens for hosts and parents who aren't tech-savvy (Hindi + Bigger text users), from Aditya's two iPhone recordings (12 Dec 2026, audit IDs A-, V-, H-, P-, E-, M-, Y-, C-, X- in `docs/plans/S9c-ux-simplify.md`). Plus Vercel Speed Insights (route patterns only; off on Today, Mark attendance, Fees and Message until S9d).
**New Home order:** greeting → one search (keyboard Search key submits) → "Showing …" line (what the feed shows) → one row of small chips Learn & Play · Food · Services & Made at home → compact cards. No results → "Didn't find it?" + one button that sends the searched words as a demand. Empty category → one button + Invite link + "Start one yourself: ideas and kits". Need help? sheet (WhatsApp · Email). Quiet install card, once.
**New Profile order:** you (name, ✓ Flat confirmed, Edit profile) → Switch to host/resident view → Your page card (Switch page · Make another inside) or Ideas card → Tower row → Bigger text → Settings › (alerts, Face ID, admin, welcome screens) → Help, complaints & terms › → Need help?
**Test:** one search box on Home; "karate" → "Didn't find it?" → send; Profile fits ~1.5 screens; Mark attendance with everyone listed opens no empty sheet; remove-from-class only on the class page, with a confirm.
**Out:** new features · S10 · colours, fonts, illustrations, motion redesign (V2 polish) · moving the mode switch or a new nav tab · deleting Production data · admin console cleanup (V1.1) · paid tools · photo count pill and one-off classes (need data changes).
**Claude's calls (tell Aditya):** see STATE.md → S9c → Decisions I made.

## S9d · Bundle diet (fix segment)
**In:** measure first (`@next/bundle-analyzer` dev-only + `scripts/perf/bundle-report.mjs`, report in `docs/plans/S9d-bundle-diet.md`); then, per Aditya's custom plan (12 Dec 2026): PostHog slim build (same library, same events); offline page gets its words from the server instead of bundling both dictionaries; preload on intent (Undo bar code on the first touch of Mark attendance; sheets when their button is pressed, then mounted closed so the first open is instant; +25 bytes on Mark attendance); Speed Insights on every screen (route patterns only, loads after the page appears); `docs/PRODUCT.md` (flows + screen inventory).
**Test:** sign in by SMS and Face ID as before; Mark attendance: tap → Undo bar at once → Undo; "Add a child from another day" and the date sheet open at once, first time too; airplane mode as before; Hindi + Bigger text look the same.
**Out:** any visible change · next-intl message precompile (measured −5 KB per route, skipped by Aditya) · per-screen dictionaries · library swaps · Supabase / Firebase / i18n replacement · leaving webpack or Serwist · paid tools · S10. The Q1 budget rule was adopted by Aditya on 13 Dec 2026 with the defaults (see Performance budget, top of this file).
**Claude's calls (tell Aditya):** see STATE.md → S9d → Decisions I made.

### Pre-M2 audit list
- Sentry error tracking: free plan, server-side errors first (0 KB client), Session Replay OFF, scrub phones/names/child data before send, Privacy page + LEGAL.md line. Enable before the first real M2 host.

## S10 · Free trials + parental consent (as built, 13 Dec 2026)
**In (as built):** host switch "Free first class" (off by default) + optional "What to bring" note (no phone/flat) · class page CTA "Book free trial · Thu 4:30 PM" + "Free trial · no payment now" + quiet "Or WhatsApp {host}" · trial sheet: class, one of the next 3 open days in 14 days, child first name + age band (or "For you" on adult classes), **consent box `child-1`** (logged as consent purpose `child_data`) · confirmed mobile required (same add-mobile screen as /join) · limits: 3 open, 10 a day, one per child per page, 30 days after a decline · host Today card "Trial requests (N)" above the 3 tiles (never a 4th tile), only while something waits · /host/trials: Accept / Decline, then after the class Enrol / Not this time (Enrol anyway when full) · parent sees host tower + flat + note from Accept to 7 days after the class · My activities "Trials" list, /updates answers, phone alerts (no flat in alerts) · consent box on /join and "Yes, that's us" (v2 functions) + one-time "Please confirm what we keep about {child}" card for parents linked before S10 ("Not now" logged, deletes nothing) · nightly settle + retention (names wiped on close, rows deleted after 400 days) · feed photo pill "1/N" · admin code hint.
**Test:** S10-1 … S10-12 (`tests/e2e/s10-trials.spec.ts`) + S10-M1 … M5 (`docs/PHONE-TESTS.md` › W10).
**Out:** payments for trials · reminders · trial reviews · S10-10 "Extra class today" (moved to S10b) · revoking the old (v1) consent-less roster functions (after Production runs S10 code).
**Claude's calls (tell Aditya):** see STATE.md → S10 → Decisions I made; plan `docs/plans/S10-trials.md`.

## S10b · Extra class today (one-off class)
**In:** on Today, "Extra class today" replaces "Add a class today": a one-off class on a date (not a weekly batch), shown on Today, Mark attendance and the parent's class page for that day only. Revoke the v1 roster functions once Production runs S10.
**Test:** S10-10 (moved here from S10), now S10b-1 … S10b-8 (`docs/PHONE-TESTS-MAP.md`).
**As built (13 Dec 2026):** new table `batch_extra_session` (one date, 0–14 days ahead, IST); "Extra class today" page `/host/today/extra` (batch → day → time → Save → Message step 2 prefilled) with a quiet "Add {day} every week instead" link to the old S9c path; the extra date shows on Today, Mark attendance (server-rendered line, date picker unchanged), the parent's class page and My activities; never on the public page, the feed or trial slots. Everyone active is expected; no S8 "absent" alert on an extra date (Aditya, Q3). Undo = Message → Class cancelled on that date. v1 `roster_invite_accept` / `roster_match_answer` revoked (REVOKE, no DROP).

## S10c · Fixes from Aditya's 13 Dec phone test (fix segment)
**In:** a page's tower follows the host's confirmed flat (+ one-tap tower card) · ← fixes (Message → Cancel/Change time; public class page when signed in) · "Not marked" in Mark attendance · "Send me a test alert" + "another account" line · the 13 Dec alert failure (Part G) · mic visible states + second-use fix · "WhatsApp {host}" on the accepted trial · Hindi gaps · admin demand delete · complete audit filter · custom-domain plan.
**Test:** S10c-1 … S10c-11 (`docs/PHONE-TESTS-MAP.md`); real phones S10c-M1 … M5 (`docs/PHONE-TESTS.md` › W12).
**As built (13 Dec 2026):** 3 additive migrations (tower guard trigger + `host_page_location_fix`; push check: a present alert is only used up when the parent can receive it, refusals counted with the push service's status, test-alert functions; `admin_demand_delete`). **Part F (age range per batch) moved to S10d**: refusing a trial outside the range changes the S10 rule ("Book anyway?") and needs Aditya's call; the ready design is in `docs/plans/S10c-fixes.md`.

**Order after S10c (Aditya, 13 Dec, middle path):** S10d host home "two taps" (+ age range per batch) → S10e resident pass + V2 polish → S11a food → S11b services → S13a host helpers → RLS clean-up → S12 → full phone test → audit → launch. *(Superseded 16 Dec: V2 polish moved after S13a, see S10e.)*

## S10d · Host home "two taps" (+ age range per batch from S10c)
**In:** host home "two taps" redesign, "Your classes" list, extra class from anywhere + same-day second session, bottom bar always visible, Host/Parent mode pill, current-page highlight + Close from Your page, Advanced-features switch; age range per batch (design in `docs/plans/S10c-fixes.md` › Part F; decided 14 Dec 2026: outside the range keeps the "Book anyway?" warning, never a refusal).
**As built (14 Dec 2026):** 3 additive migrations (`profile_feature` + `features_mine` / `feature_set`; `batch.age_band_to`; extra class ≤ 60 days). Advanced hides Discounts, per-class / one-time fee types and the Poster (Aditya's Q3). **Not built:** a second session on a class day (would need two unique constraints dropped). Plan: `docs/plans/S10d-host-home.md`.

## S10e · Resident pass + loose ends
**In:** resident-side pass (weekly tasks ≤ 2 taps from Home, monthly ≤ 3), lean copy, 8 s "Taking longer than usual · Try again", how speed is measured, Undo toast offset, one alerts row, Hindi leftovers, iPhone Safari Home Screen hint. V2 visual polish is planned only (`docs/plans/V2-polish.md`).
**Order (Aditya, 16 Dec 2026):** S10e → S11a → S11b → S13a → **V2 polish** → RLS clean-up → S12 → full phone test → audit → launch. V2 polish comes after S13a so every screen (food and services included) is polished once.
**As built (16 Dec 2026):** plan `docs/plans/S10e-resident-pass.md`. No database change.

## V2 polish (after S13a)
**In:** colour, type and motion per screen, from `docs/plans/V2-polish.md` (EXISTS / WEAKER / NEW). Expected cost ₹0.
**V2a as built (18 Dec 2026, branch `claude/happy-cray-xv4qxi`; Aditya "Go with defaults"):** Part 0: host bar never returns under a finger (fixes the tiffin `@critical` on iPhone; +73 B on host screens), S9c-5 test follows S13a's helpers card. Plan extended (shared pieces first, every screen, ₹0). Shared pieces: `.num-value` (Baloo + tabular figures) on card prices, class-page batch fee and "Came to 15 of 17"; "Free" in `success-ink`; status text `text-success`/`text-warn` → `*-ink` (AA) in ~30 places; time-changed chips and photo "pending" → warn, never Food tint; unread dot → brand violet; trial / leave / absence chips → Chip look (brand-tint); Home category chips in their own tint + ink; `/p` category line in category ink; "No photo yet" hero = category tint + big icon; EmptyState `empty-cat-*` CSS (food screens use Food). Motion (CSS only, +0 KB JS): first-6 feed stagger, trial-sent tick spring, Sent ↔ Undo fade, welcome dots scaleX. Entry: host onboarding uses the category icon set; tiffin invite in Food tint. Mark attendance +0 B in V2a. No database change, no flow change. Host screens screen-by-screen = V2b.

**V2b as built (18 Dec 2026, branch `claude/loving-thompson-4ztwq1`; Aditya "Go with defaults" for Q1–Q5):** `text-body-strong` gets its CSS rule (~100 texts become semi-bold as meant); hand-made chips on host forms (When, Host states, Message, Add students, Student sheet, Time change, Batch form, Trial setting, Extra class, food orders day pills) and the tiffin plan days → Chip look (same inputs, test ids and names); catalogue list / jobs / payments / share empty states in the Services or Made tint; **one "Unpaid"** (How it's going reads what Payments lists, last 30 days; e2e `@critical` compares Today tile, Payments and How it's going); counts under the Today tiles, batch fees, food / job / payment totals in Baloo (`.num-value`); Fees "Paid" chip springs only right after the tap; "You're on this page" balanced. Mark attendance counts left in Mukta (Q4: Baloo would add JS). No database change, no flow change. Plan rows: `docs/plans/V2-polish.md` › "V2b as built".

## S13a · Host helpers
**In:** same UPI across pages, insights, price helper.
**As built (17 Dec 2026, branch `seg/s13a`; Aditya "Defaults go" for Q1–Q5: no AI · "How it's going" on Your page + More · per-type cards · no Advanced switch · session drafts 8 tips):** one additive migration (`20261226100000_s13a_host_helpers`): `public.host_insights(page, month)` (host-only, definer, owner check, computed on read, nothing stored) and a `growth_tip` table (8 drafts, en + hi; public reads published only; admin publishes / edits through audited functions). Screens: **Same UPI chip** on the Fees, food Payments and catalogue Payments UPI field ("Use the same as {page}", fills only; reads her own pages through `business` RLS); **How it's going** `/host/insights` (≤ 4 cards per page type, base < 5 → count not %, empty → "after your first week", monthly summary card on the 1st–7th with Copy / Share / Excel, one tip); **Tips** `/host/tips` + More rows; **Help me set a price** sheet next to batch fee, menu item and catalogue item price (on-tap chunk, arithmetic only, no preset numbers); **Create with AI** prompts on the Poster screen (poster, WhatsApp status, Instagram; tower, never flat; copy only); admin `/admin/tips`. Host home (Today) keeps its 3 tiles; the link sits on Your page. pgTAP `s13a_host_helpers` (63) + e2e `s13a-helpers.spec.ts` (`@critical` for UPI, insights privacy, prompts).

## RLS clean-up
**In:** review every table's policies and grants before S12.

## S11 · Food bridge + services + made-at-home
(Split into **S11a · Food** and **S11b · Services + made-at-home**, middle path, 13 Dec.)
**In:** menu items (veg/egg mark, mandatory allergens, shelf note, max qty → "8 left"/"Sold out"); guided FSSAI registration guide (step by step, with the link to the official FoSCoS portal https://foscos.fssai.gov.in, shown from the draft food listing to sellers without a number); FSSAI no. entry → admin check → chip "FSSAI reg. no. on file"; **Food Seller Declaration** (Host Agreement §7A): every line ticked before publish, logged with wording version and time; **Order on WhatsApp** pre-filled message; custom order request; seller order log → daily prep list; tiffin roster with skip/pause notices; mark ready/collected/paid; services and made-at-home catalogue + "Request on WhatsApp"; food exclusions enforced (no meat/fish/infant food category).
**Test:** a food page without FSSAI stays draft → add number → admin approves → resident taps Order → WhatsApp opens with items and pickup slot → seller logs it → prep list sums correctly.
**Gate:** a food listing goes live when its FSSAI number is checked and the declaration is accepted.
**S11a as built (16 Dec 2026), PR 1 = Part 0 + A–E:** plan `docs/plans/S11a-food.md`. Menu (veg/egg mark, allergens required, shelf note, max per day → "N left" / "Sold out", on/off); FSSAI guide (6 steps, FoSCoS link) + 14-digit number → admin queue (Approve / Reject with reason, audit_log) → chip "FSSAI reg. no. on file" with the number; Food Seller Declaration `food-1` (6 ticks, logged); publish gate in SQL; Food Today tiles Log orders · Payments · Message; order log (≤ 3 taps) → prep list → Ready / Collected / Paid → Payments (30 days, UPI ask) → Excel; resident Order on WhatsApp (items, total, pickup, tower + flat), custom order, Order again (this phone only). Orders deleted 180 days after pickup. **Part F (tiffin, follow a kitchen, drops) = PR 2, next session.**

**S11a as built (Part F, 16 Dec 2026), PR 2:** empty-menu publish block (checklist row + `business_publish()`; a live page's last item off → stays live, "Menu coming soon"). Follow a kitchen (page + Profile; seller sees a count only; ≤ 1 alert per kitchen per follower per day via `push_log`, alerts consent on only). Festive / weekly menu = small `menu_drop` table + `menu_item.drop_id` (draft keeps items off; publish alerts followers; "order by" closes ordering for residents only; nightly job switches items off after "drop ends"). Tiffin roster: `tiffin_plan`, `tiffin_subscriber`, `tiffin_due`, `tiffin_notice`; one-time invite link `/tiffin/<link>`; skip / pause from the resident (My activities) or the seller; prep list counts; dues in Payments (manual mark paid, no reminders). Entry points on Your page (host home keeps its 3 tiles). pgTAP 99 + e2e `s11a-f-extras` (`@critical`).

**S11b as built (17 Dec 2026):** one additive migration (`20261225100000_s11b_services`). One `catalog_item` table (kind service | made; made: N in stock **or** made to order · ready in N days; one optional already-reviewed page photo), `business.serves_at` (my home / your home) and `business.away_until` (read-time, no cron), one job / order log `catalog_job` + `_line` for both (separate from `food_order`; stock goes down only when the host logs). Server no-go list (whole words) on service + made pages; made pages refuse food words. Publish gate: ≥ 1 item on (checklist + `business_publish()`); pages already live with no items stay live ("Ask {host} on WhatsApp"). Resident Request / Order on WhatsApp sheet (nothing stored). Today tiles Log jobs / orders · Payments · Share my page; Excel; 180-day purge in the nightly route. Privacy: Alerts paragraph corrected + one job-log line (`pilot-1` kept). **Workshops and camps moved to S13d (Events + RSVP)** (Aditya, 17 Dec). pgTAP 80 + e2e `s11b-services` (`@critical`, both phones).

## S12 · Launch hardening
**In:** data export + account deletion + one-tap consent withdrawal (child record deleted); scheduled retention jobs (Legal Pack table); monthly **RWA PDF report** (types, timings, counts — no flats, fees or names); report-a-listing on every page with child-safety auto-pause; Hindi quality pass; low-end Android speed pass; security review by a separate review agent (RLS, storage, admin); legal pages plugged in (Terms, Privacy, Host Agreement, Grievance, Disclaimer) with versioned acceptance.
**Test:** withdraw consent → child gone; export my data → file arrives; every screen reads well in Hindi; feed < 2 s on the borrowed Android on 4G.
**→ MILESTONE M4: V1.0 opens to residents.**

---

## V1.1 (after V1.0 is live)
Progress levels · mini CRM + campaigns · RSVP for events (interested / going / paid) · competitions · ratings (attendance-gated, ≥ 5 to show average) · "Most loved" badge · Discover Yourself · clubhouse requests · insights cards · host health board (admin) · WhatsApp utility alerts · dark mode · class photos with per-child consent · custom domain (passkeys then re-created) · WhatsApp login codes (Meta authentication template), offered next to SMS.
