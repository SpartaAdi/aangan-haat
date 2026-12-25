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
1. **First visit** → Welcome (3 cards) → "What brings you here?" → resident or host journey. Language and Bigger text can be
   changed at any point (the small हिं A+ button in the top bar, or Profile / More).
2. **Sign in** (no passwords): SMS code, email code, Google, or Face ID / fingerprint (passkey) → consent (first time) → name.
3. **Resident discovers**: Home → one search or a category chip → compact card → listing page → free trial / WhatsApp the host.
   Save with the heart; Saved tab lists them. No results → "Didn't find it?" demand box.
4. **Host sets up**: host journey builds the page first, signs in to save → page basics (bio, timings, photos, tower) →
   batches (days, time, seats) → add children (first name + age band) → publish (admin checks before it goes live; food also
   needs an FSSAI number and the Food Seller Declaration).
5. **Host's day (R2a, 25 Dec 2026).** Four tabs: **Today · Students · My page · More**. The second tab reads **Orders** for food and things made at home, **Jobs** for services, **People** for a host with two kinds of work (with a switch at the top); a host with only events has no bar yet.
   **Today is for the person, not the page:** all their pages together. First the class that runs now or next, with its notes from parents and **Mark attendance**; then Fees and Message; then **Waiting for you** (trial requests, "Neha says paid", photos not accepted, trials to finish); then the day's other classes, each with its own Mark. A kitchen leads with **To make** and Add order; services and things made at home with today's jobs or orders and Share my page. A host with classes and a kitchen sees both, and the Fees tile shows both numbers.
   **Students:** a find box, a chip for every batch, one line per student ("parent hasn't joined", "Not paid yet" only where true). A batch chip shows the batch's card: days, time, fee, seats, next class, Mark attendance, Change time, Extra class, Message, Edit.
   The three big actions: **Mark attendance** (one tap per child, Undo bar, "All present", reasons,
   make-up child from another day, tell parents on WhatsApp) · **Fees** (dues; **Mark paid** turns into UPI / Cash, with Undo; remind one or all on WhatsApp or by Copy; earlier months;
   Excel) · **Message** (template → recipients → Share to WhatsApp / Copy).
   **Extra class (S10b)**: Today with no class → "Extra class today" → (batch) → day (today, or "Another day" up to 60 days
   ahead since S10d) → time → Save → Message step 2 prefilled → parents see "Extra class · {date}, {time}". One date only; the weekly
   days stay the same. Undo: Message → Class cancelled on that date.
   **Clear a mark (S10c)**: an Absent child's reason row has "Not marked" (a Present child: tap → Absent → Not marked).
   No alert. **Back from Message (S10c)**: Message → Class cancelled / Time changed → ← returns to Message.
   **Your classes (S10d)** moved from Today to the Students tab in R2a: Students · Edit · Extra class (any date ≤ 60 days) on each batch's card. Message also offers "Extra class".
   **Scheduling (S13c, Extra tools, Off by default, class hosts)**: Extra class also offers days that already have the class
   ("2nd class", at most 2 extra a day, never overlapping) and **Chosen students** (tick list; only they are on the list, only
   their parents see it and only those parents are ticked in Message). Each second class is its own line on Today and in Mark
   attendance, with its own marks, Undo and "Tell absent parents". Per-class fees count both marks; monthly fees don't change.
   Parents see "2nd class · Sat 26 Dec, 6–7 PM", one line per mark; at most one "present" alert a day. Cancelling a day keeps
   the second class on; a holiday removes it if unmarked. Remove one on the class page → Change time for one day → Coming up, until someone is marked.
   Trials stay on Today until done ("After the class → Enrol / Not this time"). Mark attendance: children whose parent sent a
   note show on top; the button reads "Mark other {n} present". Host bar always visible (hidden only while typing).
   Every host: a pill in the top bar names the other side; one tap switches (R1). **Advanced features (S10d)**: since S-IA build on More › Extra tools (was a Profile card), On/Off for
   Discounts, per-class / one-time fees, Poster; Off for new hosts, On for hosts who already used the tool; a one-time
   "Want more tools?" card on Today after 4 weeks and 8 days of attendance. **Age range (S10d)**: a batch can be
   "Ages 5–10"; the feed filter matches any overlap; a trial outside the range warns "Book anyway?" and the host sees the
   child's age group.
