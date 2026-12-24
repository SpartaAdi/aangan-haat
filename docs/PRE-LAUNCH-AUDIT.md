# Pre-launch audit · Run 1 · 24 December 2026

Checked on `main` at `fc8e8c9` and, by count only, on Production. No app code, setting or Production data was changed.

## Verdict: NO-GO today
Aangan isn't ready for real residents yet: 16 checks failed as Blockers, and they come down to 9 pieces of work.
None is a redesign, and I found no way for one neighbour to read another's data.
If Run 2 fixes them by 29 Dec and Aditya accepts one risk about children's data in writing (A.8), the best verdict before the phone test is GO WITH CONDITIONS.

| PASS | FAIL | BLOCKED (waits for a person) | N/A | Total |
|---|---|---|---|---|
| 38 | 38 (16 Blocker, 15 Should fix, 7 Later) | 9 | 2 | 87 |

**Security items.** Five gaps are listed only as SEC-1 to SEC-5, because this file is public. SEC-1 and SEC-2 are Blockers, the others Should fix. Aditya has the details; they are added here after the fix.

## What must be fixed before launch
Sizes: XS = under 20 lines, S = a small change with a test, M = more than one screen. The number in brackets points to the full table.

| Order | Blocker | Smallest fix | Size |
|---|---|---|---|
| 1 | SEC-1, a page-safety control (D.2) | One additive database change and a `@critical` test. Do SEC-4 and SEC-5 with it | S |
| 2 | SEC-2, the food rule (B.3) | One database guard. The same guard covers SEC-3, typed flats and phone numbers (C.11) and Hindi meat words (C.10) | S |
| 3 | Deleting an account leaves two kinds of data (A.12) | Blank a tiffin row its customer had confirmed. Say on the delete screen, in both languages, what a host typed herself and keeps | S |
| 4 | Class consent box says attendance goes when the child leaves (L.1) | A new sentence with a new version: attendance is deleted 90 days after leaving. The old sentence stays on record | S |
| 5 | Full mobile numbers shown to the admin without a reason or log (L.2) | Hide them behind the "why" step the host list already has | S |
| 6 | "Reply within 6 hours", with no alert to Aditya (L.3) | Say "during reply hours" everywhere, and alert Aditya's phone when a report or complaint arrives | S |
| 7 | Five lines that aren't true (L.4 to L.8) | Correct three in words; make the app keep the other two | S |
| 8 | No runbook, and untrue texts in `PILOT.md` (F.1, F.2, F.5) | Write `docs/RUNBOOK.md` (4 pages) and a launch version of the texts | S |
| 9 | Backup files not yet in a private place (D.15) | See "Moving the backups" | S |

A.1 is the sum of L.1 to L.8, not extra work.

## Proposed Run 2
**Run 2a, by 28 Dec:** the nine rows above.
**Run 2b, by 29 Dec, in this order. Whatever misses it goes on the after-launch list:**
1. Sentry on the server only (E.1), S
2. Onboarding stops asking for interests and children's ages (G.1), S
3. Privacy names everything we hold, plus the seven smaller lines (A.2, L.9), S
4. Hindi food declaration matches the English (L.12), XS
5. The terms screen shows the 18+ sentence; the Host Agreement appears in "What you agreed to" (A.6, A.7), S
6. Accessibility, three fixes (G.4), XS each
7. Two untrue app texts, the event text, old strings, tiffin start limit, `more_row_tap`, one missing test, docs (C.7, G.5, G.6, G.8, E.3, D.5), XS each
8. Copy on two messages; tiffin payments in Excel (C.3), S

**After launch:** missing items in Download my data (A.14), half-finished sign-ups (A.17), the picked day in words beside date boxes (G.5).

**Phone checks** for Run 2 start at step **148**.

## What only Aditya can do, in order
1. **Decide two things for Run 2:** the new class sentence (row 4 above), and an alert on your phone for reports and complaints (row 6).
2. **Accept in writing, or launch waits:** a host can add a child before the parent agrees (A.8). Until the lawyer answers, tell hosts to leave the child's name blank until the parent joins.
3. **Attach** `LEGAL.md` and the Legal Brief to the next session, so their own rows can be ticked off (A.0, B.1).
4. **Go through the dashboard list** below.
5. **Read the two "Tell neighbours" texts:** Admin → Asked for (G.3).
6. **Check Vercel's free plan** allows this use (E.5).
7. **2 Jan, evening, after the last phone step:** in each test account, ask for account deletion first; its pages close at once. Then delete the test numbers in Firebase and Supabase (D.11, G.7). The other order locks you out of the test accounts.

