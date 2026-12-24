# Pre-launch audit · Run 1, updated after run 2a · 24 December 2026

Run 1 checked `main` at `fc8e8c9` and, by count only, Production. It changed no app code, setting or Production data.
Run 2a made the corrections (merge `2676f33`, live 24 Dec 2026, 13:42 IST). Every row marked FIXED was then opened again in that code, one by one.

## Verdict: NO-GO until run 3
Run 3 is the final check, after the redesign. There is no fixed launch date.
26 of the 38 failed checks are fixed, 15 of the 16 Blockers among them. Still open: one Blocker (D.15, the backups), 11 checks that moved into the redesign, and 9 that wait for Aditya or the lawyer.

| | PASS | FIXED (was FAIL) | FAIL, still open | Moved to the redesign (was FAIL) | BLOCKED (waits for a person) | N/A | Total |
|---|---|---|---|---|---|---|---|
| **Now** | 38 | 26 (15 Blocker, 10 Should fix, 1 Later) | 1 (Blocker) | 11 (5 Should fix, 6 Later) | 9 | 2 | 87 |
| Run 1 | 38 | – | 38 (16 Blocker, 15 Should fix, 7 Later) | – | 9 | 2 | 87 |

## The five security gaps, and what stops them now
Run 1 listed them only as SEC-1 to SEC-5, because this file is public. All five are closed on Production: migrations `20270112100000_saudit2a_page_status` and `20270112110000_saudit2a_page_content`, commits `be384fa`, `ae26891` and `3b17c22`. No real resident was on Aangan at the time. The tests are in `supabase/tests/database/`.

| Item | What was possible | What stops it now | The test that proves it |
|---|---|---|---|
| **SEC-1** · Blocker · D.2 | A host whose page Aangan had paused for child safety could get rid of the pause, and its reason, by asking for account deletion and then changing their mind. Closing the page had set it back to a draft | `private.page_close_for_delete` keeps the pause on the closed page (`stop_reason`, `stop_note`, `stop_at`). `business_reopen` gives the page back paused. Only `admin_page_status('resume')`, for admins, clears it, and a host can't write these columns | `saudit2a_page_status` parts 1 and 2: "opened again, it is paused, with the reason"; "a host cannot lift it"; the same again in a second round |
| **SEC-2** · Blocker · B.3 | Food could go live on a service page with no FSSAI check. Class pages had the same gap | `private.content_rule` and its triggers read names, "Other", About, timings and items on every page type, and `business_publish` looks once more (`private.page_content_problem`). It is a word list, so reports and the pause button stay as the second net | `saudit2a_page_content` parts 1, 3 and 4 (259 checks); `tests/e2e/s-audit-2a.spec.ts`: "a new service page: the name says which word can't stay" |
| **SEC-3** · Should fix · C.10 | By a direct database call, an approved food draft could go live as another type and then change back to food, with no declaration or menu | `private.business_content_guard` refuses a new type on a page that has ever been published (`published_at`) | `saudit2a_page_content` part 2: "a live page keeps its type"; "a page that was published once keeps its type" |
| **SEC-4** · Should fix · D.4 | A host with a page paused for child safety could publish a second one | `private.host_blocked` answers `stopped` and `business_publish` refuses, also when the paused page is closed. A page that was already live stays live: Aditya decides about it | `saudit2a_page_status` parts 1 and 3: "a second page is not published either"; "the closed page remembers"; "a page already live stays live" |
| **SEC-5** · Should fix · D.4 | A host waiting for account deletion could open and publish a page again, and was missing from Admin → Hosts | `private.host_blocked` answers `leaving`: opening and publishing are refused until the deletion is cancelled. `admin_host_board` always lists a live or paused page | `saudit2a_page_status` part 1: "waiting for deletion: the page is not opened again", "… is not published"; `s13g1_host_board`: "a live page is always listed" |

