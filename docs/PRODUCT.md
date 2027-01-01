# Aangan Haat · Product map (flows + screen inventory)

Written in S9d (12 Dec 2026), from the code on `main` after S9c plus S9d. This lists what **exists**, not what is planned
(plans live in `SEGMENTS.md`, rules in `DESIGN.md`, data and security in `ARCHITECTURE.md`). Update it whenever a segment
adds, removes or renames a screen. **S-IA (21 Dec 2026):** checked against all 126 `page.tsx` / `route.ts` under `src/app`; missing rows added. Planned screens: `docs/plans/IA-replan.md`.

## Who uses it
- **Resident** (adult, 18+, of Tulip Violet): finds classes, food, services, made-at-home and events in the society.
- **Host** (a resident who runs something from home): runs it day to day: attendance, fees, messages, their public page.
- **Parent**: a resident whose child attends a class; sees that class's attendance and fees.
- **Admin** (Aangan team, server-checked role + authenticator code): checks pages, flats, FSSAI numbers, requests.
- One account can be resident and host. The pill in the top bar names the other side (**Host** or **Resident**) and changes sides in one tap; the last view is remembered. Children never sign in.

## Core flows (each ≤ 3 taps from its start screen)
1. **First visit (R3a, 26 Dec 2026)** → the page the person opened, at once, without questions. On a first visit "हिंदी में देखें" stands
   under the title. Language and Bigger text can be changed at any point (the small हिं A+ button in the top bar).
2. **Sign in** (no passwords): the mobile number first (SMS code), Google and email under it. Google stands first on a phone that
   used it last, Face ID / fingerprint (passkey) on a phone that has it. Then, once: name, tower (optional) and the two ticks on one screen.
3. **Resident discovers**: Home → one search or a category chip → compact card → listing page → free trial / WhatsApp the host.
   Save with the heart; Saved tab lists them. No results → "Didn't find it?" demand box.
4. **Host sets up (R4a, 27 Dec 2026)**: 8 steps, food 9. Without an account: what do you run → name and tower → the first
   batch or item → photos → "Host states". Then sign in, once: mobile, code, name and ticks. Then the flat → food only: "Food
   safety" (FSSAI number and six ticks) → **Check and send** (the page as neighbours will see it, Host Agreement, "Send for
   checking"). What someone typed or picked stays on the phone until it is saved: after Back, sign-in, a closed app or no internet.
   Someone signed in, or with a confirmed flat, gets fewer steps, and "Step X of Y" counts only theirs.
   **Aditya checks** the page's words ("Page is fine"), photos and flat, for food the FSSAI number too. After the last yes the
   admin screen offers a ready WhatsApp message to the host. The host sees his note with **Go live** on Today and My page:
   one tap, and the page is public. Then one next step: Share on WhatsApp, with Copy beside it. The database refuses "Go live"
   while a yes is missing. Hide, open again and publish again stay one tap, without a second check.
5. **Host's day (R2a, 25 Dec 2026).** Four tabs: **Today · Students · My page · More**. The second tab reads **Orders** for food and things made at home, **Jobs** for services, **People** for a host with two kinds of work (with a switch at the top); a host with only events has no bar yet.
   **Today is for the person, not the page:** all their pages together. First the class that runs now or next, with its notes from parents and **Mark attendance**; then Fees and Message; then **Waiting for you** (trial requests, "Neha says paid", photos not accepted, trials to finish); then the day's other classes, each with its own Mark. A kitchen leads with **To make** and Add order; services and things made at home with today's jobs or orders and Share my page. A host with classes and a kitchen sees both, and the Fees tile shows both numbers.
   **Students:** a find box, a chip for every batch, one line per student ("parent hasn't joined", "Not paid yet" only where true). A batch chip shows the batch's card: days, time, fee, seats, next class, Mark attendance, Change time, Extra class, Message, Edit.
   The three big actions: **Mark attendance** (one tap per child, Undo bar, "All present", reasons,
   make-up child from another day, tell parents on WhatsApp) · **Fees** (dues; **Mark paid** turns into UPI / Cash, with Undo; remind one or all on WhatsApp or by Copy; earlier months;
   Excel) · **Message** (what to say, to which batch, one button; then WhatsApp / Copy).
   **Message, Change time, Extra class (R2b part 2, 26 Dec 2026): one screen each, one button, and saving always tells the parents.** The button says what it does and to how many: "Cancel class and tell 12 parents". Under it: "3 on Aangan · 2 on WhatsApp". The change and the message happen together or not at all; a second tap or a lost connection never does either twice.
   · **Message**: the next batch is chosen. Write my own · No class · New time · Extra class · Holiday. The text is ready; "Change the words" opens it. **Last time** offers the host's own last message to the whole batch again, and says when a date in it is over. "All my classes" means this page only.
   · **Change time**: **Only this day** (the weekly time stays) or **Every week** (from next Monday; this week stays; with different times on different days the host picks the day). Until that Monday every weekly time says "From Mon, 28 Dec": class page, waitlist, My classes. A one-day change that is already set stays, and the screen says so. Edit batch still changes this week too, and says that.
   · **Extra class**: opens on the next free day, the time filled in.
   · **The "sent" screen** (`/host/message/sent`): who got it in the app, one WhatsApp button per parent who isn't on Aangan, WhatsApp and Copy for the group, "Class is on after all" after a cancelled class. It has its own address, so it is still there when WhatsApp closed the app.
   · **20 messages a day**: the class is saved all the same; the screen says that no alert went out and offers WhatsApp and Copy.
   **Extra class (S10b, R2b)**: Today with no class → "Extra class today", or a batch → Extra class → day (next free day chosen, up to 60 days
   ahead) → time → **Save and tell parents** → parents see "Extra class · {date}, {time}". One date only; the weekly
   days stay the same. Undo: Message → No class on that date.
   **Clear a mark (S10c)**: an Absent child's reason row has "Not marked" (a Present child: tap → Absent → Not marked).
   No alert. **Back from Message (S10c)**: Message → New time / Extra class → ← returns to Message.
   **Your classes (S10d)** moved from Today to the Students tab in R2a: Students · Edit · Extra class (any date ≤ 60 days) on each batch's card. Message also offers "Extra class".
   **Second class, waitlist, fee pause (S13c; since R4b three tools of their own in Extra tools: Second class or a few students · Waitlist · Pause a fee; class hosts)**: Extra class also offers days that already have the class
   ("2nd class", at most 2 extra a day, never overlapping) and **Chosen students** (tick list; only they are on the list, only
   their parents see it and only those parents are ticked in Message). Each second class is its own line on Today and in Mark
   attendance, with its own marks, Undo and "Tell absent parents". Per-class fees count both marks; monthly fees don't change.
   Parents see "2nd class · Sat 26 Dec, 6–7 PM", one line per mark; at most one "present" alert a day. Cancelling a day keeps
   the second class on; a holiday removes it if unmarked. Remove one on Change time → Coming up, until someone is marked; the button tells the parents.
   Trials stay on Today until done ("After the class → Enrol / Not this time"). Mark attendance: children whose parent sent a
   note show on top; the button reads "Mark other {n} present". Host bar always visible (hidden only while typing).
   Every host: a pill in the top bar names the other side; one tap switches (R1). **Extra tools (R4b, 28 Dec 2026)**: every host with a page has them in More › Extra tools, one switch and one
   line each. Off for new hosts, On for whoever uses a tool already, and the poster stays On for every page that had it. "Turn on" opens the
   tool's first step; then the tool stands on the screen of its job, marked **New** until opened once. Off hides, it never deletes. A tool is
   offered only when the host's own records give a reason: first at the moment of need, else one regular reminder (rules below). **Age range (S10d)**: a batch can be
   "Ages 5–10"; the feed filter matches any overlap; a trial outside the range warns "Book anyway?" and the host sees the
   child's age group.