### Dashboard list
Answer yes or no. Menu names may have moved a little.

| # | Where | Should be |
|---|---|---|
| H.1 | Vercel → aangan-haat → Settings → Environment Variables, filter **Production** | None of: `ROSTER_TEST_TOOLS`, `PERF_TRACE`, `FAKE_PUSH_LOG`, `CSP_ENFORCE`, anything starting `MESSAGE_CENTRAL_` |
| H.2 | Same screen | `NEXT_PUBLIC_SENTRY_DSN` is **not** there |
| H.3 | Supabase → Authentication → Sign In / Providers → Phone | Code expiry is **60** seconds |
| H.4 | PostHog → Settings → Project | "Discard client IP data" is **on**; session replay is **off** |
| H.5 | Firebase → Authentication → Settings → Authorized domains | Only `aanganhaat.com`, Firebase's own address and any preview address you still use |
| H.6 | Google Cloud → Billing → Budgets & alerts | A budget alert exists, so an SMS bill can't surprise you |
| H.7 | Google Cloud → Security → reCAPTCHA | The key lists only the same addresses as H.5 |
| H.8 | Your password manager | `BACKUP_PASSPHRASE` is there, is long and random, and isn't stored only in GitHub |

"Merge gate" protection on `main` is already confirmed (D.16), so it isn't on this list.

## What only the lawyer can answer
**Before 3 Jan, in order of harm (about one hour):**
1. **Children before a yes.** May a host add a child before the parent agrees, and is one tick enough proof that this is the parent? Does a class register count as "tracking"? (rows 7, 10, 23, 24)
2. **The class sentence.** Is the corrected wording right? (row 71, new)
3. **Child-safety reports.** Is a 6-hour first reply wise for one person, and is the runbook page right? (rows 9, 33, 40)
4. **After someone deletes their account.** Must details a host typed herself go too? (row 72, new)
5. **Lines changed inside `launch-1`** without asking again, while only test accounts exist: one yes or no for all. (rows 34, 46, 47, 55, 58, 64)
6. **Hosts:** the Host Agreement, the indemnity, and pages live before the tick. (rows 35, 36, 41)
7. **English only:** is it enough that the full pages exist only in English? (row 70, new)
8. **Address:** is "Tower B2" enough? (row 1)

**Keeps something shut until answered:**
- Ratings and recommendations: 51 to 54. Levels and badges: 56, 57. Families and campaigns: 59, 60. Events: 61, 62. Competitions: 66, 67.
- Food pages: 3, 25, 38, 39. There is no switch, so approve no FSSAI number until row 3 is answered.
- Giving the RWA its page: 69.

**Can wait:** 2, 4, 5, 6, 8, 11, 12, 14 to 22, 26 to 32, 37, 42 to 45, 48 to 50, 65, 68. **Closed:** 13 (replaced by 28), 63 (withdrawn).

## Moving the backups
**Proposal:** keep today's nightly job and its restore check. Change only where the encrypted file goes: to a **private** GitHub repository Aditya owns, as a release file that the job deletes after 30 days. The backup taken before each database change uses the same job, so it moves too.

What Aditya clicks, when Run 2 asks:
1. GitHub → New repository → `aangan-backups` → **Private** → Create.
2. GitHub → Settings → Developer settings → Fine-grained tokens → new token for **only** that repository, permission "Contents: read and write", longest expiry offered.
3. The public repository → Settings → Secrets → Actions → add it as `BACKUP_REPO_TOKEN`. Never paste it in a chat.

The old files (151 today) are deleted only after the new place has passed a restore check. **Weak point:** when the token expires, backups stop. The job must fail in red when that happens, and the runbook must hold the date.

