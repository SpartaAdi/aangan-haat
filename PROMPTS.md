# Prompts to paste into Claude Code

## One-time: S1 kickoff (paste in a new Claude Code session, inside the empty repo folder that contains this kit)

```
You are building Aangan Haat. Read CLAUDE.md, then docs/STATE.md, docs/SEGMENTS.md (S1 only), docs/ARCHITECTURE.md and docs/DESIGN.md. Load the aangan-ui skill.

Run segment S1 · Foundation + design system.

- Start in plan mode: show me the plan in plain English (max 12 bullets) and the list of accounts/keys you'll need from me, in order. Then proceed.
- Ask me for one account or key at a time, with exact click-by-click steps. Wait for me before continuing.
- Use pnpm. Pin versions you install in package.json.
- Build the /dev/ui gallery so I can see every component and colour on my phone.
- When done: run lint, typecheck, unit and Playwright tests, run the aangan-ui §7 self-audit, deploy a Vercel preview, update docs/STATE.md, and give me the report in the format CLAUDE.md requires.
```

## Every later segment (replace S2 with the segment id)

```
Read CLAUDE.md and docs/STATE.md. Run segment S2 from docs/SEGMENTS.md — nothing beyond it. Plan mode first. Ask for any account/key one at a time with click-by-click steps. Finish with tests, the aangan-ui self-audit, a preview deploy, STATE.md updated, and the report in the CLAUDE.md format.
```

## When a test fails (paste my report under it)

```
Aditya tested S2 on his phone. Results below. Use systematic debugging: reproduce with a Playwright test first, then fix, then show me the re-test steps. Do not change anything outside S2.

<paste PASS/FAIL list and screenshots here>
```

## UI review of a finished segment

```
Run the aangan-ui skill in review mode (audit-only) on the screens changed in this segment. Then, if installed, run /marketplace-ux-architect --audit-only on the same files. Where the two disagree, aangan-ui wins. List CRITICAL/HIGH/MEDIUM with file:line. Don't refactor until I say "fix".
```

## S5 · Batches + roster (classes) — the brief as run (3 Dec 2026, PASS 4 Dec)