6. **Parent** (R3b): Home shows the child's day: today's class with its real time, **Can't come?** (Running late · Absent today · On leave, 2 to 3 taps) and **Pay** for a fee that is due (2 taps). My classes → the class page: fees, attendance, "Remove us from this class".
   **Free trial (S10, R3a)**: listing page → "Book free trial" with its day → sheet: day, child first name + age band, consent
   box → Request trial → (sign in: mobile, code, name and ticks; Google and email also add a mobile) → sent by itself.
   Until the parent has agreed, the request waits on that phone only, for one day at most → host Accepts on Trial requests → parent sees the host's tower +
   flat + note in My classes → after the class the host taps Enrol → the child is on the class list, first due shows.
   S10c: the accepted trial has "WhatsApp {host}" to agree details (the parent's number never goes to the host).
   **Class cancelled (S13g1)**: the host cancels, sets a holiday, changes the time or ends the class → Aangan alerts the person
   who asked once (never a child's name or flat; Undo sends nothing); their card and Updates say so → "Ask for another day" →
   the same child asks again. After a class that took place there is still only one free trial per child and page.
   **Competition (S13d2, Off at merge)**: the host ticks "This is a competition" on a children's event → a parent says Going, enters their
   child by first name with their own yes (`child-4`) → after the start the host saves Took part, 1st, 2nd or 3rd → she sends the
   family a WhatsApp message with the link → the parent opens and saves the certificate. Take back deletes the name and the result.
   **Phone alerts (S10c)**: Profile → Phone alerts → "Send me a test alert" (this phone only, 5 a day).
6a. **Food (S11a)**. Seller: My page → Menu (add item: name, price + unit, Veg / Contains egg, allergens or "None of these", keeps/made fresh, max a day) → FSSAI (guide with 6 steps and the FoSCoS link; enter the 14-digit number → "being checked") → Declaration (6 ticks, all required) → Publish once the admin has checked the number. Food Today = **Add order · Payments · Message**. Add order: name + tower (flat optional, only she sees it) → how many of each → pickup → Save (≤ 3 taps); the day's prep list sums them (Copy / WhatsApp); each order: Ready · Collected · Paid (UPI / cash / other). Payments: unpaid orders of the last 30 days with a UPI request to share. Excel export. Resident: food page → menu (mark, allergens, "N left" / "Sold out") → Order on WhatsApp → pick how many + pickup → WhatsApp opens with items, total, pickup, their tower and flat; nothing is stored by Aangan. Custom order (date, size, flavour, note). Order again repeats the last order from this phone.
6b. **Food extras (S11a Part F)**. A food page needs **at least one menu item on** to go live. **Follow a kitchen** (signed-in residents, on a live food page): one tap; unfollow from the page or Profile › Kitchens you follow. At most one alert per kitchen per day, only with phone alerts on, only when she publishes a special menu or taps "Tell followers". The seller sees only "12 neighbours follow", never who. **Festive / weekly menu** (Your page › Festive or weekly menu): pick items, name, order-by date + time, end date → Save (draft, items hidden) → Publish (items on, followers alerted). The page shows "Christmas menu · order by 22 Dec, 6 PM"; after that, "Orders closed"; after the end date the items switch off by themselves. **Tiffin roster** (Your page › Tiffin roster): plans (meals a day, days, monthly price), subscribers (first name + tower; flat optional, only she sees it), an invite link per subscriber (WhatsApp, works once). A linked resident sees their tiffin in My classes (My orders without a class) and sends a skip (one day) or pause (from–to) — a notice, never an order — then "Also tell on WhatsApp". Skips and pauses take the tiffin off that day's prep list. Monthly dues (one row per subscriber per month, plan price) sit in Payments with Paid (UPI / cash / other); no reminders.
6c. **Services + made-at-home (S11b)**. Host: My page → Your services / Your items (name, price, per what or how long, note; made: N in stock **or** made to order · ready in N days, one optional page photo) → services: Where (at my home in her tower / I come to your home) → Away until a date (request button off, clears itself after the date) → Publish (needs ≥ 1 item on). No-go services (daycare, medical/therapy, medicines, alcohol, money, renting, second-hand) and, on made pages, food are refused with a plain sentence. Today = **Log jobs / Add order · Payments · Share my page**. Log: name + tower (flat optional, only she sees it) → how many → date → Save (≤ 3 taps); Open → Done → Paid (UPI / cash / other); made stock goes down when she logs, back if she deletes. Payments (30 days), Excel export, kept 180 days. Resident: page → items (tower only, never the flat) → Request / Order on WhatsApp → pick items, date, place, flat → WhatsApp opens to her number with it all typed; nothing is stored.
6d. **Report this page (S12a, limits S12c)**. A quiet "Report this page" link at the foot of every public page → `/report/<code>`. Signed in only; one report per person per page; 5 a day (all reasons). Reasons: Child safety · Wrong or misleading · Food safety · Something else, plus optional words (phone / flat numbers scrubbed). **Child safety pauses a live page at once** (reply within 6 hours, during reply hours), except: (a) the page had 2 automatic pauses resumed with no finding in 30 days (page hold), or (b) S12c **reporter hold**: this account had 2 child-safety reports closed with no finding (Resumed / No action) in 30 days. Held reports are still filed with the 6-hour clock and shown red on `/admin › Reports`; the reporter sees "We'll check it within 6 hours, during reply hours" and is never told about a hold. **S12c: 2 child-safety reports a day per account**; the 3rd shows "You've sent 2 child-safety reports today. We're checking them. If a child is in danger right now, call 112." + a Grievance Officer link, files nothing and leaves the page live. Other reasons: page stays live, reply within 24 hours. The host sees only "Paused while we check a report", never who or why. Nothing happens on its own when the clock runs out: the report turns "Overdue" on `/admin` and the page stays paused until Aditya decides (Resume · Keep paused · Unpublish · Close, no action). **S-AUDIT 2a (24 Dec 2026):** only an admin lifts a pause by Aangan, or an Unpublish with the reason child safety. Until a child-safety pause is lifted the host can't publish another page, or add or change an event (cancelling works). "Keep paused" on a child-safety report always leaves child safety as the page's reason. Every report or complaint sends one alert at once to each admin phone with alerts on ("Something new in Admin. Tap to see."), day or night.
6e. **What a page may say (S-AUDIT 2a, 24 Dec 2026)**. Names, "Other", About, timings, items, batches and events are checked when typed and when published. Food for sale belongs on a food page, so service and made-at-home pages refuse food words, and class and event pages refuse words that sell food ("Baking class" and "Biryani workshop" are fine). Meat and fish words are refused in English, Hinglish and Hindi. No phone or flat number in public words. The message names the word and says what to do. A page that was ever live keeps its type. A person's name can't be a phone or flat number, because the first name shows on their page.
7. **Admin**: console → drafts, pages, flats, photos, requests, grievances (with private notes), demand, ideas and kits, the FSSAI guide, import, audit log.
   S-AUDIT 2a: phone numbers show their last 4 digits; "Show number", a flat document and an FSSAI file ask for a reason first and are logged.
   S10c: demand rows can be deleted with a reason (child's name · flat or phone · other); the audit filter lists every action.

## Screen inventory

_R1 (24 Dec 2026): the Courtyard look on every screen (`DESIGN.md`). No screen moved and both bottom bars kept their tabs.
New shared parts: the **हिं A+** button and its sheet (language, Bigger text) on every screen; the **Host / Resident** pill;
**one card that asks something per visit** (home screen from the third day, phone alerts, Face ID; "Not now" rests, the
second "Not now" is the last; consent, safety and "Is that you?" are never in that line); one date box that shows the day in
words; friendly screens for a missing page, no internet and a screen that didn't open._
_R2a (25 Dec 2026): the host's side has four tabs. Every row that moved, with its new place: `docs/plans/redesign/R2a-rows.md`._
_R3a part 1 (26 Dec 2026): Home without questions, sign-in with the mobile first, name, tower and ticks on one screen, and a new
weekly time that is true on every card. Every row with its new place: `docs/plans/redesign/R3a-rows.md`._
_R4b part 1 (28 Dec 2026): Extra tools for every host, offers with a reason, one regular reminder. Every row with its new place:
`docs/plans/redesign/R4b-rows.md`. When a tool is suggested (all in the database, `host_extra`):_
- **Moment of need, on that screen:** a full class → Waitlist · a day that has the class → Second class · away 7 days or more → Pause a fee · two
  children of one parent → Discounts · "0" typed as the fee → Per-class fees · the same customer on 5 days in two weeks → Tiffin list · 14 days
  before a festival in the app's list (`src/lib/host/festivals.ts`, 2027; **2028 must be added by Dec 2027**) → Special menu · 3 openings from the
  host's WhatsApp links → Poster · 4 marked classes → Levels · 10 families → Families and offers (the last two only while Aditya's switch is On).
- **Regular reminder:** only class and food hosts, only back on Today after a finished job, not before day 14 and 5 days of real work, at most every
  15 days, never on Mark attendance, never offline, never while a trial, a parent's note or "I've paid" waits. No reason, no reminder.
- **Answers:** Turn on · Not now (15 days, then 30, then never) · Don't remind me (final, for every tool). One question per visit, whatever its kind.
- **On but not used for 30 days:** one offer to hide it, once. "Keep it" is final.
- **After Mark attendance (★ R4b-b):** the reminder waits until "2 marked present · Undo" has gone, and comes only if the host has touched nothing since.
  A touch, a key or leaving: no question, and it doesn't count as asked.

_F2 (1 Jan 2027), the front door: every page has a painted sign (page, WhatsApp picture, My page, poster, set-up's name step); a host can change the page's name; a guest's button on a kitchen, service or maker page says "Order on WhatsApp" and sign-in brings them back to the open order._
- **The sign** is painted only from the kind, the name, the host's first name and the tower or clubhouse. Rules: `docs/DESIGN.md` › The sign.
- **Changing the name** (`/host/name`): same word check and 60 letters as at set-up; the page's code never changes, so old links (they turn to the new address) and printed codes keep working; one line `page.renamed` in the audit log for a page that is or was live, without the words.
- **The picture WhatsApp shows** (`/og/p/<code>`): the sign, the host's first live photo beside it when there is one, who it is for, days and the price as before. Names in Hindi are drawn with joined letters (`harfbuzzjs`); a name in a script the font doesn't hold is left out, never drawn wrong; an emoji in a name is left out and its words are drawn. Every shared link asks for the new picture once (`SHARE_LOOK`).
- **A guest's order:** nothing is sent by sign-in. The sheet opens once; the person still picks and presses the button that opens their own WhatsApp.

_R4b part 2 (29 Dec 2026): the computer's wide layout, poster and certificate in the app's look, one tip on a quiet Today._
- **From 1024 px:** the same tabs, words, addresses and permissions, laid out in columns with the tabs on the left (PLAN.md part 7, "Wide layout").
  Nothing exists only there; below 1024 px nothing changed.
- **Tip on Today:** one of Aditya's published tips at the end of a quiet Today: nothing to mark now or within the hour, nobody waiting, nothing else
  asked in this visit, at most every 15 days. The phone remembers when a tip stood there and whether it was closed, not which. No count is sent.
  While no tip is published, none comes.
- **Neighbour test:** a preview with invented people only, `docs/plans/redesign/TRY-IT.md`; "Try it · fresh start" under GitHub › Actions resets it.

_R5a (30 and 31 Dec 2026): the complete test. No screen is new, moved or gone. What a person can notice:_
- **A new day:** the app that stood open since yesterday shows today as soon as it comes to the front. Typed words stay.
- **No network at Save:** every form keeps what was typed and says "Couldn't save. Check your internet and try again."
- **Back after marking** shows the marks; before, a marked class looked unmarked.
- **"Not marked yesterday"** opens yesterday's class, also when two or more are open.
- **Orders and jobs:** Delete asks "Delete it for good, with its payment note?" first.
- **A full class:** "This makes 11 for 10 seats. Add anyway?"
- **Sold out or away:** "You pay the host directly" stands there too.
- **Remind all** leaves out a parent whose payment was marked a moment ago.
- **What is tested, row by row:** `docs/plans/redesign/TEST-MAP.md`.

_R4a (27 Dec 2026): becoming a host in 8 steps, "Send for checking", one "Go live". Every row with its new place:
`docs/plans/redesign/R4a-rows.md`._
_V2a (18 Dec 2026): look and feel only (colours, number style, CSS motion). No screen, flow, tap count or wording changed._
Route groups: `(resident)` has the 4-tab bottom bar; `/host/*` has the 4-tab host bar (R2a; three tabs until 25 Dec 2026). "Guest" = signed out.

| Route | Screen | Who | Notes |
|---|---|---|---|
| `/` | Home (S-08) | guest, resident | search, chips, feed; guest gets Sign in button. R3b: for a parent who confirmed a child, above the search: today's class per child, "Can't come?", fees that are due with Pay, one line while a question waits; nobody else sees any of it. The chip **Saved** beside the greeting. R3a: "हिंदी में देखें" on a first visit; "Run something from home?" as one light violet strip below the last listing, above "Need help?" (R5b), not for a host; the search knows everyday words ("khana", "dinner", "food" find every kitchen; "for", "ka" are not searched, R5b); "Trending" from 40 live pages. A card whose class gets a new weekly time says "From Mon, 28 Dec: …" and names this week's class at the old time |
| `/host/insights` | This month (S13a) | host | per chosen page: ≤ 4 cards from her own records; 1st–7th: last month's summary (Copy / Share / Excel); one published tip. From My page and More; not for event pages. V2b: the "Not marked paid" card = what Payments lists (last 30 days), the month only in the monthly summary |
| `/host/ratings` | Ratings and milestones (S13e) | host | live page; from My page and More › Grow. Below 5 ratings only the count; from 5 the average + 3 private averages; recommendations; private milestones from her own records; "Ask Aangan to check". Never a name, date or single rating. "Milestones" while ratings are Off |
| `/host/tips` | Tips (S13a) | host | published growth tips only (admin publishes); from More, This month and the tip on Today (R4b) |
| `/admin/tips` | Tips (S13a) | admin | 8 drafts → Publish / Unpublish / Edit (en + hi), audit-logged |
| `/search` | Search results | guest, resident | S13f: under “What neighbours are asking for”, a signed-in person also sees "3 or more from Tower B2" (from 3 different people there; one tower at most; never how many) |
| `/saved` | Saved | resident | R3b: not a tab any more; the chip on Home leads here, ← leads back |
| `/activities` | My classes (My orders for someone with only a tiffin plan) | resident / parent | R3b: questions about a class first, one at a time ("1 of 2"), then the child's day and every fee that is due, then classes, this week, trials, orders. S13f: **This week** on top (today + 6 days, India time) when the week holds 2 or more different things: a child in a class, an accepted trial, an event (Events On). Child's own days, changed times, Extra / 2nd class, Cancelled, On leave, Absent. First 5 lines, then See all. No flat, phone or fee. S13d1: "You're going" rows on top (date, time, place, how many, Cancel) until the event is over; Cancelled or paused is said on the row. S13d2: a competition stays 7 days after it ends for someone who came with children, so they can enter a child or open a certificate |
| `/activities/[enrollment]` | Parent class page | parent | R3b: Now (when, "Can't come?", what was sent, WhatsApp), Fees (this month open, older unpaid months behind one line, each paid on its own), This month and the last 90 days. Drawn on the server |
| `/activities/rate/[code]` | Rate a class (S13e) | parent, adult student | only after 4 "Present" marks on that page; overall 1–5 stars + 3 optional private scores; no text box; Change / Remove. Works without JavaScript. Anyone else: not found. Needs the admin switch On |
| `/activities/progress/[enrollment]` | {child}'s progress (S13b) | parent, adult student | first one unticked box (`child-3`) + Save, per child and class; then levels reached and badges with dates, and **Stop**. Attendance badges (10 / 25 / 50 / 100) are counted live, never stored. Works without JavaScript. Anyone else: not found. Needs the admin switch and the host's tool On; while either is Off it says only that something is kept, with Stop. Row "{child}'s progress" on the class page, above Rate |
| `/profile/ratings` | Your ratings and recommendations (S13e) | resident, host | what you gave (Change / Remove, also while the switches are Off) + classes you can rate, including ones you left. Row in Privacy & data only when there is something in it |
| `/waitlist/[batch]` | Join the waitlist (S13c) | resident | full class + Waitlist On; child's first name + age group + one box (`child-2`), or "Me"; a seat opened → the class page. My classes shows "On the waitlist" + Leave. Never a place in line or a count |
| `/ideas`, `/ideas/[slug]` | Ideas to host | resident | S13f: the same "What neighbours are asking for" list under the ideas; left out when nobody has asked |
| `/updates` | Updates | resident | R3b: "For you to do" (questions, answers, fees that are due with Pay), "News" (host's messages, changed and cancelled classes, never folded), "Present" (one line per day). S13g1: a cancelled trial class shows here too, without the address |
| `/profile` | Profile | resident, host | R3b, eight rows: you · flat · Bigger text · Alerts · "Run something from home?" (no page yet) · Need help · Help, complaints & terms · Privacy & data (opens in place). Above them the switch to the host view (hosts), below them kitchens you follow and Sign out. S-IA build: page card, This month, Tips and Extra tools moved to `/host/more`; account + privacy rows are one component (`AccountGroups`) shared with `/host/more` |
| `/host/more` | Host More (S-IA build, R2a) | host | the fourth tab; 3 groups: **tools** (Extra tools *(n on)*, R4b: for every host with a page · Offer text and Families list, S13b · Your events, S13d1, each only while its own two switches are On · Learn for hosts · **Ask for the clubhouse**, S13d2 · Start another page) · **You** (name · tower · flat · Alerts · Bigger text) · **Help and your data** (Need help · Help, complaints & terms · Privacy & data, one door for download, what you agreed to and delete · Admin for the admin · Sign out). The page's card, This month and Ratings moved to My page in R2a. One `more_row_tap` event per tap (row id only) |
| `/host/more/tools` | Extra tools (R4b) | every host with a page | "Free, like everything here." once, then one line per tool. Off: **Turn on**. On: a switch, and where the tool lives. **Class:** Waitlist · Second class, or a few students · Pause a fee · Discounts · Per-class and one-time fees · and, each only while its admin switch is On, Levels and badges · Families and offers · Events. **Food:** Tiffin list · Special menu. **Every page:** Poster and QR. A tool whose admin switch is Off is not named, on the screen or in its data. No page → back to More |
| `/profile/settings` | Alerts | resident, host | alerts, Face ID (passkeys), admin row |
| `/profile/alerts` · `/flat` · `/name` · `/help` · `/legal` | Profile sub-screens | resident, host | |
| `/profile/data` (+ `POST /profile/data/export`) · `/consents` · `/delete` | Download my data · What you agreed to · Delete my account (S12a) | resident, host | Privacy & data group on Profile; delete has a 7-day grace with "Keep my account". S13d2: What you agreed to lists each competition entry with Take back, also with every switch Off |
| `/p/[code]/[[...slug]]` | Public listing page (S-09) | anyone | tower only, never flat number. S13e: "4.6 ★ from 12 parents" from 5 ratings, "On Aangan since…", "140 classes held" (from 10), "5 neighbours recommend" (from 5), Recommend button for a confirmed flat. Never changes any order. S13d1: "Coming up" rows for the page's events, each a link to `/event/[id]` |
| `/onboarding/host` (`?s=1` to `5`) | Set-up, before sign-in (R4a) | guest, host | kind and sort, with an example page → name, where, who for → first batch or item → photos → "Host states". Nothing leaves the phone before sign-in |
| `/onboarding/setup` (`?s=first · photos · states · flat · food · send · sent`) | Set-up, after sign-in (R4a) | host | opens the first step that is missing; a draft from before R4a too. **Check and send** shows the page, asks about you (and when, without batches), the Host Agreement once, then "Send for checking". `sent`: what happens next. After sending the address opens My page |
| `/welcome` · `/onboarding` · `/onboarding/resident` · `/language` | old addresses | anyone | open Home since R3a |
| `/signin` · `/mobile` · `/email` · `/continue` · `/name` · `/consent` · `/finish` | Sign-in | guest | R3a: the mobile box is on `/signin` itself (`/signin/phone` opens it and keeps `?as=` and `?next=`). `/signin/name` holds name, tower and the ticks; `/signin/consent` only the ticks, for someone who already has a name. Firebase / reCAPTCHA code loads only here |
| `/signin/updated` | "We've updated our terms" (S12b) | resident, host | anyone whose terms consent is `draft-1` / `pilot-1` sees it once before any signed-in screen: 5 lines, links, **I agree** (logs `launch-1` adult + terms rows) or **Not now** (signs out) |
| `/host/agreement` | Host Agreement tick (S12b) | host | R4a: a new page asks it on "Check and send". This screen: once before publishing again, and once for hosts whose page was live before S12b; 6-line summary, full text at `/host-agreement`, one box; the database refuses a publish without it. Food keeps its own §7A declaration |
| `/host-agreement` · `/ideas/disclaimer` | Host Agreement, Ideas disclaimer (S12b, `launch-1`) | guest | full English text + Hindi summary, as `/terms` |
| `/host/today` | Host Today (S-07, R2a) | host | all pages of the person together: the class now or next (or To make, or today's jobs) with its big action · two tiles · Waiting for you · later today · next days · one question per visit, or a tip on a quiet day (R4b) · help. From 1024 px classes left, waiting and fees right. R4a: a page that isn't live yet stands above the day (not ready · sent for checking · something missing), then Aditya's note with Go live, then Share. "Change" on the first card opens that batch |
| `/host/students` | **Students** (R2a), the second tab | class host | find box · batch chips (`?b=<batch>`) · one line per student · Add students · Add a batch · Excel. A tap on a student opens the **student card** (R2b; from 1024 px beside the list, `?s=<student>`): this month's fee and other unpaid months, attendance this month, the parent's WhatsApp or the join link, Edit, **Move to another batch** (same page only), Left the class, Remove from list |
| `/host/go/[batch]` · `/host/go/page/[id]` | Shortcuts (S10d, R2a) | host | set the right page, then open Students / Edit / Extra class, or that page's My page, list, Fees, Payments, Message or Add a batch. Own pages only |
| `/host/today/add` | old address | host | opens `/host/today/extra` (R2a) |
| `/host/today/extra` | Extra class (S10b) | host | one date (≤ 60 days, S10d), saved and told in one step (R2b). "Second class, or a few students" On (S13c, R4b): 2nd class on a class day, or Chosen students |
| `/host/attendance` | Attendance entry | host | opens the running batch |
| `/host/attendance/[batch]/[date]` | **Mark attendance** (S-10) | host | Undo bar; date / batch / make-up sheets |
| `/host/attendance/[batch]/[date]/tell` | Tell parents | host | WhatsApp bridge |
| `/host/attendance/[batch]/[date]/class/[slot]` (+ `/tell`) | Mark attendance for a 2nd class or chosen students (S13c) | host | same screen, its own marks; links to the batch's other classes that day |
| `/host/trials` | Trial requests (S10) | host | Accept / Decline, then Enrol / Not this time. S13g1: a trial on a cancelled day stands under "Class cancelled" with no buttons, and leaves the list the next day |
| `/host/batches/[id]/waitlist` | Waitlist (S13c) | host | in joining order; Offer seat shows the number + a ready message → Enrol or Remove; Share waitlist link |
| `/host/batches/[id]/levels` | Levels and badges (S13b) | host | pick a ready list (by category), copy from another class or write your own (≤ 10); then tap a student → tap a level (Undo), 3 fixed badges. By name, never by level. No yes: "Waiting for the parent's OK" + Copy / Share; the same words for "no" and "not answered". A reached level can be reworded, not removed |
| `/host/families` | Families list (S13b run 2) | class host | one line per family across her class pages: Asked for a trial · On a waitlist · In class · Left (90 days). Number and Message only where she already has them. Four fixed tags, tap on / tap off. Worked out live; a closed request is gone the same day. Needs the admin switch and her own tool On, otherwise back to More |
| `/host/campaigns` | Offer text (S13b run 2) | class host | In class or Left in the last 90 days → ready message (editable) + optional discount line → Copy, or Share to one family at a time on her own WhatsApp. Never a family tagged "Asked not to be messaged". Nothing saved, nothing sent by Aangan |
| `/host/events` | Your events (S13d1) | host of a class or event page | coming up, then past and cancelled; how many people are coming. A class host needs the admin switch and her own tool; an event page only the admin switch (row on My page) |
| `/host/events/new` · `/host/events/[id]/edit` | Add / change an event (S13d1) | same | one plain form, native date and time pickers. Every rule is checked again in the database. After a change of date, time or place with people going → the ready message. S13d2: an Event children can come to has one tick, "This is a competition" (Competitions On). Once a child is entered the tick, the kind and "Children can come" stay; once a result is saved the date and start time stay |
| `/host/events/[id]` | One event (S13d1) | its host only | people coming, seats left, interested (a number) · ready message (reminder, change, cancelled), Copy or Share to one family at a time · who's coming: first name, tower, "2 adults, 1 child" · Change · Cancel (asked once, can't be undone). Nothing she types is saved. S13d2: entered children's first names on their parent's row; **Results** once a competition has started; **Ask for the clubhouse** on an upcoming clubhouse event |
| `/host/events/[id]/results` | Results (S13d2) | its host only, once it has started | one line per entered child: first name, parent's first name and tower, and Not recorded / Took part / 1st / 2nd / 3rd. "Everyone took part" fills only the empty ones; one Save. Places can be shared. After saving: one WhatsApp message per family with the certificate links, never the place. Children who were coming but not entered are only a number, with a ready message. No export, no ranking. Needs Events **and** Competitions On |
| `/host/events/clubhouse` | Ask for the clubhouse (S13d2) | host of a class or event page | what for, date, from, until, about how many → a ready message in English or Hindi → Copy or WhatsApp (she picks the chat). `?event=` fills it in from her own upcoming clubhouse event, with real counts. Her flat is a blank she fills. Nothing is saved, sent or put in the address. No switch |
| `/event/[id]` | Event (S13d1) | anyone with the link | name, dates, tower or clubhouse, who it's for, price, "N seats left" / "Full", host's first name, Share, Report. Going (adults, children) needs sign-in and a mobile; Interested only sign-in. Never who or how many are going. Off, paused or cancelled = "not here", except for people who said Going. S13d2: a competition says "Competition". A parent who is Going with children gets **Enter your child**: first name + one unticked box (`child-4`), until 7 days after the event; their own entries with the result, the certificate and Take back. Never how many entered, a name or a result for anyone else |
| `/event/certificate/[entry]` | Certificate (S13d2) | only the parent who made the entry | child's first name, "Took part in" / "1st place in", event, date, "Recorded by {host}, {page}", Tulip Violet. **Save certificate** draws a picture on the phone (`aangan-certificate.jpg`). Everyone else, the host and the admin included: "not here". Gone 90 days after the event |
| `/host/trial` | Free first class switch + note (S10) | host | from My page |
| `/trial/mobile` | Add mobile before a trial (S10) | resident | R3a: someone signed in without a mobile or halfway through sign-up passes here; sets the return step, then the sign-in mobile screen |
| `/host/fees` | **Fees**, **Payments** or **Fees and payments** (R2b) | host | one list for all pages, a chip per page (`?p=<page>`), the month (`?m=`) for class fees, the last 30 days for orders, jobs and tiffin. Mark paid → UPI / Cash → Undo for 6 s · Parents say they paid · Remind all · Earlier months · Paid · No fee this month · one UPI ID per page · one Excel per page. A name opens the student card, or the order's details. From 1024 px a table with heads |
| `/host/fees/pause?e=&m=` | Pause the fee (S13c) | host | monthly fees, part of one month; dates → sum → Save; frozen once paid, waived or "I've paid" |
| `/host/message` | **Message** (R2b) | class host | one screen: what to say, the next batch chosen, the ready text, one button. `?batch=` opens that batch, `?kind=cancel` No class, `?kind=holiday` Holiday. S13g1: how many people have a free trial then is said after sending |
| `/host/message/sent?m=` | Sent (R2b) | the host who sent it | what one message reached; WhatsApp one by one, Copy, "Class is on after all". Another host gets Message |
| `/host/batches/[id]/time` | **Change time** (S6d, R2b) | host | Only this day · Every week; Coming up with Remove. `?cancel=1` opens Message › No class |
| `/host/name` | Page name (F2) | host | her sign, one box, Save; "Your link and QR code stay the same." From the pencil on My page's sign |
| `/host` | My page | host | **F2: starts with her sign as neighbours see it, and one pencil (the name).** R2a order: a chip per page · the page's state with Share, See it, Copy link · This month · What neighbours see · Page settings (UPI ID, poster, hide / close, another page). R4a: a page that isn't live shows **What's left** (only what the host still has to do, each line opens its screen), then **Being checked**, then "Go live" with Aditya's note; S10c tower card when the page's tower ≠ the confirmed flat's |
| `/host/pages` | Your pages (several per login) | host | |
| `/host/batches/new` · `/[id]` · `/[id]/edit` · `/[id]/time` · `/[id]/add` | Batches | host | `/[id]`: the batch's card, its students, changes that are coming, waitlist, archive. `/host/batches` is an old address and opens `/host/students` (R2a) |
| `/host/bio` · `/host/when` · `/host/photos` · `/host/states` · `/host/poster` | The page's parts | host | also from My page |
| `/host/publish` | Publish again | host | only for a page that was live before (hidden, taken down). R4a: for a new page this address opens set-up or My page |
| `/host/catalog` · `/item` · `/away` · `/jobs` · `/jobs/new` · `/payments` · `/share` | Services + made-at-home (S11b) | host | catalogue, Where, Away, job / order log, Share my page (`/payments` is an old address: it opens Fees with that page's chip, R2b); Today shows Add job / order · Payments · Share for these pages; `POST /host/catalog/jobs/export` = Excel |
| `/host/food/menu` · `/menu/item` · `/fssai` · `/declaration` · `/orders` · `/orders/new` · `/payments` · `/message` · `/drop` · `/tiffin` (+ `POST /host/food/orders/export`) | Food host screens (S11a, Part F) | host | menu, FSSAI guide + number, Food Seller Declaration, order log, food Message (`/payments` is an old address: it opens Fees with that page's chip, R2b), special menu, tiffin list; Today shows Add order · Payments · Message |
| `/tiffin/[token]` | Tiffin invite | invited resident | joins a seller's tiffin plan (S11a Part F) |
| `/host/batches/export` · `/host/fees/export` | Excel downloads | host | POST, no screen |
| `/host/qr` | QR code download (PNG / SVG) | host | from Poster; the code holds `/p/<code>?s=qr` |
| `/host/mobile` · `/join/[token]/mobile` | Add mobile, then back | host / invited person | redirects to the sign-in mobile screen with a return step |
| `/again` | "Try again" reload (S10e) | anyone | same-site Referer only; never resends an action |
| `/join/[token]` · `/claim/[token]` | Invite / claim links | invited person | |
| `/admin` + `/audit` · `/demand` · `/fssai` · `/guide` (S13g2: the FSSAI guide's 16 lines and "Checked on"; each save is a new version) · `/tips` (+ `/[slug]`) · `/drafts` (+ `/new`, `/[id]`) · `/flats` · `/grievances` (S13g2: To do / Overdue / Resolved / All, one kind at a time, and private notes the person never sees) · `/hosts` (S13g1: which hosts may need a call; counts and dates only) · `/ideas` (+ `/[slug]`; S13g2: add an idea or kit, delete a draft, start one from a fixed word on `/demand`) · `/import` (+ `/template`) · `/pages` · `/photos` · `/reports` · `/requests` · `/rwa` (S13g2 run 2: last month's totals for the RWA on one A4 page, nothing under 5 hosts) | Admin console | admin only (404 for everyone else) | every action writes `audit_log` |
| `/report/[code]` | Report this page | signed in (logged out → sign in) | S12a; S12c limits (6d) |
| `/contact` · `/privacy` · `/terms` | Static pages | anyone | |
| `/~offline` | No internet | anyone | shown by the service worker when there is no network; one button, Try again |
| any missing address | This page isn't here (R1) | anyone | one friendly screen for a wrong link, a closed page or a finished event; button to Home |
| `/dev/ui` | Component gallery | dev only | not linked |

## Sheets and bars that load on tap (S9d)
Mark attendance: Undo bar (its code is fetched on the first touch of the screen), date / batch pickers and "Add a child
from another day" (fetched when their button is pressed, then mounted closed so the tap only opens them). Home, Profile and
My page: Need help sheet (same). Home: filters sheet (fetched on press; mounted on first open). Listing page (S10): trial
sheet (R3a: fetched when the finger comes down on "Book free trial", drawn at once); photos full size and the two order sheets the same way. S11b: the Request / Order on WhatsApp sheet on service and made-at-home pages (fetched on press, then mounted). S13a: the "Help me set a price" sheet next to the batch fee, menu item and catalogue item price (fetched on press, warmed on touch). See ARCHITECTURE.md
decision log, 12 Dec 2026.


### "Unpaid" (V2b, Aditya 18 Dec 2026: one meaning everywhere it shows now)
Unpaid = **what Fees and payments lists for that page** (R2b: one screen, one chip per page): orders / jobs not marked paid with a date in the last 30 days (upcoming pre-orders included) and, for food, unpaid tiffin dues of this month and last. No database change: every screen reads the same functions (`food_unpaid`, `tiffin_dues`, `catalog_unpaid`).
- **Fees and payments**, a food, service or made page: lists them under "The last 30 days".
- Food / Service / Made **Today › Payments tile**: "N not paid" = the count of those rows.
- **This month** (current month view): "Not marked paid, last 30 days · N on Payments" with the ₹ total of the same rows.
- **Monthly summary** (1st–7th): keeps last month's own figure ("Not marked paid, from {month}"), labelled as that month.
- **Fees** (class): monthly dues ("Not paid yet" for the month shown); a monthly bill, not part of this rule.
- **Months before (R2b):** class fees still open from earlier months stand under "Earlier months · not paid yet" (months kept while the app ran, or where the parent says they paid). They are not in the number on Today; that is this month's.

### Paying, Undo and Move (R2b, Aditya 25 Dec 2026)
- **Never one tap.** "Mark paid" or "Yes, received" asks UPI or Cash. A second tap, or a second try after a lost connection, never pays twice: the database answers "already marked". If the amount changed in between, it asks again with the new amount.
- **Undo** (6 seconds, or later through Paid → the name) puts back exactly what was there, also that the parent said they paid.
- **Move to another batch:** only between batches of the same page. Attendance and this month's fee stay with the old batch; the new batch's fee starts on the 1st of next month. A student added today is simply switched. A full batch asks first. The parent's yes stays valid. The host can tell the parent on WhatsApp or by Copy.
- **A trial child marked Left** owes nothing for that month.