## What a launch version of `PILOT.md` must change
- Remove "pilot", "two weeks" and "first 1 to 3 hosts"; use `aanganhaat.com` and `launch-1`.
- "Only you and I can see them" becomes: Aangan keeps it for the host; Aditya runs Aangan, and the companies in the Privacy Notice store it.
- "Reply NO" becomes a clear yes before a child is added.
- New line for hosts: leave the child's name blank until the parent joins.
- Publishing steps now include a confirmed flat and mobile, 2 approved photos and the Host Agreement.
- Point to Admin → Reports, and drop "previews share the live database" and "private repo": neither is true now.
- "Download all your records" must not promise tiffin payments in Excel until C.3 is done.

## How this was checked, and what wasn't
- A fresh local copy of the database and app, three separate reviewers who hadn't seen my conclusions, and read-only counts on Production. I repeated every Blocker claim myself, by running it or by reading the exact line.
- Lint, types, unit tests and all 3,285 database tests passed today.
- **Not checked:** a real iPhone or Android, real WhatsApp and UPI apps, two people tapping at the same moment, Vercel's settings (no access), the other 666 screenshots, and whether anyone replies in time.
- The first 60 iPhone-engine loads had failures caused by my own slow-network tool. I fixed the tool and ran all of them again, with a control without it: 120 loads, no failure.

## Full table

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
| A.1 | Notice: every line true in the code | **FAIL** | Blocker | Eight lines aren't true. See L.1–L.8 | Run 2 |
| A.2 | Notice: everything we hold is named | **FAIL** | Should fix | Not named: sign-in sessions and sign-in log, passkey details, the parent's own yes (version, time, child), free text on orders and jobs, a scrambled copy of a trial child's name. No period given for pages, photos, menus, Host Agreement tick | Run 2, words |
| A.3 | Notice in Hindi | **BLOCKED** | – | The five full pages exist only in English (`content/legal/launch-1/*.en.md`); Hindi has the short summaries | Lawyer: row 70 |
| A.4 | Consent: version, language and time saved | **PASS** | – | All seven yeses save all three. The food declaration is extra and doesn't save the language (Later) | – |
| A.5 | Consent: nothing pre-ticked | **PASS** | – | Each box starts empty and the server checks it; alerts start Off | – |
| A.6 | Consent: as easy to take back | **FAIL** | Should fix | Children's yeses and alerts: 2 taps. The Host Agreement tick isn't listed in "What you agreed to" | Run 2, small |
| A.7 | The one-time "We've updated our terms" screen | **FAIL** | Should fix | It also saves an 18+ yes, but the screen never shows the 18+ sentence (`src/app/signin/updated/page.tsx`) | Run 2 |
| A.8 | A child's details saved **before** a parent's yes | **BLOCKED** | – | One path: a host adds a student (one by one, pasted list, phone contacts). Brothers and sisters with the same parent number link the same way. The name is optional; only that host sees it. Trial, waitlist, competition and levels ask first | Lawyer: rows 10, 23, 24. Aditya: accept in writing, or launch waits |
| A.9 | Attendance as "tracking" a child | **BLOCKED** | – | Attendance is marked per class and shown only to that host and the linked parent. The law bans tracking of children; whether a class register counts is a legal question | Lawyer: rows 7 and 56, one question |
| A.10 | Clean-up jobs, each run on aged data | **PASS** | – | 19 kinds of record: old ones gone, ones just inside the limit kept. Noticeboard drafts: database test `s3b_concierge` line 229. Nightly job seen working on Production on 22 Dec | – |
| A.11 | Delete an account: a host | **PASS** | – | Every table searched afterwards: only account IDs in the admin log remain | – |
| A.12 | Delete an account: a parent or customer | **FAIL** | Blocker | Two things stay: a tiffin customer's first name, tower and flat, even when that person had confirmed the row; and a child a host typed in that the parent never confirmed (parent's name and number, child's name). The delete screen's "What stays" names neither | Run 2 (S). Lawyer: row 72 |
| A.13 | Take back a child's details | **PASS** | – | Name, number, attendance, notices, levels, trial and waitlist gone at once; another parent trying it gets nothing. What the host keeps: see L.7 | – |
| A.14 | Download my data | **FAIL** | Later | 28 kinds of record come through. Missing: Host Agreement tick, food declaration, FSSAI checks, tiffin notices and dues, order tower, flat and notes | After launch, or answer by hand in 15 days |
| A.15 | "Nominate" someone | **N/A** | – | By request only, as decided | – |
| A.16 | When the main duties start | **PASS** | – | 13 May 2027, from the gazette itself: G.S.R. 843(E) and 846(E) of 13 Nov 2025, 18 months after publication. The Dec 2025 correction only fixes typing; nothing newer listed on 24 Dec 2026 | – |
| A.17 | Half-finished sign-ups | **FAIL** | Later | If someone closes the app midway, their number stays until they return. Production has none today | After launch |