## The nine Blocker jobs from run 1
| Order | Blocker | Where it stands |
|---|---|---|
| 1 | SEC-1, a page-safety control (D.2), with SEC-4 and SEC-5 | **Fixed**, `be384fa` |
| 2 | SEC-2, the food rule (B.3), with SEC-3, typed flats and phone numbers (C.11) and Hindi meat words (C.10) | **Fixed**, `ae26891` |
| 3 | Deleting an account left two kinds of data (A.12) | **Fixed**, `99fd9f0` |
| 4 | Class consent box said attendance goes when the child leaves (L.1) | **Fixed**, `6a0d4cf`: sentence `child-5` |
| 5 | Full mobile numbers shown to the admin without a reason or log (L.2) | **Fixed**, `851c0cf` |
| 6 | "Reply within 6 hours", with no alert to Aditya (L.3) | **Fixed**, `8777941` |
| 7 | Five lines that weren't true (L.4 to L.8) | **Fixed**, `f5ca428` |
| 8 | No runbook, and untrue texts in `PILOT.md` (F.1, F.2, F.5) | **Fixed**, `2af8c0e`: `docs/RUNBOOK.md`, `docs/LAUNCH.md` |
| 9 | Backup files not yet in a private place (D.15) | **Open.** Built (`4d45d5f`), waits for Aditya's token. See "Moving the backups" |

A.1 was the sum of L.1 to L.8, not extra work.

## What comes next
1. **The redesign**, R1 to R5, after its own plan. It took 11 rows with it. **R1 closed E.1, E.3, G.4, G.5, G.6, G.8 and half of C.7** (24 Dec 2026). Still to come: C.7's other half (R3a), C.3 (R2b), A.14 and A.17 (R4a), G.1.
2. **Run 3**, the final check. Only it can change the verdict.

## What only Aditya can do
1. **The private place for the backups** (D.15): six clicks in `docs/RUNBOOK.md` › Backups.
2. **Accept in writing, or launch waits:** a host can add a child before the parent agrees (A.8). Until the lawyer answers, tell hosts to leave the child's name blank until the parent joins.
3. **Attach** `LEGAL.md` and the Legal Brief to a session, so their own rows can be ticked off (A.0, B.1).
4. **Go through the dashboard list** below.
5. **Read the two "Tell neighbours" texts:** Admin → Asked for (G.3).
6. **Check Vercel's free plan** allows this use (E.5).

**Not now, but as the very last step before launch** (D.11, G.7): in each test account, ask for account deletion first; its pages close at once. Then delete the test numbers in Firebase and Supabase. The other order locks you out of the test accounts.

### Dashboard list
Answer yes or no. Menu names may have moved a little.

| # | Where | Should be |
|---|---|---|
| H.1 | Vercel → aangan-haat → Settings → Environment Variables, filter **Production** | None of: `ROSTER_TEST_TOOLS`, `PERF_TRACE`, `FAKE_PUSH_LOG`, `CSP_ENFORCE`, anything starting `MESSAGE_CENTRAL_` |
| H.2 | Same screen | `NEXT_PUBLIC_SENTRY_DSN` is **not** there (nothing reads it since R1). The new key is `SENTRY_DSN`; Aditya adds it only after R1 is live |
| H.3 | Supabase → Authentication → Sign In / Providers → Phone | Code expiry is **60** seconds |
| H.4 | PostHog → Settings → Project | "Discard client IP data" is **on**; session replay is **off** |
| H.5 | Firebase → Authentication → Settings → Authorized domains | Only `aanganhaat.com`, Firebase's own address and any preview address you still use |
| H.6 | Google Cloud → Billing → Budgets & alerts | A budget alert exists, so an SMS bill can't surprise you |
| H.7 | Google Cloud → Security → reCAPTCHA | The key lists only the same addresses as H.5 |
| H.8 | Your password manager | `BACKUP_PASSPHRASE` is there, is long and random, and isn't stored only in GitHub |

"Merge gate" protection on `main` is already confirmed (D.16), so it isn't on this list.

## What only the lawyer can answer
**Before launch, in order of harm (about one hour):**
1. **Children before a yes.** May a host add a child before the parent agrees, and is one tick enough proof that this is the parent? Does a class register count as "tracking"? (rows 7, 10, 23, 24)
2. **The class sentence.** Is the corrected wording, now live as `child-5`, right? (row 71)
3. **Child-safety reports.** Is a 6-hour first reply wise for one person, and are the two runbook pages right? (rows 9, 33, 40, 76)
4. **After someone deletes their account.** Must details a host typed herself go too, and may a report about a page stay? (rows 72, 73)
5. **Lines changed inside `launch-1`** without asking again, while only test accounts exist: one yes or no for all. (rows 34, 46, 47, 55, 58, 64)
6. **Hosts:** the Host Agreement, the indemnity, and pages live before the tick. (rows 35, 36, 41)
7. **English only:** is it enough that the full pages exist only in English? (row 70)
8. **Address:** is "Tower B2" enough? (row 1)