6. **Parent**: My activities → class page → attendance and fees for their child; tell the host about leave.
   **Free trial (S10)**: listing page → "Book free trial · Thu 4:30 PM" → (sign in, add mobile if needed) → sheet: day,
   child first name + age band, consent box → Request trial → host Accepts on Trial requests → parent sees the host's tower +
   flat + note in My activities → after the class the host taps Enrol → the child is on the class list, first due shows.
   S10c: the accepted trial has "WhatsApp {host}" to agree details (the parent's number never goes to the host).
   **Class cancelled (S13g1)**: the host cancels, sets a holiday, changes the time or ends the class → Aangan alerts the person
   who asked once (never a child's name or flat; Undo sends nothing); their card and Updates say so → "Ask for another day" →
   the same child asks again. After a class that took place there is still only one free trial per child and page.
   **Competition (S13d2, Off at merge)**: the host ticks "This is a competition" on a children's event → a parent says Going, enters their
   child by first name with their own yes (`child-4`) → after the start the host saves Took part, 1st, 2nd or 3rd → she sends the
   family a WhatsApp message with the link → the parent opens and saves the certificate. Take back deletes the name and the result.
   **Phone alerts (S10c)**: Profile → Phone alerts → "Send me a test alert" (this phone only, 5 a day).
6a. **Food (S11a)**. Seller: My page → Menu (add item: name, price + unit, Veg / Contains egg, allergens or "None of these", keeps/made fresh, max a day) → FSSAI (guide with 6 steps and the FoSCoS link; enter the 14-digit number → "being checked") → Declaration (6 ticks, all required) → Publish once the admin has checked the number. Food Today = **Add order · Payments · Message**. Add order: name + tower (flat optional, only she sees it) → how many of each → pickup → Save (≤ 3 taps); the day's prep list sums them (Copy / WhatsApp); each order: Ready · Collected · Paid (UPI / cash / other). Payments: unpaid orders of the last 30 days with a UPI request to share. Excel export. Resident: food page → menu (mark, allergens, "N left" / "Sold out") → Order on WhatsApp → pick how many + pickup → WhatsApp opens with items, total, pickup, their tower and flat; nothing is stored by Aangan. Custom order (date, size, flavour, note). Order again repeats the last order from this phone.
6b. **Food extras (S11a Part F)**. A food page needs **at least one menu item on** to go live. **Follow a kitchen** (signed-in residents, on a live food page): one tap; unfollow from the page or Profile › Kitchens you follow. At most one alert per kitchen per day, only with phone alerts on, only when she publishes a special menu or taps "Tell followers". The seller sees only "12 neighbours follow", never who. **Festive / weekly menu** (Your page › Festive or weekly menu): pick items, name, order-by date + time, end date → Save (draft, items hidden) → Publish (items on, followers alerted). The page shows "Christmas menu · order by 22 Dec, 6 PM"; after that, "Orders closed"; after the end date the items switch off by themselves. **Tiffin roster** (Your page › Tiffin roster): plans (meals a day, days, monthly price), subscribers (first name + tower; flat optional, only she sees it), an invite link per subscriber (WhatsApp, works once). A linked resident sees their tiffin in My activities and sends a skip (one day) or pause (from–to) — a notice, never an order — then "Also tell on WhatsApp". Skips and pauses take the tiffin off that day's prep list. Monthly dues (one row per subscriber per month, plan price) sit in Payments with Paid (UPI / cash / other); no reminders.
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
_V2a (18 Dec 2026): look and feel only (colours, number style, CSS motion). No screen, flow, tap count or wording changed._
Route groups: `(resident)` has the 4-tab bottom bar; `/host/*` has the 4-tab host bar (R2a; three tabs until 25 Dec 2026). "Guest" = signed out.

| Route | Screen | Who | Notes |
|---|---|---|---|
| `/` | Home (S-08) | guest, resident | search, chips, feed; guest gets Sign in button |
| `/host/insights` | This month (S13a) | host | per chosen page: ≤ 4 cards from her own records; 1st–7th: last month's summary (Copy / Share / Excel); one published tip. From My page and More; not for event pages. V2b: the "Not marked paid" card = what Payments lists (last 30 days), the month only in the monthly summary |
| `/host/ratings` | Ratings and milestones (S13e) | host | live page; from My page and More › Grow. Below 5 ratings only the count; from 5 the average + 3 private averages; recommendations; private milestones from her own records; "Ask Aangan to check". Never a name, date or single rating. "Milestones" while ratings are Off |
| `/host/tips` | Tips (S13a) | host | published growth tips only (admin publishes); from More and This month |
| `/admin/tips` | Tips (S13a) | admin | 8 drafts → Publish / Unpublish / Edit (en + hi), audit-logged |
| `/search` | Search results | guest, resident | S13f: under “What neighbours are asking for”, a signed-in person also sees "3 or more from Tower B2" (from 3 different people there; one tower at most; never how many) |
| `/saved` | Saved | resident | |
| `/activities` | My activities | resident / parent | S13f: **This week** on top (today + 6 days, India time) when the week holds 2 or more different things: a child in a class, an accepted trial, an event (Events On). Child's own days, changed times, Extra / 2nd class, Cancelled, On leave, Absent. First 5 lines, then See all. No flat, phone or fee. S13d1: "You're going" rows on top (date, time, place, how many, Cancel) until the event is over; Cancelled or paused is said on the row. S13d2: a competition stays 7 days after it ends for someone who came with children, so they can enter a child or open a certificate |
| `/activities/[enrollment]` | Parent class page | parent | attendance + fees for one child's class |
| `/activities/rate/[code]` | Rate a class (S13e) | parent, adult student | only after 4 "Present" marks on that page; overall 1–5 stars + 3 optional private scores; no text box; Change / Remove. Works without JavaScript. Anyone else: not found. Needs the admin switch On |
| `/activities/progress/[enrollment]` | {child}'s progress (S13b) | parent, adult student | first one unticked box (`child-3`) + Save, per child and class; then levels reached and badges with dates, and **Stop**. Attendance badges (10 / 25 / 50 / 100) are counted live, never stored. Works without JavaScript. Anyone else: not found. Needs the admin switch and the host's tool On; while either is Off it says only that something is kept, with Stop. Row "{child}'s progress" on the class page, above Rate |
| `/profile/ratings` | Your ratings and recommendations (S13e) | resident, host | what you gave (Change / Remove, also while the switches are Off) + classes you can rate, including ones you left. Row in Privacy & data only when there is something in it |
| `/waitlist/[batch]` | Join the waitlist (S13c) | resident | full class + Scheduling On; child's first name + age group + one box (`child-2`), or "Me"; a seat opened → the class page. My activities shows "On the waitlist" + Leave. Never a place in line or a count |
| `/ideas`, `/ideas/[slug]` | Ideas to host | resident | S13f: the same "What neighbours are asking for" list under the ideas; left out when nobody has asked |
| `/updates` | Updates | resident | S13g1: a cancelled trial class shows here too, without the address |
| `/profile` | Profile | resident, host | order: you · switch view (hosts) · ideas card (no page yet) · kitchens you follow · tower · Bigger text · Alerts · Privacy & data · Help · Need help · Sign out. S-IA build: page card, This month, Tips and Advanced features moved to `/host/more`; account + privacy rows are one component (`AccountGroups`) shared with `/host/more` |
| `/host/more` | Host More (S-IA build, R2a) | host | the fourth tab; 3 groups: **tools** (Extra tools *(n on)* for a class host · Offer text and Families list, S13b · Your events, S13d1, each only while its own two switches are On · Learn for hosts · **Ask for the clubhouse**, S13d2 · Start another page) · **You** (name · tower · flat · Alerts · Bigger text) · **Help and your data** (Need help · Help, complaints & terms · Privacy & data, one door for download, what you agreed to and delete · Admin for the admin · Sign out). The page's card, This month and Ratings moved to My page in R2a. One `more_row_tap` event per tap (row id only) |
| `/host/more/tools` | Extra tools (S-IA build) | class host | one switch per group: Discounts · Per-class and one-time fees · Poster and QR code (`profile_feature`, unchanged). The 4 new groups (`host_tool`: Levels & badges · Families list & campaigns · Scheduling, **live since S13c** · Events; Levels & badges and Families list & campaigns **live since S13b**, Events **since S13d1**, each only while its admin switch is On) show only once their segment adds them to `TOOL_GROUPS_LIVE`. No class page → back to More |
| `/profile/settings` | Alerts | resident, host | alerts, Face ID (passkeys), admin row |
| `/profile/alerts` · `/flat` · `/name` · `/help` · `/legal` | Profile sub-screens | resident, host | |
| `/profile/data` (+ `POST /profile/data/export`) · `/consents` · `/delete` | Download my data · What you agreed to · Delete my account (S12a) | resident, host | Privacy & data group on Profile; delete has a 7-day grace with "Keep my account". S13d2: What you agreed to lists each competition entry with Take back, also with every switch Off |
| `/p/[code]/[[...slug]]` | Public listing page (S-09) | anyone | tower only, never flat number. S13e: "4.6 ★ from 12 parents" from 5 ratings, "On Aangan since…", "140 classes held" (from 10), "5 neighbours recommend" (from 5), Recommend button for a confirmed flat. Never changes any order. S13d1: "Coming up" rows for the page's events, each a link to `/event/[id]` |
| `/welcome` · `/onboarding` · `/onboarding/resident` · `/onboarding/host` | First-visit flows | guest | |
| `/language` | Language choice | anyone | |
| `/signin` · `/signin/phone` · `/mobile` · `/email` · `/continue` · `/consent` · `/name` · `/finish` | Sign-in | guest | Firebase / reCAPTCHA code loads only here |
| `/signin/updated` | "We've updated our terms" (S12b) | resident, host | anyone whose terms consent is `draft-1` / `pilot-1` sees it once before any signed-in screen: 5 lines, links, **I agree** (logs `launch-1` adult + terms rows) or **Not now** (signs out) |
| `/host/agreement` | Host Agreement tick (S12b) | host | once before the first publish, and once for hosts whose page was live before S12b; 6-line summary, full text at `/host-agreement`, one box; the database refuses a publish without it. Food keeps its own §7A declaration |
| `/host-agreement` · `/ideas/disclaimer` | Host Agreement, Ideas disclaimer (S12b, `launch-1`) | guest | full English text + Hindi summary, as `/terms` |
| `/host/today` | Host Today (S-07, R2a) | host | all pages of the person together: the class now or next (or To make, or today's jobs) with its big action · two tiles · Waiting for you · later today · next days · one question per visit · help. "Change" on the first card opens that batch |
| `/host/students` | **Students** (R2a), the second tab | class host | find box · batch chips (`?b=<batch>`) · one line per student · Add students · Add a batch · Excel. A tap on a student opens the **student card** (R2b): this month's fee and other unpaid months, attendance this month, the parent's WhatsApp or the join link, Edit, **Move to another batch** (same page only), Left the class, Remove from list |
| `/host/go/[batch]` · `/host/go/page/[id]` | Shortcuts (S10d, R2a) | host | set the right page, then open Students / Edit / Extra class, or that page's My page, list, Fees, Payments, Message or Add a batch. Own pages only |
| `/host/today/add` | old address | host | opens `/host/today/extra` (R2a) |
| `/host/today/extra` | Extra class (S10b) | host | one date (≤ 60 days, S10d); then Message step 2 prefilled. Scheduling On (S13c): 2nd class on a class day, or Chosen students |
| `/host/attendance` | Attendance entry | host | opens the running batch |
| `/host/attendance/[batch]/[date]` | **Mark attendance** (S-10) | host | Undo bar; date / batch / make-up sheets |
| `/host/attendance/[batch]/[date]/tell` | Tell parents | host | WhatsApp bridge |
| `/host/attendance/[batch]/[date]/class/[slot]` (+ `/tell`) | Mark attendance for a 2nd class or chosen students (S13c) | host | same screen, its own marks; links to the batch's other classes that day |
| `/host/trials` | Trial requests (S10) | host | Accept / Decline, then Enrol / Not this time. S13g1: a trial on a cancelled day stands under "Class cancelled" with no buttons, and leaves the list the next day |
| `/host/batches/[id]/waitlist` | Waitlist (S13c) | host | in joining order; Offer seat shows the number + a ready message → Enrol or Remove; Share waitlist link |
| `/host/batches/[id]/levels` | Levels & badges (S13b) | host | pick a ready list (by category), copy from another class or write your own (≤ 10); then tap a student → tap a level (Undo), 3 fixed badges. By name, never by level. No yes: "Waiting for the parent's OK" + Copy / Share; the same words for "no" and "not answered". A reached level can be reworded, not removed |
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
| `/trial/mobile` | Add mobile before a trial (S10) | resident | sets the return step, then the sign-in mobile screen |
| `/host/fees` | **Fees**, **Payments** or **Fees and payments** (R2b) | host | one list for all pages, a chip per page (`?p=<page>`), the month (`?m=`) for class fees, the last 30 days for orders, jobs and tiffin. Mark paid → UPI / Cash → Undo for 6 s · Parents say they paid · Remind all · Earlier months · Paid · No fee this month · one UPI ID per page · one Excel per page. A name opens the student card, or the order's details |
| `/host/fees/pause?e=&m=` | Pause the fee (S13c) | host | monthly fees, part of one month; dates → sum → Save; frozen once paid, waived or "I've paid" |
| `/host/message` | Message | host | S13g1: after a cancel, holiday or new time, one line says how many people have a free trial then |
| `/host` | My page | host | R2a order: a chip per page · the page's state with Share, See it, Copy link · This month · What neighbours see · Page settings (UPI ID, poster, hide / close, another page). A draft shows its check list first; S10c tower card when the page's tower ≠ the confirmed flat's |
| `/host/pages` | Your pages (several per login) | host | |
| `/host/batches/new` · `/[id]` · `/[id]/edit` · `/[id]/time` · `/[id]/add` | Batches | host | `/[id]`: the batch's card, its students, changes that are coming, waitlist, archive. `/host/batches` is an old address and opens `/host/students` (R2a) |
| `/host/bio` · `/host/when` · `/host/photos` · `/host/states` · `/host/publish` · `/host/poster` | Page set-up | host | |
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
sheet (fetched on press of "Book free trial", mounted closed). S11b: the Request / Order on WhatsApp sheet on service and made-at-home pages (fetched on press, then mounted). S13a: the "Help me set a price" sheet next to the batch fee, menu item and catalogue item price (fetched on press, warmed on touch). See ARCHITECTURE.md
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