### Part B · Promises on the legal pages

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| L.1 | Class consent box: attendance is kept "only while {child} is in the class" | **FAIL** | Blocker | It is deleted 90 days **after** the child leaves, as Privacy §5 says. The box and the page disagree | Run 2: a new sentence and version. Lawyer: row 71 |
| L.2 | Privacy §4: showing a full mobile number "needs a stated reason and is logged" | **FAIL** | Blocker | True on the host list. Not on `/admin/flats` (line 97) and `/admin/fssai` (line 65): full numbers, no reason, no log. Opening a flat document is logged but asks no reason | Run 2 (S) |
| L.3 | First reply to a child-safety report within 6 hours | **FAIL** | Blocker | Privacy says 6 hours flat; Terms and Contact say "during reply hours". Nothing alerts Aditya: a red count shows only if he opens `/admin` | Run 2 (S). Lawyer: rows 9, 33 |
| L.4 | Terms §10 and Contact: we can pause "an account" | **FAIL** | Blocker | Only pages can be paused; the database has no account pause | Run 2, words (XS) |
| L.5 | Privacy §5: the tiffin roster stays "until the seller deletes it" | **FAIL** | Blocker | The seller can only set an end date; there is no delete | Run 2 (XS words, or S for a button) |
| L.6 | Terms §8: WhatsApp messages Aangan fills in are not stored | **FAIL** | Blocker | Class messages written in Aangan are kept 90 days, as Privacy §2 says | Run 2, words (XS) |
| L.7 | Privacy §5: after a take-back the host keeps "only fee amounts and paid dates" | **FAIL** | Blocker | Age group, joining and leaving dates and the host's typed discount reason stay too. That reason could hold a name | Run 2 (S): erase the reason, correct the words |
| L.8 | Privacy §2: a phone's alert address is deleted when alerts are turned off | **FAIL** | Blocker | True in Settings. Not for "Take back" under What you agreed to, which only records the No (`consents/actions.ts:14`). No alerts are sent after it | Run 2 (XS) |
| L.9 | Seven smaller lines | **FAIL** | Should fix | Usage counts never cleaned; "a few actions" and "kept on the phone" lists incomplete; the admin log also records residents' own actions; three periods slightly off | Run 2, words + one clean-up line |
| L.10 | "At least 7 days before" a change to the Terms; 30 days before closing | **PASS** | – | Nobody has agreed to `launch-1` yet, so edits until 3 Jan mislead no one. There is no notice feature: from 3 Jan Aditya must post the notice himself (goes in the runbook) | – |
| L.11 | Promises that held | **PASS** | – | No payments or food orders in the app; nothing goes live without its checks; the flat isn't on any public page as a field; a host's number needs sign-in; the reporter is never shown; RWA totals blank under 5 hosts; Excel any time; backups encrypted, 30 days; only the companies named in Privacy §6 are contacted | – |
| L.12 | English and Hindi say the same | **FAIL** | Should fix | Food declaration in Hindi leaves out the Act, the label details and "doesn't take orders". Children's boxes say "age group" in English, "age" in Hindi | Run 2 for the declaration. A child sentence only with L.1's new version |
| B.1 | Legal Brief 4A–4J and its §6 documents | **BLOCKED** | – | The file isn't in the repo and wasn't attached | Aditya: attach the Legal Brief |
| B.2 | Food: no **food page** live without Aditya's FSSAI approval | **PASS** | – | Ten routes tried by app and direct database call; all refused | – |
| B.3 | Food: no food business live without that approval | **FAIL** | Blocker | **SEC-2.** Details with Aditya | Run 2 (S) |
| B.4 | Lawyer rows 1–69 sorted | **PASS** | – | See "What only the lawyer can answer" below: 17 before launch, 17 keep something shut, 33 can wait, 2 closed | – |