**Keeps something shut until answered:**
- Ratings and recommendations: 51 to 54. Levels and badges: 56, 57. Families and campaigns: 59, 60. Events: 61, 62. Competitions: 66, 67.
- Food pages: 3, 25, 38, 39. There is no switch, so approve no FSSAI number until row 3 is answered.
- Giving the RWA its page: 69.

**Written with run 2a, waiting:** 74 (a closed page with a pause on it is kept), 75 (periods now in Privacy §5).

**Can wait:** 2, 4, 5, 6, 8, 11, 12, 14 to 22, 26 to 32, 37, 42 to 45, 48 to 50, 65, 68. **Closed:** 13 (replaced by 28), 63 (withdrawn).

## Moving the backups
**Built in run 2a** (`4d45d5f`, `scripts/backup-store.mjs`, test `tests/unit/backup-store.test.ts`): once the token `BACKUP_REPO_TOKEN` is set, every encrypted backup goes to Aditya's **private** repository `aangan-backups`, is fetched back from there, restored and compared, and is deleted after 30 days. A refused or expired token turns the job red; it never falls back to the public place.

**Not switched on yet.** The token isn't set, so on 24 Dec the backups still went to this public repository, encrypted, as before. The newest one (run 51543061961, before run 2a's database changes) is green: restored, 118 tables, counts match. D.15 stays open until a backup has been restored from the private place and the old files here are deleted. The clicks are in `docs/RUNBOOK.md` › Backups.

## `PILOT.md`
Gone. `docs/LAUNCH.md` replaced it (`2af8c0e`), with every correction run 1 asked for: a parent must clearly say yes, the child's name stays blank until the parent joins, who can see the records is said truthfully, and Excel for tiffin payments isn't promised.

## How this was checked, and what wasn't
- A fresh local copy of the database and app, three separate reviewers who hadn't seen my conclusions, and read-only counts on Production. I repeated every Blocker claim myself, by running it or by reading the exact line.
- Lint, types, unit tests and all 3,285 database tests passed in run 1; run 2a brought the database tests to 3,785, all passing on a fresh database.
- **After run 2a:** for each FIXED row the code, the screen text or the document was opened again at `2676f33`, and the proof in the table was read. The five security items were read in the database functions themselves. The lawyer hasn't read any of it yet.
- **Not checked:** a real iPhone or Android, real WhatsApp and UPI apps, two people tapping at the same moment, Vercel's settings (no access), the other 666 screenshots, and whether anyone replies in time.
- The first 60 iPhone-engine loads had failures caused by my own slow-network tool. I fixed the tool and ran all of them again, with a control without it: 120 loads, no failure.

## Full table
**FIXED (was FAIL)** and **MOVED (was FAIL)** keep run 1's finding after "Was:". Database tests (`saudit2a_…`) are in `supabase/tests/database/`; "screen test" is `tests/e2e/s-audit-2a.spec.ts`; "words test" is `src/lib/legal/legal.test.ts`.

### Step 0 · Where we stand

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| 0.1 | PR #47 merged and live | **PASS** | – | Merge `fc8e8c9`, 23 Dec 22:34 IST. Vercel Production deployment of that commit is READY | – |
| 0.2 | First full test run in 8 parts | **PASS** | – | Run 51389596332, all green. Minutes per part: 8.6, 8.8, 11.7, 9.3, 4.9, 6.7, 8.0, 7.1 (limit 14) | – |
| 0.3 | Database changes on Production | **PASS** | – | Run 51389597053 green; newest is `20270111100000_s13g2_rwa` | – |
| 0.4 | 24 Dec nightly backup | **PASS** | – | Run 51478074758: "Restored and checked: 118 tables, counts match" (604 rows) | – |
| 0.5 | The previous red run (`0a0333e`) | **PASS** | – | Run 51338063119: one part hit the time limit, no test failed. Nothing red on `main` now | – |
| 0.6 | No real resident on Production | **PASS** | – | Count, 24 Dec: 3 profiles (1 admin, 2 test numbers), none new since 23 Dec. Assumes the 12 student rows are made-up names (Aditya, Q7) | – |
| 0.7 | "Everyone has agreed to `launch-1`" (from the brief) | **N/A** | – | Not so: Production has **0** yeses to `launch-1` and 0 Host Agreement ticks; all are on `draft-1`. The app asks each person at their next visit (`src/lib/auth/guard.ts:43`), so nobody is missed | – |