```
# S5 · Batches + roster (classes) — Aangan Haat

You are continuing Aangan Haat (repo SpartaAdi/aangan-haat). S1–S4b are merged and live.
Work in PLAN MODE first. Do not write code until I approve the plan.

## 0. Read first (source of truth = repo)
CLAUDE.md, docs/STATE.md, docs/SEGMENTS.md (S5), docs/ARCHITECTURE.md (§1 identity/mobile match, §3 schema: batch/student/enrollment, §4 RLS), PROMPTS.md, .claude/skills (use the aangan-ui skill for every screen).
If anything below conflicts with the repo docs, STOP and list the conflict in the plan. Do not pick one silently.

## 1. Goal
A class host can create batches and keep a roster in under 2 minutes on an iPhone. The public page shows only "seats left".

## 2. In scope
**Batches**
- Create/edit/archive a batch with smart defaults: name (suggested from category + days + time, e.g. "Kathak · Mon Wed · 4:30"), day chips, start/end time, age band (chips), capacity, fee amount, fee cycle (monthly | per_session | one_time).
- Follow the "examples to tap, everywhere" rule: every field has example chips.
- Class hosts with no batch see a "Add your first batch" nudge. It never blocks publishing.
- Do NOT add a 4th action to host home. Batches live where the existing IA puts host tools (propose where in the plan).

**Adding students (3 ways)**
1. Paste a list. Parse Indian mobiles in any common form (+91, 0-prefix, spaces, dashes; 10 digits starting 6–9), with an optional name on the same line. Show a preview with valid rows, invalid rows (with the reason) and duplicates (same phone already in this business) before saving.
2. Contact picker: Android Chrome only, using feature detection on `navigator.contacts`. Hidden everywhere else (iOS Safari doesn't support it by default). No UA sniffing.
3. One by one.
- Fields: parent name (required), parent phone (required), child first name (optional), age band (required). Nothing else about the child. No photos.
- New rows get consent_state = host_only. Add a one-line notice on the add screen: "Add only parents who've agreed to join. They'll get a link to confirm."

**Per-student discount** (per SEGMENTS S5)
- Chips 5 / 10 / 15 / 20 % or a custom ₹ amount, plus an optional reason chip ("sibling", "early joiner", custom). Store it on the enrollment (fee_override + reason). It is shown only to the host now. Parent display comes in S7.

**Parent invite**
- "Invite on WhatsApp" opens wa.me with prefilled Hindi/English text and a link.
- The link carries an opaque, unguessable token (hashed at rest, expiring, revocable). It must not reveal anything except the business name and first name of the host before sign-in.
- After sign-in, link the parent's profile to a student row ONLY IF their verified mobile matches parent_phone (ARCHITECTURE §1). Then set consent_state = parent_confirmed.
- On a mismatch, show a friendly message and link nothing.
- A confirmed parent can see their own child's batch(es), and can remove their row ("Remove us from this class") → status left.

**Leaving + retention**
- Enrollment status: trial | active | left, with left_on.
- 90 days after left_on (and no active enrollment remaining for that student in the business): delete parent_phone, parent_name and child_first_name, keeping an anonymous stub so counts survive. Reuse the existing retention mechanism (the one behind the 30-day flat-proof and 60-day concierge deletions). Propose it in the plan. Write an audit_log entry per purge batch (counts only).

**Seats left**
- Computed: capacity − (trial + active). Never stored.
- Public page /p/<code>/<name> shows per batch: name, days, time, age band, fee, and "N seats left" / "Full". This is the only roster-derived public number.
- The host may exceed capacity after a confirm dialog. The public page then shows "Full", never a negative number.

**Excel export**
- Host-only. One .xlsx of their own roster (batch, parent name, phone, child first name, age band, status, joined_on, discount).
- First row: "This file has parents' numbers — don't forward it." (and Hindi).
- Generate it server-side (route handler). The xlsx library must not enter any client bundle (JS budget 170 KB gz per route).
- Each export writes audit_log (actor, business, row count).

## 3. Out of scope
Attendance and parent notices (S6), dues/UPI/ledger (S7), child photos (V1.1), trial requests from parents, RSVP, WhatsApp login codes, Android-device testing (S7b).

## 4. Data + security
- Migrations only through the existing GitHub Action. Show every migration in the plan.
- RLS (ARCHITECTURE §4): student/enrollment are readable/writable by the business owner, and readable by the linked parent for their own rows only. Default deny. Add pgTAP tests for: another host can't read; a parent can't see other students; anon sees only the public view; the public view has no phones/names.
- The public listing view gains batches + seats_left only.
- Server-only Supabase calls for invite redemption.
- Rate-limit invite redemption and paste-import (propose limits).

## 5. i18n + UI
All new strings go into next-intl in English + Hindi (Devanagari) + Hinglish where the brand copy already uses it. Check that Hindi conjuncts render on screens. Follow the aangan-ui skill. Sonner for confirmations, Vaul sheets for add-student.

## 6. Plan must include
Files to touch, migrations, RLS + pgTAP list, the retention-job choice, the bundle-size check per changed route, a feature switch name (if you propose one), and the full test list below mapped to code.

## 7. Test list (I test on iPhone; record PASS/FAIL per line)
1. Create "Kathak · Mon Wed · 4:30", capacity 10, ₹1,500 monthly, using only taps on example chips + one number entry.
2. Paste 6 numbers in mixed formats + 1 invalid + 1 duplicate → preview shows 6 valid, 1 invalid with reason, 1 duplicate → save 6.
3. Public page (logged out) shows "4 seats left". Nothing else about students is visible (also check the page source / network responses).
4. Add a 7th student one by one with child name blank → saved; age band is required.
5. On iPhone, the contact-picker button is NOT shown.
6. Give one student 10% "sibling" → host sees ₹1,500 → ₹1,350.
7. Invite on WhatsApp → open the link on the test number (+91 99999 00011) where that number is on the roster → links + shows "parent confirmed". The same link opened by a non-matching number → links nothing.
8. Parent taps "Remove us" → status left; seats left goes up by 1.
9. Over-capacity add → confirm dialog → public shows "Full".
10. Export → opens in Excel/Google Sheets with the warning line first; audit_log has the entry.
11. Retention: run the purge with a back-dated left_on (test-only path) → personal fields gone, counts unchanged.
12. pgTAP suite green; bundle budget green on every changed route; Hindi screens render correctly.

## 8. Process
- Branch + preview deploy. Tell me the preview URL so I can add it to Firebase Authorized domains + the reCAPTCHA key.
- Merge to main only after I report PASS on the full list. A merge with a switch off needs my explicit OK.
- After merge: update docs/STATE.md, docs/SEGMENTS.md (S5 done + the 6 decisions), docs/ARCHITECTURE.md (enrollment.left_on, discount_reason, invite token, retention), and append this prompt to PROMPTS.md.
```


## S6a · Today + attendance (host side) — the brief as run (5 Dec 2026)