### Part C · Locked rules

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| C.1 | 1 · Host operations first | **PASS** | – | Host Today opens on Mark attendance, Fees, Message | – |
| C.2 | 2 · Free | **PASS** | – | No price or upgrade wording; a unit test bans it (`src/i18n/messages.test.ts:100`) | – |
| C.3 | 3 · Copy and Share on every message, Excel any time | **FAIL** | Should fix | No Copy on the absent-child message and the fee reminder. Tiffin payments are in no Excel | Run 2 if time (S) |
| C.4 | 4 · Three big actions, 3 taps | **PASS** | – | Attendance 2 taps, mark a fee paid 3. "Write your own" message is 4 with several classes | – |
| C.5 | 5 · Never touches money | **PASS** | – | UPI opens the host's own ID; only the host can mark paid; the payment tables are read-only to app users | – |
| C.6 | 6 · No made-up numbers | **PASS** | – | Every count comes from the database; `/dev/ui` answers 404 on Production; example rows exist only in the admin import template | – |
| C.7 | 6 · No untrue wording around them | **FAIL** | Should fix | "We show classes that fit" (onboarding) and "Tell neighbours": the typed text never reaches a neighbour | Run 2 (XS) |
| C.8 | 7 · Never flat + child's name + schedule together | **PASS** | – | Checked screens, previews, posters, alerts, downloads, addresses, certificate, tiffin link, clubhouse message. One private card shows a parent their own child, the time and the host's flat after a trial is accepted (Later) | – |
| C.9 | 8 · Badge words | **PASS** | – | Both languages searched. No host, page or food is called verified, safe or best | – |
| C.10 | 9 · Food: declaration ticked, no meat or fish | **FAIL** | Should fix | **SEC-3** (declaration). Meat and fish words typed in Hindi or Hinglish pass the food-page filter | Run 2 (S) |
| C.11 | 10 · Tower, never flat | **FAIL** | Should fix | No screen shows a stored flat. But a flat or phone number a host **types** into her page name, item or, by direct call, About text shows to everyone. Live pages today: none has one | Run 2 (S), same guard as SEC-2 |

### Part D · Security since 19 Dec

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| D.1 | 28 new tables | **PASS** | – | Row security on for all; nothing granted by default; 10 kinds of user tried read, insert, update, delete. All 88 tables have it on | – |
| D.2 | 118 app-callable functions | **FAIL** | Blocker | 117 pass. **SEC-1** is the other. All have a fixed `search_path`; six new ones work signed out and give no flat, phone or child | Run 2 (S) |
| D.3 | Can one person read or change another's data? | **PASS** | – | No way found, as visitor, resident, other host, other parent, deleted user, or admin with an expired code | – |
| D.4 | Two more page-control gaps | **FAIL** | Should fix | **SEC-4, SEC-5.** Details with Aditya | Run 2 (S), with SEC-1 |
| D.5 | A test for every new table | **FAIL** | Later | One closed table, `private.host_agreement_since`, has no test naming it | Run 2 (XS) |
| D.6 | Database tests on a fresh copy | **PASS** | – | 3,285 of 3,285 | – |
| D.7 | Six switches Off | **PASS** | – | All six read `off` on Production. App and server: the `@critical` Off tests passed in run 51389596332. Database: direct calls refused with each Off and all Off. People can still download or take back their own old answers, by design | – |
| D.8 | Switched On, then Off again | **PASS** | – | Saved data stays hidden; tests S13b-9 and S13d1-1, and direct calls | – |
| D.9 | Admin sign-in and log | **PASS** | – | Second factor and the 12-hour limit are checked in the database. Every admin function that changes something writes `audit_log`. One admin, with a second factor, on Production | – |
| D.10 | Earlier findings F2–F4, F6–F9 | **PASS** | – | Fixes still in the code, unit tests pass (all green today). `pnpm audit`: 2 high, both the ones accepted before (in parts the app never uses). F2's 60-second code expiry: H.3 | – |
| D.11 | F5: test numbers with fixed codes | **BLOCKED** | – | Still on until the clean-up. **A Blocker if still on at launch** | Aditya: 2 Jan evening, after the phone test |
| D.12 | Content rules (CSP) on Report-Only | **PASS** | – | Accepted for 3 Jan by the brief. 0 reports in 7 days, but with almost no visitors that proves little | – |
| D.13 | Git history: secrets | **PASS** | – | 278 commits: placeholders only | – |
| D.14 | Git history: personal data and screenshots | **PASS** | – | Numbers are the known test ones. 103 of 769 screenshots looked at, some from every folder: invented names only | – |
| D.15 | Backup files in a private place | **FAIL** | Blocker | Approved in Q4; not done | Run 2 (S), before the first resident |
| D.16 | `main` protected | **PASS** | – | Rule active: "Merge gate" required, no force push, no exceptions | – |