### Part A · DPDP duties

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| A.0 | The 16 rows of `LEGAL.md` §5, one by one | **BLOCKED** | – | The file isn't in the repo and wasn't attached. The duties below cover the same ground | Aditya: attach `LEGAL.md` |
| A.1 | Notice: every line true in the code | **FIXED** (was FAIL) | Blocker | Now: All eight lines are true now: see L.1–L.8. Was: Eight lines weren't true. See L.1–L.8 | – |
| A.2 | Notice: everything we hold is named | **FIXED** (was FAIL) | Should fix | Now: Privacy §2 and §5 name all of them, each with its period (`5bf771a`). Words test "names everything we hold". Was: Not named: sign-in sessions and sign-in log, passkey details, the parent's own yes (version, time, child), free text on orders and jobs, a scrambled copy of a trial child's name. No period given for pages, photos, menus, Host Agreement tick | – |
| A.3 | Notice in Hindi | **BLOCKED** | – | The five full pages exist only in English (`content/legal/launch-1/*.en.md`); Hindi has the short summaries | Lawyer: row 70 |
| A.4 | Consent: version, language and time saved | **PASS** | – | All seven yeses save all three. The food declaration is extra and doesn't save the language (Later) | – |
| A.5 | Consent: nothing pre-ticked | **PASS** | – | Each box starts empty and the server checks it; alerts start Off | – |
| A.6 | Consent: as easy to take back | **FIXED** (was FAIL) | Should fix | Now: "What you agreed to" lists the Host Agreement tick with its date and version (`my_consents`, `consents/page.tsx`, `5bf771a`). `saudit2a_true_lines`: "the Host Agreement tick is listed"; screen test "lists the Host Agreement". Was: Children's yeses and alerts: 2 taps. The Host Agreement tick isn't listed in "What you agreed to" | – |
| A.7 | The one-time "We've updated our terms" screen | **FIXED** (was FAIL) | Should fix | Now: The screen says what "I agree" means, "I am 18 or older" first (`signin/updated/page.tsx`, `5bf771a`). `tests/e2e/legal.spec.ts` line 180. Was: It also saves an 18+ yes, but the screen never shows the 18+ sentence (`src/app/signin/updated/page.tsx`) | – |
| A.8 | A child's details saved **before** a parent's yes | **BLOCKED** | – | One path: a host adds a student (one by one, pasted list, phone contacts). Brothers and sisters with the same parent number link the same way. The name is optional; only that host sees it. Trial, waitlist, competition and levels ask first | Lawyer: rows 10, 23, 24. Aditya: accept in writing, or launch waits |
| A.9 | Attendance as "tracking" a child | **BLOCKED** | – | Attendance is marked per class and shown only to that host and the linked parent. The law bans tracking of children; whether a class register counts is a legal question | Lawyer: rows 7 and 56, one question |
| A.10 | Clean-up jobs, each run on aged data | **PASS** | – | 19 kinds of record: old ones gone, ones just inside the limit kept. Noticeboard drafts: database test `s3b_concierge` line 229. Nightly job seen working on Production on 22 Dec | – |
| A.11 | Delete an account: a host | **PASS** | – | Every table searched afterwards: only account IDs in the admin log remain | – |
| A.12 | Delete an account: a parent or customer | **FIXED** (was FAIL) | Blocker | Now: A confirmed tiffin row loses its name, tower and flat; a row a host typed and nobody confirmed stays, and the delete screen now says so in both languages (`99fd9f0`, migration `20270112120000`). `saudit2a_account_delete` searches every table for the person who left. Was: Two things stay: a tiffin customer's first name, tower and flat, even when that person had confirmed the row; and a child a host typed in that the parent never confirmed (parent's name and number, child's name). The delete screen's "What stays" names neither | Lawyer: row 72 |
| A.13 | Take back a child's details | **PASS** | – | Name, number, attendance, notices, levels, trial and waitlist gone at once; another parent trying it gets nothing. What the host keeps: see L.7 | – |
| A.14 | Download my data | **MOVED** (was FAIL) | Later | Was: 28 kinds of record come through. Missing: Host Agreement tick, food declaration, FSSAI checks, tiffin notices and dues, order tower, flat and notes | Moved to the redesign, R1 to R5. Until then: answer by hand in 15 days |
| A.15 | "Nominate" someone | **N/A** | – | By request only, as decided | – |
| A.16 | When the main duties start | **PASS** | – | 13 May 2027, from the gazette itself: G.S.R. 843(E) and 846(E) of 13 Nov 2025, 18 months after publication. The Dec 2025 correction only fixes typing; nothing newer listed on 24 Dec 2026 | – |
| A.17 | Half-finished sign-ups | **MOVED** (was FAIL) | Later | Was: If someone closes the app midway, their number stays until they return. Production has none today | Moved to the redesign, R1 to R5 |