Aditya's answers to the plan (5 Dec): "go. 1: (a). 2: recommended, but if a new day goes over capacity, ask first like S5. 3: go. Also, the first tap on an unmarked row marks Absent and "All present" fills the rest."
(1a = host bar Today · Your page · More, More = Profile, the app opens on Today in host view · 2 = students who had all of the batch's old days get a newly added day, custom days keep theirs · 3 = a new `public_page` version in the new migration.)

```
S6a · Today + attendance (host side) — Claude Code prompt
Start a new Claude Code session for this segment. Paste everything below the line.
You are continuing Aangan Haat (repo `SpartaAdi/aangan-haat`, live at aangan-haat.vercel.app). S5 (batches + roster) is merged to `main` at f5d877c.
0. Before you write code

1. Read `docs/STATE.md`, `docs/SEGMENTS.md`, `docs/ARCHITECTURE.md`, `DESIGN.md` and the S5 entry in `PROMPTS.md`. Follow their conventions (adapters with fakes, `notify()` toasts, lazy sheets, migrations only through the "Database migrations" Action, never edit a pushed migration).
2. Branch `seg/s6a` from `main`.
3. Reply with a short plan (tables, routes, files you'll touch, test list) and wait for my OK before building.

1. Goal
A host opens the app at class time, lands on Today, and marks a batch's attendance in 3 taps or fewer for a normal day (8 of 9 present). Each student can come on only some of the batch's days. Seats left are counted per day.
This segment is host-only. Parent notices, the parent's attendance view, make-ups and phone notifications are out (S6b / S8).
2. In scope
2.1 Today screen (S-07) — the host home

* Shown to any signed-in host whose page is a class page. Hosts of other page types keep what they have now.
* 3 big tiles, in this order: Mark attendance · Fees · Message. Fees and Message show the label "Coming next", look disabled, and can't be tapped. No 4th tile. Everything else stays under More / Your page.
* Below the tiles: today's batches (IST), each with its time and status: "Not marked" or "Marked · 8 of 9". Tapping one opens Mark attendance for it.
* No batches today → "No classes today", plus a "Mark another day" link.
* Hindi for every string.

2.2 Mark attendance (S-10) — a full screen, not a sheet

* Which batch opens: the batch running now (from 30 min before start until 60 min after end, IST). Otherwise the next batch today, otherwise the last batch today, otherwise a batch picker. The batch name at the top can be tapped to switch.
* Date: today by default. A date switcher goes back up to 30 days. No future dates.
* Who is listed: the students expected that day. That means enrolment `active` or `trial`, `joined_on` on or before the date, not left before the date, and the weekday is one of that student's days on that date (see 2.3). Each row shows the child's first name, or the parent's name when there is no child name, plus the age group. Sort by name.
* Marking:
   * A big "All present" button marks every unmarked row present.
   * Tapping a row toggles Present ↔ Absent. Rows show a clear state (colour + icon + word, not colour alone).
   * Target: 8 of 9 present = All present → tap the 1 absent child. That's 2 taps, and each tap saves itself (no Save button).
   * Undo: a toast with "Undo" for 5 s after every change, including "All present".
   * A header counter: "8 present · 1 absent · 0 not marked".
* Absent reason (host): an absent row shows an inline chip row Sick · Travel · Other (optional, single choice, tap again to clear). No free-text box. No sheet.
* Past days: the host can change any mark within the 30-day window. Changed marks keep `marked_by` / `marked_at` up to date.
* Saving is optimistic. On a network error, show the row as "Not saved · Retry" and never lose the tap silently. A full offline queue is not needed.

2.3 Each student's own days

* In the student's detail (from S5), add Days: chips limited to the batch's days. The default is all of the batch's days. Must have at least 1.
* Saving writes a new row effective from today (IST). Past days keep the pattern that was in force then. Show the line: "Applies from today. Past attendance doesn't change."
* The student row in the roster shows the days when they differ from the batch, e.g. "Mon only".

2.4 Seats left, counted per day

* For each of the batch's days, count the `active` + `trial` students whose current days include it. The busiest day decides: seats left = capacity − max(day counts), shown as "N seats left" or "Full", never negative.
* Update the public listing's seats-left function to use this. The public page still gets numbers only: no names, phones, children or day-by-day lists in anything the browser downloads. All S5 seats tests must still pass, plus new ones for per-day counting.
* The host's add-students seats counter (S5) uses the same rule.

2.5 WhatsApp backup for absentees

* After any absent is marked, show "Tell absent parents (2)" on the attendance screen. It opens a full-screen list of absent children. Each has a WhatsApp button that opens a chat with that one parent with this message ready:
   * EN: "Namaste {parent first name}, {child or 'your child'} wasn't at {batch name} today ({d MMM}). All OK? — {host first name}"
   * HI: a natural Hindi equivalent (add to the i18n files).
* Never a batch/group share, never a list of names in one message, never the reason in the message.
* Use a plain link to the WhatsApp URL built by `MessagingAdapter.waLink()`. Don't refresh or navigate the app just before opening WhatsApp (S5 lesson: it breaks the hand-off on iPhone).
* A row shows "Opened ✓" after its button is tapped (stored on this device only).

3. Data (one new migration)

* `attendance(id, batch_id, enrollment_id, student_id, session_date date, status[present|absent], absent_reason[sick|travel|other] null, marked_by, marked_at)`. Unique `(enrollment_id, session_date)`. A check rule: a reason is only allowed when status = absent. Leave room for S6b to add `late|leave` and `is_makeup`, but don't add them now.
* `enrollment_days(id, enrollment_id, days smallint[], effective_from date)`. Unique `(enrollment_id, effective_from)`. Days must be a non-empty subset of the batch's days (enforced in the DB). Backfill one row per existing enrolment = batch days, effective from `joined_on`.
* Add `enrollment.days` as a view or function giving the current days (S5 summary called it `enrollment.days`). Don't store it twice.
* SQL functions (used by both the app and tests): `expected_students(batch_id, date)` and `seats_left(batch_id)`.
* When a batch's days change: drop any day removed from the batch from each student's days, effective today. If that leaves a student with no days, give them all of the batch's new days and show the host a one-line notice.
* All dates and weekdays are worked out in Asia/Kolkata, never the server's timezone.

4. Privacy and security (child data — non-negotiable)

* RLS on `attendance` and `enrollment_days`. The owning host reads and writes. A linked parent reads only their own child's rows (policy now, UI in S6b). Everyone else gets nothing.
* pgTAP tests, each table: owner host can read/write · another host gets 0 rows and can't write · a parent of a different child in the same batch gets 0 rows · the linked parent reads own rows only and can't write · logged-out gets 0 rows. Also: the public seats function returns a number only.
* The analytics/Sentry scrubber must strip the new fields (child name, attendance status, reason, session date with a student). Add a unit test proving it. No attendance events in PostHog beyond a count-free "attendance_marked" with no ids.
* Retention: in the existing nightly job (03:00 IST), when S5 cleans a leaver after 90 days, also delete that enrolment's `attendance` and `enrollment_days` rows. Extend the preview-only test button to prove it.
* Nothing about attendance appears on the public page, in Open Graph images, in exports (no attendance export this segment), or in `audit_log` beyond who changed what.

5. Performance

* First-load JS ≤ 170 KB gzip on Today and Mark attendance, including everything loaded until idle. Home and Profile must stay ≤ 170 KB (they're at 166 KB, so add nothing to them).
* The "Tell absent parents" screen and the batch/date pickers load only when first opened.
* Mark attendance for a 30-student batch renders in < 1 s on the CI phone profile.

6. Automated tests (CI must be green)

* Unit: expected-students rule (joined later, left earlier, days pattern changed mid-month, trial included); seats per day (busiest day decides, never negative); IST boundary (11:45 PM IST on Monday is still Monday); "running now" batch choice; WhatsApp message text EN/HI; scrubber.
* pgTAP: everything in §4.
* Playwright (both phone sizes, iPhone on WebKit): 8 of 9 present in ≤ 3 taps · undo restores the earlier state · reason chips save and clear · past date edit · student with "Mon only" doesn't appear on Wednesday · public page shows per-day seats with no names in the page or network payloads · WhatsApp link opens with the correct number and text and no page reload happens before it · Fees/Message tiles can't be tapped.
* Run the full suite once at the end. While fixing, re-run only what failed.

7. My phone test (iPhone) — PASS/FAIL each
Setup: on the preview link, sign in as the host with the S5 test page. Create batch "Kathak · Mon Wed Fri · {a time within the next hour}" with 10 seats. Paste 9 test numbers (98100 00001 … 98100 00009) with child names.

1. Open the app → lands on Today with 3 tiles. Fees and Message say "Coming next" and do nothing when tapped.
2. Today lists the Kathak batch as "Not marked".
3. Tap Mark attendance → it opens on Kathak, today's date, 9 children listed.
4. Tap All present, then tap 1 child → header shows "8 present · 1 absent". (3 taps or fewer.)
5. Tap Undo on the toast → that child goes back to present. Mark them absent again.
6. Tap Sick on the absent child → it stays after closing and reopening the screen. Tap Sick again → cleared.
7. Go back to Today → "Marked · 8 of 9".
8. Switch the date to yesterday or an earlier class day → change a mark → reopen → the change is kept. The date switcher won't go to tomorrow.
9. Open one student → set Days to Mon only → the note says "Applies from today". Roster shows "Mon only".
10. On a Wednesday or Friday date, that student isn't listed. On a past Wednesday before today, they still are.
11. Set 2 more students to Mon only. Open the public page logged out (another browser or private tab) → seats left follows the busiest day (Mon = 9 → "1 seat left").
12. Tap Tell absent parents (1) → full screen → WhatsApp opens a chat with that one number, message ready in English. Don't send. Come back → row shows "Opened ✓".
13. Switch to हिं → repeat 12 → Hindi message. All Today/attendance text is Hindi.
14. Turn on airplane mode → tap a child → "Not saved · Retry". Airplane off → Retry → saved.
15. Logged-out public page: view source / share preview shows no child names or days.
16. Preview-only cleanup button: archive a test batch, run the preview → attendance for those leavers is listed for deletion.
17. Home and Profile still load normally (no change in look or speed).

8. Out of scope (don't build)
Parent notices (late / absent / leave) · parent's attendance view · make-ups · phone/push notifications · present-arrival WhatsApp messages · "late" status · attendance export · fees · messages · free-text reasons · batch-group sharing.
9. Done means

* All §6 tests green in CI. Bundle report pasted in the PR.
* `docs/STATE.md` (S6a done, test counts, bundle sizes, lessons), `docs/SEGMENTS.md` (S6 split into S6a/S6b; push moved to S8), `docs/ARCHITECTURE.md` (§3 data model: `attendance` columns, `enrollment_days`, functions; decision log line), and this prompt saved in `PROMPTS.md` under S6a.
* A preview link for my phone test. Don't merge until I report PASS on all 17 steps.
* Remind me which preview address to add to Firebase Authorized domains / reCAPTCHA, and to remove it after merge.
```

## S6b · Parent side of attendance — the brief as run (10 Dec 2026)

Aditya's answer to the plan (10 Dec): "go, with changes: (a) mark notices Seen from the client only, once the list is visible, never during server render or prefetch; (b) \"This month\" counts marked days only, with \"N not marked yet\" shown separately. Also tell me the preview address to add to Firebase."
(Q1–Q4 all (a): All present marks notice children Absent with the parent's reason, late = present · make-ups from the same class only · no "late" status · Undo at the bottom on Mark attendance only.)

```
You are continuing Aangan Haat (repo `SpartaAdi/aangan-haat`, live at aangan-haat.vercel.app). S6a (host attendance) is merged to `main` (b6292a9); the docs on `main` are at 8a23f99 or later.
0. Before you write code

1. Read `docs/STATE.md`, `docs/SEGMENTS.md` (S6b and S6c entries), `docs/ARCHITECTURE.md` (§3 data model, RLS rules 13–14, decision log), `docs/DESIGN.md` and the S6a entry in `PROMPTS.md`. Follow their conventions (adapters with fakes, `notify()` toasts, lazy sheets, writes only through security-definer functions, migrations only through the "Database migrations" Action, never edit a pushed migration).
2. Branch `seg/s6b` from `main`.
3. Measure first: JS until idle and after the first tap on Mark attendance, `/host/today`, `/activities`, Home, Profile on `main`. Put the numbers in your plan.
4. Reply with a short plan (tables, functions, routes, files you'll touch, how you'll keep Mark attendance within budget, test list) and wait for my OK before building.

1. Goal
A linked parent can tell the host "Running late", "Absent today" or "On leave from–to" in one tap, and the host sees it on Today and on that child's row in Mark attendance. The parent can see their own child's attendance and add a reason to an absence. The host can mark a make-up (a child who came on a day that isn't one of their days). The Undo message on Mark attendance moves to the bottom.
Who counts as a linked parent: a parent whose invite is confirmed (`student.parent_profile_id` = them, `consent_state = 'parent_confirmed'`), for an enrolment that is `trial` or `active`. Parents added by the host but not confirmed get nothing new; the host still reaches them by WhatsApp.
Push notifications are out (S8). Several pages per login is out (S6c). Without push, the host sees notices only when she opens the app; §2.2 handles that.
2. In scope
2.1 Parent: class screen with notices (new)

* In My activities, tapping a class (S5 card) opens a class screen: `/activities/<enrolment>`. Shows class name, host first name, the child's days ("Mon Wed"), and below it the attendance list (2.4).
* Up to 3 big buttons at the top, shown only when they apply (all times IST):
   * Running late — only on a day the child is expected, from 2 h before start until the class ends. One tap sends it. No minutes to pick, no text.
   * Absent today — only on a day the child is expected, until the class ends. One tap sends it. Then optional chips Sick · Travel · Other (same as the host's; tap again to clear). No free text.
   * On leave — always shown. Opens a lazy sheet with a From and To date (From = today or later; To ≤ From + 60 days). Shows "Covers N classes" (only the child's own class days count). Optional Sick · Travel · Other.
* After sending: a "Sent to {host first name}" line on the screen with Cancel ("I'm coming after all"). Cancel works until the class ends (late/absent) or, for leave, removes the days not yet passed. Undo toast 5 s too.
* Decided (Aditya, 10 Dec, Q4 a): after sending, also show "Also tell {host first name} on WhatsApp". It opens a chat with the host's number (fetched on tap with the existing `page_contact` rules, never in the page) and a ready message: EN "Namaste {host first name}, {child} will be late for {batch name} today. — {parent first name}" / "…won't come to {batch} today…" / "…is on leave from {d MMM} to {d MMM}…". Never the reason. Hindi versions in the i18n files. Plain link, no app refresh or navigation before it opens (S5 lesson).
* Sending the same kind twice for the same day replaces the first (no duplicates). A parent of two children in the same class sends per child.
* If the host has already marked the child for that day, the notice is still saved and shown to the host; it never changes the mark.

2.2 Host: notices on Today and in Mark attendance

* Today: a "From parents" list between the 3 tiles and today's classes. Not a 4th tile. Shows notices for today and the next 7 days, sorted by class time: "Aarav · Running late · Kathak 5:00 PM", "Riya · Absent today · Sick", "Kabir · On leave 12–15 Dec". Child first name (or parent name / "Number ending 1114", as S6a does). Tapping one opens Mark attendance for that class and date. Nothing → the list isn't shown. Cancelled notices disappear.
* Mark attendance row: a small line under the child's name: "Parent: running late" / "Parent: absent · Sick" / "Parent: on leave". Words + icon, not colour alone.
* Decided (Aditya, 10 Dec, Q1 a): "All present" marks every unmarked row present except children with an Absent today or On leave notice for that date: those are marked Absent with the parent's reason. Running late is marked present. The counter and "Marked · 8 of 9" work as in S6a. The host can still tap any row to change it.
* Decided (Aditya, 10 Dec, Q3 a): no "late" status. Running late is information only; the child is marked present as usual. Don't add `late`/`leave` to `attendance.status`.
* Seen: when the host's Today or Mark attendance shows a notice, set `seen_at`. The parent sees "Seen ✓" next to "Sent". Not a read receipt for anything else.

2.3 Make-ups (host)

* In Mark attendance, below the list: "+ Add a make-up". It opens a lazy picker of children in this class (`active`/`trial`, not already listed for that date). Decided (Aditya, 10 Dec, Q2 a): same class only. Other classes of the host come later.
* Picking a child adds them to that date's list, marked Present, with a "Make-up" label. Tapping cycles Absent/Present like any row; a Remove make-up action deletes it (only that make-up row).
* Seats that day: if expected children + make-ups that date would go over the class's seats, ask first: "Kathak is full on Mon (10 of 10). Add anyway?" No monthly cap.
* Make-ups never change public seats left (that stays capacity − busiest day of the regular pattern) and never change the child's days.
* Show the count: the student sheet and the parent's class screen show "Make-ups this month: 2". The host's Undo / Not saved · Retry rules from S6a apply.
* Make-ups are allowed on any date in the 30-day window (not future), on any weekday, including days the class doesn't run.

2.4 Parent: attendance view (own child only)

* On the class screen (2.1): "This month: 9 of 11 classes · 1 make-up" and a list for the last 90 days, newest first: date, Present / Absent (+ reason) / Not marked / On leave (from a notice) / Make-up. Only the child's own expected days and make-ups appear.
* Parent sends an absence reason: an Absent row with no reason shows Sick · Travel · Other chips. The parent can add or clear their reason within 30 days of the date. If the host set a reason, the parent sees it and can't change it. Store who set the reason (`reason_by` host|parent); the host's row shows "Reason from parent".
* Never show anything about other children: no class totals, no names, no "8 of 9 came".

2.5 Undo message position (Aditya's pick 1a, 10 Dec)

* On Mark attendance only, the Undo message sits at the bottom, just above its two buttons (All present / Tell absent parents), never covering them or the host bar, with the iPhone safe area respected. Every other screen keeps top-centre.
* Use the existing toast library's own options (e.g. a per-toast position, or a second toaster scoped to this screen). Add no new library.

3. Data (one new migration)

* `attendance_notice(id, business_id, batch_id, enrollment_id, student_id, kind[late|absent|leave], date_from date, date_to date, reason[sick|travel|other] null, created_by, created_at, cancelled_at null, seen_at null)`. late/absent: `date_from = date_to`. Leave: ≤ 61 days. Unique on (enrollment_id, kind, date_from) for not-cancelled rows. Reason allowed only for absent/leave.
* `attendance`: add `is_makeup boolean not null default false` and `reason_by text null check (reason_by in ('host','parent'))` (backfill `host` where a reason exists). Keep the existing reason check. Keep unique (enrollment_id, session_date).
* Functions (security definer, `search_path=''`, IST everywhere):
   * Parent: `notice_send(enrollment, kind, from, to, reason)`, `notice_cancel(id)`, `my_attendance(enrollment)` (own child, 90 days, incl. notices and make-up count), `attendance_parent_reason(attendance_id, reason)`. Each checks the caller is the linked parent of that enrolment and the time windows in 2.1/2.4.
   * Host: `notices_for_host(from, to)`, `notice_seen(ids)`, `makeup_add(batch, enrollment, date, confirm_over boolean)`, `makeup_remove(attendance_id)`, and the "All present" rule (extend the S6a save path, don't fork it).
   * Update `expected_students` callers so make-ups appear on their date; `seats_left` (public) unchanged.
* Rate limit: a parent can send at most 20 notices a day.
* Retention: notices are deleted 30 days after `date_to` (nightly 03:00 IST job). The S5/S6a leaver purge also deletes that enrolment's notices. Extend the preview-only test button.

4. Privacy and security (child data — non-negotiable)

* RLS on `attendance_notice`: no direct reads or writes for any API role; only the functions above. A parent reaches only their own linked child's rows; the host only her own business's.
* pgTAP tests: owner host reads notices + adds make-ups · another host gets nothing and can't add a make-up · a parent of a different child in the same class can't send, cancel, read notices, read attendance or set a reason for that child · an unconfirmed (host-only) parent can't send · a parent of a left child can't send · logged-out gets nothing · windows enforced (no late after class end, no leave > 60 days, no reason change after 30 days, can't overwrite a host reason) · make-up over seats is refused without `confirm_over` · public `seats_left` and `public_page` unchanged by make-ups and notices · retention deletes notices.
* Nothing from notices or make-ups on the public page, Open Graph images, exports, or in any WhatsApp message beyond §2.1's text (no reasons). Never flat + name + schedule together anywhere.
* PostHog: `notice_sent` with `kind` only, `makeup_added` with nothing; no ids, no dates, no path. Extend the scrubber (notice kind, reason, dates, `is_makeup`) and its unit test.
* `audit_log`: who changed what (notice sent/cancelled count, make-up added/removed), no reasons.

5. Performance (Mark attendance has no room left)

* Budget stays ≤ 170 KB gzip per route, measured as S6a did: JS until idle and after the first tap (when the toast code loads). Mark attendance is at 160.3 / 170.0 today. Do not raise the budget.
* On Mark attendance: the notice line is plain text in the data you already render; the make-up picker and the over-seats question load only when first opened; the bottom Undo position uses existing code. If the after-tap number still goes over 170.0, free room on that screen first (e.g. move code that isn't needed before the first tap into a lazy chunk) and say what you moved. If you can't fit it, stop and tell me before cutting anything from scope.
* `/host/today` (152.6) and `/activities` stay ≤ 170. Home and Profile: add nothing (≈ 167).
* The parent class screen with 90 days of rows renders in < 1 s on the CI phone profile.

6. Automated tests (CI must be green)

* Unit: notice time windows (2 h before start, class end, IST midnight edge), "Covers N classes" for a leave (own days only), All present with absent/leave/late notices, make-up seat check (expected + make-ups vs seats), month summary counts, WhatsApp texts EN/HI with no reason, scrubber.
* pgTAP: everything in §4. Run on a fresh database (`supabase db reset` first).
* Playwright (both phone sizes, iPhone on WebKit): parent sends Absent today + Sick → host Today shows it → Mark attendance row shows it → All present marks that child Absent · Sick · parent cancels → it disappears from Today · leave 3 days → "Covers N classes" → shown on those dates only · Running late hidden after class end · parent adds a reason to a host absence; can't change a host reason · parent sees only own child, no totals · make-up add → present + label → over-seats question → remove · public page seats unchanged · Undo message at the bottom on Mark attendance (above both buttons, not covering them) and top on Today · "Also tell on WhatsApp" link has the host's number and text, no reload before it · "Seen ✓" after the host opens Today.
* Offline tests use real offline mode (browser offline = airplane mode), not request interception: WebKit ignores interception (S6a lesson).
* With a sheet open, find buttons by test id (Vaul hides the page behind from `getByRole`).
* Scripted edits to `messages/*.json` must never overwrite an existing key; add a check that fails if a key's English text changed unexpectedly.
* Run the full suite once at the end. While fixing, re-run only what failed.

7. My phone test (iPhone) — PASS/FAIL each
Setup: preview link. Host = the S6a test host with the "Kathak" batch (make it run today, starting within the next hour; 10 seats). Parent = +91 99999 00011, confirmed on one Kathak child (re-invite and confirm if needed, as in S5 step 7). Second parent = +91 99999 00022 (not linked to that child). Switch accounts by signing out and in. Tell me the preview address to add to Firebase Authorized domains + the reCAPTCHA key.

1. As 00011 → My activities → tap Kathak → class screen shows the child's days, "Running late", "Absent today", "On leave".
2. Tap Absent today → "Sent to {host}" → tap Sick. Tap Also tell on WhatsApp → WhatsApp opens to the host's number, message ready, no reason in it. Don't send. Come back.
3. Sign in as the host → Today shows "From parents: {child} · Absent today · Sick" between the tiles and the classes. No 4th tile.
4. Tap it → Mark attendance opens on Kathak today; the child's row says "Parent: absent · Sick".
5. Tap All present → everyone present except that child, who is Absent · Sick. Counter matches.
6. Tap any child → the Undo message appears at the bottom, just above the two buttons, not covering them. Undo works. Go to Today and do something with an Undo message there (or any top message) → it's still at the top.
7. Sign in as 00011 → the class screen shows "Seen ✓" next to the notice. Tap Cancel → it's gone. As the host, Today no longer lists it.
8. As 00011 → On leave → From tomorrow, To +7 days → "Covers N classes" matches the child's class days → send. As the host, Today lists "On leave {dates}". Mark attendance on one of those dates (when it comes, or check the row label if the date is within the window you can open) shows "Parent: on leave".
9. As 00011, when the class is over: Running late and Absent today are gone; On leave is still there.
10. As the host, mark another day's class with the child Absent with no reason. As 00011 → that date shows Absent → tap Travel → saved. As the host → row shows "Travel · Reason from parent".
11. As the host, set a reason on a different absence. As 00011 → that reason shows and can't be changed.
12. As 00011 → the list shows only this child: no other names, no "8 of 9". "This month: X of Y classes".
13. As 00022 (not linked) → My activities doesn't show this child; opening 00011's class screen address shows nothing of it.
14. As the host → Mark attendance on a day the child doesn't come → + Add a make-up → pick the child → listed as Present · "Make-up". Student sheet shows "Make-ups this month: 1". As 00011 → shows Make-up and the count.
15. Fill the class to its seats for a day, then add a make-up → "Kathak is full on {day} (10 of 10). Add anyway?" → Yes → added. Remove make-up → gone.
16. Logged out, public page: seats left unchanged by the make-up; no names, notices or reasons in the page or share preview.
17. Airplane mode on (real one) → as the host tap a child → "Not saved · Retry"; airplane off → Retry → saved. As 00011, airplane on → send Absent today → a clear "Not sent · Retry", never a false "Sent".
18. Switch to हिं → the class screen, notices on Today, make-up and the WhatsApp message (step 2) are all Hindi.
19. Preview-only clean-up button → it lists notices for deletion along with the leaver's attendance.
20. Home and Profile look and load as before.

8. Out of scope (don't build)
Push / phone notifications (S8) · several pages per login (S6c) · "late" as an attendance status · free-text notes or reasons · make-ups from another class · linking a make-up to the missed day · monthly make-up cap · attendance export · parent seeing other children or class totals · group/batch WhatsApp shares · fees and messages tiles (still "Coming next").
9. Done means

* All §6 tests green in CI. Bundle report (until idle and after first tap, before vs after) pasted in the PR.
* `docs/STATE.md` (S6b done, test counts, bundle sizes, lessons), `docs/SEGMENTS.md` (S6b marked built; Aditya's 10 Dec answers Q1–Q4, all a), `docs/ARCHITECTURE.md` (§3 `attendance_notice`, `is_makeup`, `reason_by`, functions; RLS rule 15; decision-log line), and this prompt saved in `PROMPTS.md` under S6b.
* A preview link for my phone test. Don't merge until I report PASS on all 20 steps.
* Remind me which preview address to add to Firebase Authorized domains / reCAPTCHA, and to remove it after merge.
```

## S6c · Several pages per login — the brief as run (10 Dec 2026)
No separate brief: SEGMENTS.md → S6c plus Aditya's answers in chat (10 Dec, late): "Pass Step 7 and lets move on with building" · build S6c → S6d → S7 back-to-back, phone tests later (one fix round per segment; merge only after his PASS) · split the class-time changes into S6d · 3 pages per login · joining date later than a saved mark = block · Your page order: status → Edit your page + Batches and students → one small Share row → opens (small) → help, with a page switcher at the top when there are 2+ pages.

## S6d · Class time changes — the brief as run (10 Dec 2026)
No separate brief: SEGMENTS.md → S6d (split from S6c by Aditya, 10 Dec) plus his S6b-test request: change a class's time for particular days, both kinds — (a) one date only, with Today, Mark attendance, the parent screen and the notice windows following that date and parents told (WhatsApp text + their class screen); (b) a different time on some weekdays, shown everywhere the batch's time shows, including the public page. Built straight after S6c on his "build S6c → S6d → S7 back-to-back, phone tests later".

## S7 · Fees + UPI + ledger — the brief as run (10 Dec 2026)
No separate brief: SEGMENTS.md → S7 (incl. Aditya's 4 Dec addition: fee by days a week) plus his 10 Dec "build S6c → S6d → S7 back-to-back, phone tests later". Claude's calls are listed under S7 in SEGMENTS.md.