### Part E · Outside services

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| E.1 | Sentry on the server only | **FAIL** | Should fix | Confirmed: `src/instrumentation-client.ts` starts it in the browser once the DSN is set. It cleans numbers, emails and flats, but not names inside an error text | Run 2 (S) |
| E.2 | PostHog: what really leaves the phone | **PASS** | – | 28 events on about 20 screens, signed out, parent and host: no name, phone, flat, child or search text; no replay, no autocapture. Page title and address are sent, with IDs removed. Matches Privacy §6, except "a few actions" (L.9) | – |
| E.3 | `more_row_tap` | **FAIL** | Later | It is on the allowed list, but also carries the full address of the More page. No personal data | Run 2 (XS) |
| E.4 | Any company contacted that Privacy §6 doesn't name? | **PASS** | – | None seen while running, none in the code | – |
| E.5 | Vercel's free plan | **BLOCKED** | – | The team is on Hobby, which I believe is for personal, non-commercial use, while hosts here earn money. I could not open Vercel's page to confirm | Aditya: read Vercel's Fair Use page, or ask their support |

### Part F · Ready for a bad day

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| F.1 | `docs/RUNBOOK.md`: data breach | **FAIL** | Blocker | The file doesn't exist | Run 2 (S) |
| F.2 | Runbook: child-safety report | **FAIL** | Blocker | The file doesn't exist | Run 2 (S), then the lawyer reads it |
| F.3 | Runbook: app down or a bad release | **FAIL** | Should fix | Must say: on Hobby, Vercel can roll back **one** version only (Vercel docs) | Run 2 |
| F.4 | Runbook: lost admin phone | **FAIL** | Should fix | Only one admin exists, so a lost authenticator locks Aangan's admin | Run 2 |
| F.5 | `docs/PILOT.md` texts | **FAIL** | Blocker | "Only you and I can see them" isn't true, and a parent who doesn't reply counts as a yes. Don't send these texts. List below | Run 2 (S) |
| F.6 | Tested backup | **PASS** | – | Restored and compared every night (0.4). A restore by hand has never been recorded: H.8 | – |

### Part G · Loose ends

| # | Item | Result | Severity | Evidence | Next step |
|---|---|---|---|---|---|
| G.1 | Onboarding asks interests and children's ages | **FAIL** | Should fix | Confirmed: saved, never used. Aditya said stop asking | Run 2 (S) |
| G.2 | iPhone page-load hang | **PASS** | – | 120 loads in the iPhone engine (Profile and Hindi attendance, 30 each on normal and slow 4G): none hung. Slowest heading 2.2 s, slowest full load on slow 4G 4.4 s. Not a real iPhone: one check in the phone test | – |
| G.3 | Two "Tell neighbours" texts on Production | **BLOCKED** | – | 2 rows, not read by me. Only the admin can see them | Aditya: Admin → Asked for; look for a child's name or a flat |
| G.4 | Accessibility | **FAIL** | Should fix | Attendance rows hide the parent's absence note from screen readers; quick filters use the wrong state; `/host/more` has no main heading. Empty My activities is already fine | Run 2 (XS each) |
| G.5 | Date boxes | **FAIL** | Later | The phone always sends year-month-day, so nothing gets swapped. A host can still misread mm/dd. Weakest: tiffin start date, which has no limits | Limit on tiffin start (XS); the rest later |
| G.6 | Old text | **FAIL** | Later | The "coming in a later update" line is never shown (remove it). An ended or cancelled event still says "You're going" | Run 2 (XS) |
| G.7 | Test pages on Production | **BLOCKED** | – | 5 open pages, 3 live, 8 live photos, no food page | Aditya: 2 Jan evening (steps below) |
| G.8 | Docs | **FAIL** | Later | `PHONE-TESTS-MAP.md` has no rows for steps 134–143 (144–147 are there). `SEGMENTS.md` milestones are old. Old web address in `PHONE-TESTS.md` lines 8 and 281 | Run 2 (XS) |