### Part B · Promises on the legal pages

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| L.1 | Class consent box: attendance is kept "only while {child} is in the class" | **FIXED** (was FAIL) | Blocker | Now: Sentence `child-5`: "Attendance is deleted 90 days after {child} leaves the class" (`6a0d4cf`, migration `20270112130000`). `saudit2a_class_consent`; `child-versions.test.ts`; screen test "the version saved is the version shown". Was: It was deleted 90 days **after** the child leaves, as Privacy §5 says. The box and the page disagreed | Lawyer: row 71 |
| L.2 | Privacy §4: showing a full mobile number "needs a stated reason and is logged" | **FIXED** (was FAIL) | Blocker | Now: Both lists show the last 4 digits. The number and a flat document each need a reason and write one log line (`851c0cf`, migration `20270112140000`). `saudit2a_admin_why`. Was: True on the host list. Not on `/admin/flats` (line 97) and `/admin/fssai` (line 65): full numbers, no reason, no log. Opening a flat document is logged but asks no reason | – |
| L.3 | First reply to a child-safety report within 6 hours | **FIXED** (was FAIL) | Blocker | Now: "During our reply hours" on every page and screen, and each report or complaint sends one neutral alert to every admin phone with alerts on (`8777941`, `src/lib/push/send.ts`). `saudit2a_admin_alert`; `src/lib/push/admin.test.ts`; screen test "one neutral alert each"; words test. Was: Privacy says 6 hours flat; Terms and Contact say "during reply hours". Nothing alerts Aditya: a red count shows only if he opens `/admin` | Lawyer: rows 9, 33 |
| L.4 | Terms §10 and Contact: we can pause "an account" | **FIXED** (was FAIL) | Blocker | Now: Terms §10 and Contact speak of pausing a page only (`f5ca428`). Words test "only pages can be paused". Was: Only pages can be paused; the database has no account pause | – |
| L.5 | Privacy §5: the tiffin roster stays "until the seller deletes it" | **FIXED** (was FAIL) | Blocker | Now: The customer's row is deleted 13 months after the last tiffin, and Privacy §5 says so (`f5ca428`, migration `20270112160000`). `saudit2a_true_lines`: "the row goes 13 months after the last tiffin, not a day before". Was: The seller can only set an end date; there is no delete | – |
| L.6 | Terms §8: WhatsApp messages Aangan fills in are not stored | **FIXED** (was FAIL) | Blocker | Now: Terms §8 says class messages written in Aangan are stored for 90 days (`f5ca428`). Words test. Was: Class messages written in Aangan are kept 90 days, as Privacy §2 says | – |
| L.7 | Privacy §5: after a take-back the host keeps "only fee amounts and paid dates" | **FIXED** (was FAIL) | Blocker | Now: The typed reason is erased with the names; Privacy §5 lists the age group, dates and fee records that stay (`f5ca428`). `saudit2a_true_lines`: "the host's typed reason goes with them"; words test. Was: Age group, joining and leaving dates and the host's typed discount reason stay too. That reason could hold a name | – |
| L.8 | Privacy §2: a phone's alert address is deleted when alerts are turned off | **FIXED** (was FAIL) | Blocker | Now: Any No to alerts deletes every phone's address of that person (trigger `consent_alerts_no`, `f5ca428`). `saudit2a_true_lines`: "alerts taken back: every phone's address is deleted"; screen test. Was: True in Settings. Not for "Take back" under What you agreed to, which only records the No (`consents/actions.ts:14`). No alerts are sent after it | – |
| L.9 | Seven smaller lines | **FIXED** (was FAIL) | Should fix | Now: Page-open totals go after 180 days (`f5ca428`); the lists in §2 and §6, the admin log in §7 and the periods in §5 say what happens (`5bf771a`). `saudit2a_true_lines`: "daily page-open totals go after 180 days"; words test. Was: Usage counts never cleaned; "a few actions" and "kept on the phone" lists incomplete; the admin log also records residents' own actions; three periods slightly off | – |
| L.10 | "At least 7 days before" a change to the Terms; 30 days before closing | **PASS** | – | Nobody has agreed to `launch-1` yet, so edits before launch mislead no one. There is no notice feature: from launch Aditya must post the notice himself (goes in the runbook) | – |
| L.11 | Promises that held | **PASS** | – | No payments or food orders in the app; nothing goes live without its checks; the flat isn't on any public page as a field; a host's number needs sign-in; the reporter is never shown; RWA totals blank under 5 hosts; Excel any time; backups encrypted, 30 days; only the companies named in Privacy §6 are contacted | – |
| L.12 | English and Hindi say the same | **FIXED** (was FAIL) | Should fix | Now: The six Hindi declaration lines carry the Act, the label and "takes no orders"; the class box says "age group" in Hindi too (`5bf771a`, `6a0d4cf`). Words test "the Hindi food declaration says what the English one says". Was: Food declaration in Hindi leaves out the Act, the label details and "doesn't take orders". Children's boxes say "age group" in English, "age" in Hindi | **Left as it was:** the trial and waitlist boxes still say "age" in Hindi ("उम्र"). Changing them needs a new sentence version |
| B.1 | Legal Brief 4A–4J and its §6 documents | **BLOCKED** | – | The file isn't in the repo and wasn't attached | Aditya: attach the Legal Brief |
| B.2 | Food: no **food page** live without Aditya's FSSAI approval | **PASS** | – | Ten routes tried by app and direct database call; all refused | – |
| B.3 | Food: no food business live without that approval | **FIXED** (was FAIL) | Blocker | Now: **SEC-2**, closed: see the table above. Was: food could go live on another page type without the check | – |
| B.4 | Lawyer rows 1–69 sorted | **PASS** | – | See "What only the lawyer can answer" below: 17 before launch, 17 keep something shut, 33 can wait, 2 closed | – |

### Part C · Locked rules

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| C.1 | 1 · Host operations first | **PASS** | – | Host Today opens on Mark attendance, Fees, Message | – |
| C.2 | 2 · Free | **PASS** | – | No price or upgrade wording; a unit test bans it (`src/i18n/messages.test.ts:100`) | – |
| C.3 | 3 · Copy and Share on every message, Excel any time | **MOVED** (was FAIL) | Should fix | Was: No Copy on the absent-child message and the fee reminder. Tiffin payments are in no Excel | Moved to the redesign, R1 to R5 |
| C.4 | 4 · Three big actions, 3 taps | **PASS** | – | Attendance 2 taps, mark a fee paid 3. "Write your own" message is 4 with several classes | – |
| C.5 | 5 · Never touches money | **PASS** | – | UPI opens the host's own ID; only the host can mark paid; the payment tables are read-only to app users | – |
| C.6 | 6 · No made-up numbers | **PASS** | – | Every count comes from the database; `/dev/ui` answers 404 on Production; example rows exist only in the admin import template | – |
| C.7 | 6 · No untrue wording around them | **HALF FIXED** (was FAIL) | Should fix | Was: "We show classes that fit" (onboarding) and "Tell neighbours": the typed text never reaches a neighbour | **Half fixed in R1:** the button says "Ask for it" and the line says when it shows. "We show classes that fit" goes with onboarding in R3a |
| C.8 | 7 · Never flat + child's name + schedule together | **PASS** | – | Checked screens, previews, posters, alerts, downloads, addresses, certificate, tiffin link, clubhouse message. One private card shows a parent their own child, the time and the host's flat after a trial is accepted (Later) | – |
| C.9 | 8 · Badge words | **PASS** | – | Both languages searched. No host, page or food is called verified, safe or best | – |
| C.10 | 9 · Food: declaration ticked, no meat or fish | **FIXED** (was FAIL) | Should fix | Now: **SEC-3**, closed: see the table above. Meat and fish words are read in English, Hinglish and Hindi, on names, About, items, drops and plans (`ae26891`). `saudit2a_page_content` parts 1 and 4. Was: **SEC-3** (declaration). Meat and fish words typed in Hindi or Hinglish passed the food-page filter | – |
| C.11 | 10 · Tower, never flat | **FIXED** (was FAIL) | Should fix | Now: A flat or phone number typed into a page name, About, timings, item or batch is refused by the app and by the database, Hindi digits too; so is one typed as a person's name (`ae26891`, `3b17c22`). `saudit2a_page_content` part 1; `saudit2a_second_look` part 4; screen test "a host's name is a name". Was: No screen shows a stored flat. But a flat or phone number a host **types** into her page name, item or, by direct call, About text shows to everyone. Live pages today: none has one | – |

### Part D · Security since 19 Dec

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| D.1 | 28 new tables | **PASS** | – | Row security on for all; nothing granted by default; 10 kinds of user tried read, insert, update, delete. All 88 tables have it on | – |
| D.2 | 118 app-callable functions | **FIXED** (was FAIL) | Blocker | Now: **SEC-1**, closed: see the table above. Was: 117 passed, **SEC-1** was the other. All have a fixed `search_path`; six new ones work signed out and give no flat, phone or child | – |
| D.3 | Can one person read or change another's data? | **PASS** | – | No way found, as visitor, resident, other host, other parent, deleted user, or admin with an expired code | – |
| D.4 | Two more page-control gaps | **FIXED** (was FAIL) | Should fix | Now: **SEC-4, SEC-5**, closed: see the table above. Was: two gaps, found by direct calls | – |
| D.5 | A test for every new table | **FIXED** (was FAIL) | Later | Now: `saudit2a_host_agreement_since`, 17 checks (`fcee94e`). Was: One closed table, `private.host_agreement_since`, has no test naming it | – |
| D.6 | Database tests on a fresh copy | **PASS** | – | 3,285 of 3,285 | – |
| D.7 | Six switches Off | **PASS** | – | All six read `off` on Production. App and server: the `@critical` Off tests passed in run 51389596332. Database: direct calls refused with each Off and all Off. People can still download or take back their own old answers, by design | – |
| D.8 | Switched On, then Off again | **PASS** | – | Saved data stays hidden; tests S13b-9 and S13d1-1, and direct calls | – |
| D.9 | Admin sign-in and log | **PASS** | – | Second factor and the 12-hour limit are checked in the database. Every admin function that changes something writes `audit_log`. One admin, with a second factor, on Production | – |
| D.10 | Earlier findings F2–F4, F6–F9 | **PASS** | – | Fixes still in the code, unit tests pass (all green today). `pnpm audit`: 2 high, both the ones accepted before (in parts the app never uses). F2's 60-second code expiry: H.3 | – |
| D.11 | F5: test numbers with fixed codes | **BLOCKED** | – | Still on until the clean-up. **A Blocker if still on at launch** | Aditya: the last step before launch |
| D.12 | Content rules (CSP) on Report-Only | **PASS** | – | Accepted for launch by the brief. 0 reports in 7 days, but with almost no visitors that proves little | – |
| D.13 | Git history: secrets | **PASS** | – | 278 commits: placeholders only | – |
| D.14 | Git history: personal data and screenshots | **PASS** | – | Numbers are the known test ones. 103 of 769 screenshots looked at, some from every folder: invented names only | – |
| D.15 | Backup files in a private place | **FAIL** | Blocker | Built in run 2a (`4d45d5f`), not switched on: `BACKUP_REPO_TOKEN` isn't set, so backups still go to the public repository, encrypted | Aditya: `docs/RUNBOOK.md` › Backups. Before the first resident |
| D.16 | `main` protected | **PASS** | – | Rule active: "Merge gate" required, no force push, no exceptions | – |

### Part E · Outside services

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| E.1 | Sentry on the server only | **FIXED** (was FAIL) | Should fix | Was: Confirmed: `src/instrumentation-client.ts` starts it in the browser once the DSN is set. It cleans numbers, emails and flats, but not names inside an error text | **Fixed in R1:** the browser start is gone, the key is server-only (`SENTRY_DSN`), replay stays off, and unit tests (`adapters.test.ts`) prove what is sent |
| E.2 | PostHog: what really leaves the phone | **PASS** | – | 28 events on about 20 screens, signed out, parent and host: no name, phone, flat, child or search text; no replay, no autocapture. Page title and address are sent, with IDs removed. Matches Privacy §6, except "a few actions" (L.9) | – |
| E.3 | `more_row_tap` | **FIXED** (was FAIL) | Later | Was: It is on the allowed list, but also carries the full address of the More page. No personal data | **Fixed in R1:** the event carries the row's fixed name and no address |
| E.4 | Any company contacted that Privacy §6 doesn't name? | **PASS** | – | None seen while running, none in the code | – |
| E.5 | Vercel's free plan | **BLOCKED** | – | The team is on Hobby, which I believe is for personal, non-commercial use, while hosts here earn money. I could not open Vercel's page to confirm | Aditya: read Vercel's Fair Use page, or ask their support |

### Part F · Ready for a bad day

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| F.1 | `docs/RUNBOOK.md`: data breach | **FIXED** (was FAIL) | Blocker | Now: `docs/RUNBOOK.md` page 1 (`2af8c0e`). Was: The file doesn't exist | Lawyer: row 76 |
| F.2 | Runbook: child-safety report | **FIXED** (was FAIL) | Blocker | Now: `docs/RUNBOOK.md` page 2 (`2af8c0e`). Was: The file doesn't exist | Lawyer: row 76 |
| F.3 | Runbook: app down or a bad release | **FIXED** (was FAIL) | Should fix | Now: `docs/RUNBOOK.md` page 3 (`2af8c0e`), with "one version only" and what to press after a rollback. Was: Must say: on Hobby, Vercel can roll back **one** version only (Vercel docs) | – |
| F.4 | Runbook: lost admin phone | **FIXED** (was FAIL) | Should fix | Now: `docs/RUNBOOK.md` page 4 (`2af8c0e`), in an order tried on a local copy. Was: Only one admin exists, so a lost authenticator locks Aangan's admin | – |
| F.5 | `docs/PILOT.md` texts | **FIXED** (was FAIL) | Blocker | Now: `docs/PILOT.md` is gone. `docs/LAUNCH.md` has new texts: "No answer means no", and who can see the records (`2af8c0e`). Was: "Only you and I can see them" wasn't true, and a parent who doesn't reply counted as a yes | – |
| F.6 | Tested backup | **PASS** | – | Restored and compared every night (0.4). A restore by hand has never been recorded: H.8 | – |

### Part G · Loose ends

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| G.1 | Onboarding asks interests and children's ages | **MOVED** (was FAIL) | Should fix | Was: Confirmed: saved, never used. Aditya said stop asking | Moved to the redesign, R1 to R5 |
| G.2 | iPhone page-load hang | **PASS** | – | 120 loads in the iPhone engine (Profile and Hindi attendance, 30 each on normal and slow 4G): none hung. Slowest heading 2.2 s, slowest full load on slow 4G 4.4 s. Not a real iPhone: one check in the phone test | – |
| G.3 | Two "Tell neighbours" texts on Production | **BLOCKED** | – | 2 rows, not read by me. Only the admin can see them | Aditya: Admin → Asked for; look for a child's name or a flat |
| G.4 | Accessibility | **FIXED** (was FAIL) | Should fix | Was: Attendance rows hide the parent's absence note from screen readers; quick filters use the wrong state; `/host/more` has no main heading. Empty My activities is already fine | **Fixed in R1:** the row is read aloud with the parent's note, the filters say on or off, More has its heading |
| G.5 | Date boxes | **FIXED** (was FAIL) | Later | Was: The phone always sends year-month-day, so nothing gets swapped. A host can still misread mm/dd. Weakest: tiffin start date, which has no limits | **Fixed in R1:** one date box in letters everywhere for hosts and residents; the tiffin start has limits |
| G.6 | Old text | **FIXED** (was FAIL) | Later | Was: The "coming in a later update" line is never shown (remove it). An ended or cancelled event still says "You're going" | **Fixed in R1:** the line is removed; an ended or cancelled event says so |
| G.7 | Test pages on Production | **BLOCKED** | – | 5 open pages, 3 live, 8 live photos, no food page | Aditya: the last step before launch (order above) |
| G.8 | Docs | **FIXED** (was FAIL) | Later | Was: `PHONE-TESTS-MAP.md` has no rows for steps 134–143 (144–147 are there). `SEGMENTS.md` milestones are old. Old web address in `PHONE-TESTS.md` lines 8 and 281 | **Fixed in R1:** rows for 134 to 143, milestones, web address |
