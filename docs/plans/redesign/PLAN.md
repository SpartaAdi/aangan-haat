# Aangan Haat · Redesign plan (R0)

**Status: APPROVED by Aditya, 24 Dec 2026.** Built so far: **R1**, **R2a**, **R2b**, **R3a**, **R3b**, **R4a** and **R4b** (part 1 on 28 Dec, part 2 on 29 Dec 2026). **No build run is left** (part 15). What follows starts only when Aditya says so. Before the approval every main screen was compared with today's app line by line: part 19 says what is back and what stays cut.
Try it: `prototype.html` (Aditya has a private link; the file itself opens in any browser) · Neighbour test, after the build runs: `TRY-IT.md` · Before and after: `shots/`

## Aditya's answers, 24 Dec 2026
| | Question | Answer, in Aditya's words |
|---|---|---|
| | The plan | "I approve the plan." |
| **Q1** | Host bar | "Yes, the host bar has four tabs: Today, Students (Orders or Jobs), My page, More. The three big actions stay on Today. This changes rule 4." |
| **Q2** | Look and logo | "Courtyard and logo 1." |
| **Q3** | Reminder for extra tools | "Style 2, one tool with its reason, every 15 days." |
| **Q4** | ★ ideas | "Yes to all ten ideas. Number 5 waits for the lawyer; until then keep one last "Go live" button." |
| **Q5** | When to test | "Q5 changed: the neighbour test and my phone tests happen at the end, after the build runs." *(It was "neighbours first" earlier the same day.)* |
| **Also yes** | | "The smaller photo on a host's page, three tabs for residents, the new table, the six usage counts, and the allergen words (the lawyer checks them before launch)." |

**What this means for whoever builds it**
- **Where these answers and `aangan-ui` differ, the answers win:** four host tabs instead of "everything else under More" (its §1), a photo of about a fifth of the screen instead of 40 to 50% (§3), three resident tabs instead of the four it names (§5). The run that builds each one also corrects that line of the skill: R2a, R3a, R3b.
- **★5:** R4a builds the short set-up and "Send for checking", and the page goes live only when the host taps **Go live**. The prototype still shows it going live by itself. That step is built only after the lawyer's yes (`LAWYER-CHECKS.md`, row 77).
- **Allergen words:** built in R3a. The lawyer must have seen them before launch (row 78).
- **Phone tests:** each run adds its numbered phone checks to `docs/PHONE-TESTS.md`. Aditya does them all after R4b, together with the neighbour test. No run waits for Aditya's phone. `TRY-IT.md` is written for the prototype; R4b rewrites its steps for the built app, on a preview with test data.
- **Looks B and C, logos 2 and 3, and reminder style 1** stay in the prototype as a record. They are not built.

## Aditya's answers for R1, 24 Dec 2026 ("Go with the defaults")
| | Where the plan and the app disagreed | Answer |
|---|---|---|
| **1** | The bell renamed to "Alerts", while the consent screen and Privacy use "alerts" for phone alerts, "off unless you turn it on" | The bell stays **Updates / अपडेट**. Only Profile's "Settings" becomes **Alerts / अलर्ट**. (Changes the "Updates" row of §9.) |
| **2** | Face ID asked after the second SMS code, while two `@critical` tests prove it is asked after the first sign-in | Today's moment, sheet and tests stay. It takes that visit's one ask, and stops after two "Not now". (Changes row 3 of §12.) |
| **3** | "Hosts see what neighbours ask for": a topic shows only when 2 people asked | "Ask for it. When 2 neighbours want the same thing, it shows here. Never your name." (Changes C.7 in §15.) |
| **4** | One prompt at a time needs a little memory on the phone that Privacy doesn't name | One phrase added to Privacy › "On your phone" inside `launch-1`, logged, lawyer row 79 |

## Aditya's answers after R1, 25 Dec 2026
| | Question | Answer |
|---|---|---|
| | R1's own decisions (its report) | All accepted |
| **★ R1-b** | Sheets that open faster | **Yes.** The date sheet of Mark attendance in **R2a**, the trial sheet in **R3a**. Target: under 0.3 s on the slow test phone, without adding to the first load |
| **★ R1-a** | No price talk on an ended or cancelled event | **Yes**, in **R3b** |
| | `/review-animations` | Once, after R4b. Only Aditya can start it. No run waits for it or reports it as missing |

## Aditya's answers for R2a, 25 Dec 2026 ("Go with the defaults")
| | Where the plan and the app disagreed | Answer |
|---|---|---|
| **1** | A waiting trial stands **above** the three big actions today, and a `@critical` test holds it there; §7 puts it below them | As in the plan: "Waiting for you", right below the three big actions. There are still exactly three. `s10-trials.spec.ts` proves the new place; its privacy checks stay as they are |
| **2** | `admin.spec.ts` (`@critical`) counts rows before the filter has loaded | One wait for the address first. It proves the same |
| **3** | §7 lets a host confirm "Neha says paid" on Today and save an extra class in one step; Fees and Message stay as they are until R2b | R2a shows the line, and a tap opens today's Fees. Extra class keeps today's two steps. Both change in **R2b** |
| **4** | §7 joins Fees and Payments for a host with two kinds of page | The Fees tile shows both numbers. Fees and Message open today's screens, with two buttons at the top to switch: "Class fees · Food payments" and "Parents · Today's menu". The joint list: **R2b** |

Told Aditya at the same time, no objection: a host with classes and services sees **People**; food and things made at home share **Orders**; a host with only events still has no bar; "Add your first batch" stays on My page until R4a; a tap on a student opens today's student sheet until R2b.

## Aditya's answers after R2a, 25 Dec 2026 ("Yes")
| | Question | Answer |
|---|---|---|
| **The weak `@critical` check** | `s13a-helpers.spec.ts` › "insights: class cards…" counts the number inside each card too, and passes only before the page has loaded | **May be fixed:** wait for the list, count only the cards, keep the limit of 4. Nothing else in it changes. Done in R2b |
| **★ R2a-a** | Tabs for a host with only events | **Yes, but only together with switching Events on.** Not in any redesign run |

## Aditya's answers for R2b, 25 Dec 2026 ("Go with the defaults")
| | Where the plan and the app disagreed | Answer |
|---|---|---|
| **1** | "Move" on the student card: neither the app nor the database could move a student | Build it, only between batches of the same page. Past attendance and this month's fee stay with the old batch; the new batch's fee starts on the 1st of next month, so nobody pays twice. The parent's yes (`child-5`) stays valid: same host, same page, same data |
| **2** | Fees showed one month at a time, so an older unpaid month was easy to miss | A small group under this month's list: "Earlier months · not paid yet", each month with its own UPI / Cash. The count on Today stays this month's |
| **3** | "Database: none" for R2b, but safe paying, Undo and Move need functions | Small additive functions: yes. No new table, no changed data; the old app keeps working |
| **4** | "Every week" on Change time leaves this week as it is; Edit batch changes the time at once | "Every week" starts next Monday. If a batch has different times on different days, the host picks the day. Edit batch still changes the time at once, with the line "This changes this week too." **(R2b part 2)** |
| **5** | One run or two | Two sessions, split as the brief says: part 1 Fees and the student card, part 2 Message, Change time and Extra class |

## Aditya's answers for R2b part 2, 25 Dec 2026 ("Go with the defaults")
| | Where the plan and the app disagreed | Answer |
|---|---|---|
| **1** | 19c cuts silent saving only for Extra class; the prototype has one button everywhere | **Saving always tells the parents:** No class, Change time, Holiday, Extra class, and taking one of them back. The button says exactly what it does ("Cancel class and tell 12 parents"). Right after it: "Class is on after all" |
| **2** | A new weekly time stands on the class page at once, although this week still runs at the old one (a screen of R3a) | A small line beside the new time until that Monday: "From Mon, 28 Dec" |
| **3** | The brief names only functions for the database | Two empty columns in existing tables: yes. One keeps this week's old times, one marks a message that may be offered again. No new table, no changed data |
| **4** | ★8 "Last time" could offer a note to one parent about one child's fee | Only messages in the host's own words that went to the whole batch. An old date is marked, and the host can still send. It starts empty: older messages can't be told apart |

Told Aditya at the same time, no objection: a one-day change that is already set stays when the weekly time changes, and the screen says so · at 20 messages a day the class is still saved, the app says that no alert went out and offers WhatsApp and Copy · WhatsApp opens from a button, never by itself · a host with two class pages keeps a button per page at the top of Message.

**★ R2b-a, Remind all goes on where the host stopped: yes (Aditya, 25 Dec 2026).** On the phone only, the ids of the fees only, gone after one day and on sign-out. The same limits for "Opened ✓" at an absent child's parent. One phrase in Privacy › "On your phone" (lawyer row 80).

## Aditya's answers for R3a, 26 Dec 2026 ("Yes, build part 1 with all five defaults", with two conditions)
| | Where the plan and the app disagreed | Answer |
|---|---|---|
| **1** | One run or two | Two sessions. **Part 1:** Home without questions, sign-in with the mobile first, name and ticks on one screen, the true weekly times. **Part 2:** the host's page, the trial that remembers, the faster trial sheet (★ R1-b), allergen words, the alerts card, `trial_requested`, the photo line in `aangan-ui` |
| **2** | Two sets of `@critical` tests have to change | (a) `passkeys.spec.ts` accepts "Sept" as well as three-letter months; nothing else in it that proves something changes. (b) The sign-in and trial tests walk the new order and prove the same: no tick, no request |
| **3** | The tower had a screen of its own; now it is asked when it is needed | One optional line on the name screen. **Condition 1:** it stays optional, one short line says why we ask, and **nobody sees the tower in this run who can't see it today**. Showing it to hosts is only a ★ idea (R3a-a) |
| **4** | Four places in Privacy don't match what the phone keeps or what is counted | Corrected inside `launch-1`, each with the part that builds the thing. Lawyer row 81 |
| **5** | The privacy filter blocks everything called `from`, so the approved word of two events never arrived | Only the approved words pass: `trial_requested` with `link`, `app`, `unknown`; `fee_marked` with `fees`, `today`, `card`. Everything else stays blocked, with a test |

**Condition 2 (part 2 builds it): when a trial request is waiting, the button that agrees and sends says so,** for example "Agree and send request", in English and Hindi. Without a waiting request it stays "Agree and continue". The consent sentences don't change. If the button words turn out to be part of a recorded consent version, stop and ask Aditya first.

Told Aditya at the same time, no objection: Home opens in English on a first visit, with "हिंदी में देखें" at the top · the trial request goes out right after the agree button, without another tap; who comes back later finds the sheet filled and taps once *(changed by answer 1 for part 2, below)* · the child's name stays on that phone, tied to the person who books, and is erased when someone else signs in · 5 screens holds for people who sign in with their mobile; Google and email add two (mobile and code), because a host must be able to reach the parent · "Database: none" isn't enough for the true weekly times: one existing read function gets a new version, without a new table or changed data.

## Aditya's answers for R3a part 2, 26 Dec 2026
"Go with the defaults, build R3a part 2."

| | Question | Answer |
|---|---|---|
| **1** | Someone who comes back hours later | Class, day, the child's name and age group are still filled in, **but the child tick is empty**. Two taps: tick, send. (Before: one tap.) A yes for a child belongs to the moment |
| **2** | People who never see "Agree and send request": they have an account already, or sign in with Google or email and add a mobile afterwards | **The request goes out by itself if they finish within 30 minutes** of asking for it. After that, answer 1 holds. With Google and email the button on the name screen stays "Agree and continue", because the request can't go out yet at that point |
| **3** | A once-a-week class shows two trial days, not three | **Leave it.** The database looks 14 days ahead. No database change |

Told Aditya at the same time, no objection: the phone starts to remember only after "Request trial" is tapped; closing the sheet before that keeps nothing; "Cancel" on the sign-in screen erases it · the kept request is used only if the sign-in started from that trial; any other sign-in on that phone erases it · someone signed out who taps WhatsApp signs in, comes back to the page and taps WhatsApp there · links from the app's share buttons and the poster count as `link`; an address copied by hand counts as `unknown` · on an iPhone in Safari the alerts card says before the tap that Aangan must first be on the Home Screen · the language bar on the host's page became the small "हिं A+" button.

**★ R3a-b, no "For" on a host's page with batches: yes (Aditya, 27 Dec 2026).** Each batch says its own ages. **R4a builds it**, nothing before. A page without batches keeps "For"; search and the filters stay as they are.

**Settled before the run (Aditya's brief, 26 Dec 2026):**
- **One phrase in Privacy › "On your phone" for the trial that is kept while it is booked: yes.** Limits: on that phone only; gone when it is sent, cancelled, at sign-out, and after one day at the latest; never used for someone else. Both languages, inside `launch-1`, no re-accept. Goes live with part 2.
- **Where a trial request started: yes** (part 14).
- **From an onboarding study** (Mobbin, 1,460 set-up flows; it shows what apps do, not what works better, so these are ideas, and none may add a screen or a tap). *R3a, part 2:* the alerts card after "Request sent" shows one real alert as an "Example", without a child's name, through R1's queue, never after an order. *R4a:* a small picture of a finished page on screen 1, marked "Example" · "Step 3 of 8" in words · one short "why" line only where a neighbour would wonder · mistakes shown at the box · a short note from Aditya when the page is approved (only with his yes) · after "Go live" one next step, "Share on WhatsApp" · food in one long last screen or two short ones (ask him) · one "What's left" list on My page · calm waiting moments. *Left out on purpose:* quizzes, more questions, welcome cards, urgency, "X people joined".

## Aditya's answers for R3b, 27 Dec 2026
"Go with the defaults."

| | Question | Answer |
|---|---|---|
| **1** | The bell: "Alerts" (part 9) or "Updates" (his answer for R1) | **It stays Updates / अपडेट.** Only Profile's row says Alerts / अलर्ट |
| **2** | What Home shows when the next class isn't today | One quiet line without a button: "Next: Art · Mon, 5:30 PM", up to 6 days ahead. A fee that is due still shows Pay |
| **3** | Pay on Home for a fee per class | Monthly and one-time fees as soon as they are due; **a fee per class only once the month is over**. The class page stays as it is |
| **4** | A cancelled event, and somebody may have paid | Price and "Pay the host directly" go. If it had a price, one line stays: "Already paid? Ask Meera." / "पैसे दे चुके हैं? Meera से पूछ लें।" Nothing about refunds. An event that is over gets no extra line |

Told Aditya at the same time, no objection: the phone's saved copies of screens are deleted at sign-out and when someone else signs in · "Database: none" isn't enough for Home, so one small read-only function is added (no table, no changed data) · "My orders" is the title for someone who has only a tiffin plan · a fee that is due stands on top of Updates, without a new phone alert.

## Aditya's answers for R4a, 27 Dec 2026
"Go with the defaults."

| | Question | Answer |
|---|---|---|
| **1** | Which half-finished sign-ups the nightly job deletes (A.17) | Only if all three are true: **7 days** have passed since the last try · the person never said yes to the terms or the 18+ tick · nothing hangs on the account (no page, child, trial, order, request, complaint or flat paper). Admins never. Checked again right before deleting. With it two new lines in Privacy, inside `launch-1`, lawyer row 83 |
| **2** | Food's last step: one screen or two | **Two, for food only:** "Food safety" (FSSAI number and the six ticks), then "Check and send" (page, Host Agreement, button). Food has 9 steps, everyone else 8. Measured in Hindi with Bigger text: one screen was 5.3 phone-screens long, the two are 2.6 and 2.8 |
| **3** | How a host learns that the page is ready while the app is closed | When Aditya gives the last yes, **a ready WhatsApp message** opens in the host's language with the link, Copy beside it, and Aditya taps Send. No new phone alert |
| **4** | May "R9" and "R9 S9" in `phone-resident.spec.ts` block a merge | **Yes.** Both `@critical`, their set-up runs with them, nothing they prove changes |
| **5** | Aditya's yes to the page itself | One small button for Aditya, **"Page is fine"**, next to the page's words. The database refuses the first "Go live" without it. Pages that are live, or were before, are not affected. Two new empty columns: when the host sent the page, when Aditya said yes |

Told Aditya at the same time, no objection: customers' **flats and notes stay out** of "Download my data" (the file promises that other people's flats are never in it), only the tower is added · **the tower is asked on screen 2** (a page at home can't be saved without one) and is filled in already on screen 7 · "You can change it anytime" under the page's name wasn't true and goes.

**★ R4a-c, 28 Dec 2026: "Yes, add the phrase."** Privacy names one count more, "how far you got when setting up a page"; `setup_step` is on.

**Aditya's note when a page is ready** (decided 27 Dec 2026, word for word; it stands in Today right above "Go live" and goes after that tap). EN: "Your page is ready, {name}. Tap Go live and your neighbours can find it. Stuck anywhere? Write to me. Aditya" · HI: "आपका पेज तैयार है, {name}। “लाइव करें” दबाएं, फिर पड़ोसी इसे देख सकते हैं। कहीं अटकें तो मुझे लिखें। Aditya". "Write to me" opens the help contact the app has. It shows only when page, photos and flat are through (food: FSSAI and declaration too).

## Aditya's answers for R4b, 28 Dec 2026
"Go with the defaults."

| | Question | Answer |
|---|---|---|
| **1** | What Privacy must say for the new table, the reminder's memory and the count `tool_turned_on` | **Yes, to these exact words,** inside `launch-1`, nobody is asked again, lawyer row 85. "Your settings": "which extra tools you turned on, when, and when you last used them; which suggestions you closed and how often; and when you last looked at your updates". Why: "To show the app the way you left it, and to suggest a tool only when your own records give a reason, such as a full class". "Usage", one phrase more: "an extra tool turned on, which one and from which screen". The Hindi for the record stands in CHANGES-launch-1 |
| **2** | Hosts who are here already: when do the 14 days start | **At this release.** New hosts: at their first live page |
| **3** | The trial tests that wait for midnight (`r3a-trial.spec.ts`) | **Repaired for good.** Only their shared set-up changes: late in the evening the test class starts tomorrow. Every check proves the same |
| **4** | One part or two | **Two.** Part 1: table, Extra tools, offers, reminder, Privacy words, the test repair. Part 2, a session of its own: desktop, poster, certificate, `TRY-IT.md`, a last look for anything that still feels like the old app |
| **5** | Four reasons of part 12 that the app can't know | **Replaced.** Poster: the page was opened 3 times from her WhatsApp links (counted already) instead of "shared 3 times" · Discounts: only "two children of the same parent" · Per-class fee: only when "0" is typed · Special menu: a short list for 2027 from the government's own holiday calendar; a festival whose date can't be confirmed gets no reminder |

Told Aditya at the same time, no objection: today's one "Scheduling" switch becomes three tools, and a host who has it On keeps all three On · the old tables stay and are kept in step, so the version before this one still works · food hosts get Tiffin list, Special menu and Poster, services and made at home get Poster.

### Aditya's answers for R4b part 2 (28 and 29 Dec 2026)

| Question | Answer |
|---|---|
| **★ R4b-b** The reminder waits for "Undo" | **Yes** ("Yes to both", 28 Dec). After Mark attendance the small question comes only when the line "2 marked present · Undo" is gone, and only if the host touched nothing since. A touch, or leaving, doesn't count as asked |
| **S13c-13** (`@critical`) may ignore random record ids | **Yes** (28 Dec, same answer). Complete ids only (8-4-4-4-12), nothing else, with three new lines in "S13c-13 proof". This yes covers this one change in this one test |
| **Where this plan and the real screens disagree about the wide layout** | **Take the builder's own recommendation** (29 Dec), as long as every screen below 1024 px stays exactly as it is and nothing in level 3 is touched. Each case is listed under "Wide layout: what the plan said, what was built" in part 7 |
| **Preview and test data for `TRY-IT.md`** | **A preview with invented names only,** that costs ₹0 and can't reach the live app or its database (29 Dec). Proved before the guide is written. If there is none: build the rest and write down what is missing, never Production or a paid service instead |

## In plain English

**What is wrong today.** The app can do almost everything, but it shows the answer one screen too late, keeps the same thing in two places, and asks questions before it gives anything. Each part was built well; nobody had drawn the whole.

**The new app in one breath.** Today shows your next class and what waits for you, for all your pages at once. Students have their own place. Doors say what is behind them. Parents see their child's day on Home. Neighbours see the listings first. The app asks for one thing at a time.

**The five biggest changes**
1. **Today is for you, not for your page.** Next class on top with Mark attendance, then Fees and Message with their numbers, then what waits. Class and food in one list.
2. **Four places for a host:** Today · Students (or Orders, or Jobs) · My page · More. Tap any child's name and you have the fee, the attendance and the parent.
3. **Parents see their child on Home,** with one button: "Can't come?"
4. **The page that opens from WhatsApp answers everything on its first screen,** and a new parent books a trial in 11 taps instead of 16.
5. **A new host needs 8 screens instead of 21,** and comes back only for one last tap, "Go live". Once the lawyer agrees, not even that (★5).

**What stays exactly as it is:** the three big actions, "Mark other 11 present", Undo, WhatsApp and Copy everywhere, no money through Aangan, every consent word, every badge rule, every old link.

**How sure I am.** The faults are measured in the running app: 9/10. That the new structure is easier: 7/10, because nobody outside has tried it. Five neighbours for 15 minutes would close that gap; Aditya decided to ask them after the build runs.

*Everything below is detail for whoever builds it.*

---

## 1. Five short days

What each person needs, in which second, and what today's app makes them do. Times are my estimates; taps were counted in the running app.

**The dance host, 5:00 PM.** Twelve children at the door, a phone in the left hand. In the first 3 seconds she needs one thing: *which class is this, and who is missing?* She already has a note that one child is ill.
- *Today's app:* the Mark attendance tile opens the right class (good), but the tile doesn't say which class, when, or that a parent wrote. The list is 2.6 phone screens long, so she scrolls with the hand that holds the door. Marking everyone present is one tap. That part is excellent and must stay.
- At 5:10 she wants to put the phone down. The app shows a card about alerts, then the same three batches twice.
- At 6:10 a parent asks "how much do I owe?" She opens Fees and sees two totals and her own UPI ID. The first unpaid name is a screen further down.

**The home cook, 10:00 AM.** Flour on her hands, orders arriving on WhatsApp. She needs: *how many of each, by when, who has paid.*
- *Today's app:* food Today is the best host screen we have: 1.4 screens, real numbers on the tiles. Writing down one order takes about 6 taps and a typed name, also for the neighbour who orders every day.
- If she also runs a class page, **her food orders are not on Today at all** while the class page is chosen. She must open More, switch page, pick, and tap Today: 4 taps, and she has to know they are missing.

**The parent at work, 5:04 PM.** The phone says "Riya is present". They need to read it and put the phone away. Two seconds. Works well.
- Later they open the app to check something. Updates holds 49 cards, nearly all "marked present", one full card each. The one message that matters ("no class on Thursday") sits among them.
- Home says nothing about Riya. My activities does, but in the full test a consent card pushed "Absent today" 2.3 screens down.

**The parent who taps a link in WhatsApp, 9:30 PM.** In the first 10 seconds: *what age, which days, how much, where, is there a seat?*
- *Today's app:* a page with no photo opens with a large empty violet box. Ages come next. Days, price and seats are one screen down.
- They tap "Book free trial" and the app says "Sign in", with three ways to choose from. From link to sent: **10 screens, 16 taps, 3 typed words, 16 digits**. The sign-in screens never say which class they were booking.

**The 65-year-old, 11:00 AM, looking for tiffin.** Large text, reading glasses somewhere else. They need: *who cooks, is it veg, how much, whom do I call?*
- *Today's app:* seven screens before the first listing: a language, three welcome cards, "what brings you here", tower, interests, **children's ages**, and only then Home. Bigger text exists, but it is in Profile.
- On the kitchen's page the button reads "Sign in to order". It doesn't say why, or that it takes a minute.

**What the five days say together**
1. The app knows the answer and shows it one screen too late.
2. The same thing sits in two places, and other things have no place at all (students).
3. We ask questions before we give anything.
4. What waits for the host is spread over cards, tiles, dots and tabs.
5. The strong parts are the jobs done by one clear button. Keep those as they are.

## 2. Job map

**How I counted.** I drove the running app (production build, local database, 320 to 360 px, normal data: 3 batches × 12 students) with a script that counts every tap, typed word and screen of scrolling. A tap into a typing box counts as a tap. *Reach* = taps until the thing is on the screen, starting at host Today or resident Home. *Finish* = taps until the job is done. "After" was counted the same way in the prototype where the job works there; **(d)** marks a number taken from the drawing only.
**How often is an assumption** in every row. We have no usage data: D = daily, W = weekly, M = monthly, R = rarely.

### Hosts with classes

| Job | How often | Today: reach / finish | Scroll | Words | After: reach / finish | Scroll | Words |
|---|---|---|---|---|---|---|---|
| Know which class is next, and who won't come | D | 0 / 0 | 1.4 | 0 | 0 / 0 | **0** | 0 |
| Mark the next class, all present | D | 1 / 2 | 0 | 0 | 1 / 2 | 0 | 0 |
| Mark the next class, two absent | D | 1 / 4 | 1.0 | 0 | 1 / 4 | **0** | 0 |
| Mark a later class today | D | 1 / 2 | 1.6 | 0 | 1 / 2 | **0.3** | 0 |
| Correct a mark | W | 1 / 2 | 0 to 1 | 0 | 1 / 2 | 0 | 0 |
| Tell the parent of an absent child | W | 2 / 3, no Copy | 0 | 0 | 1 / **2**, Copy added | 0 | 0 |
| Read a parent's note | D | 0 / 0 | 0.5 | 0 | 0 / 0 | **0** | 0 |
| Accept a trial | W | 1 / 2 | 0 | 0 | 1 / 2 | 0 | 0 |
| Enrol after the trial | W | 1 / 2 | 0 | 0 | 1 / 2 (d) | 0 | 0 |
| Message a batch in your own words | W | 1 / 6 | 0 | as typed | 1 / **3** | 0 | as typed, or 0 with "Last time" |
| Cancel a class and tell parents | M | 1 / 7 | 0 | 0 | 1 / **3** | 0 | 0 |
| Move one class to another time and tell | M | 3 / 8 | 0 | 0 | 2 / **4** | 0 | 0 |
| Change the weekly time | R | 1 / 3, and **parents are not told** | 1.2 | 0 | 2 / 5, **parents are told** | 0 | 0 |
| Extra class and tell parents | M | 1 / 4 | 1.4 | 0 | 2 / **3** | 0 | 0 |
| Holiday and tell parents | M | 2 / 8 | 0 | 0 | 2 / **3** | 0 | 0 |
| Mark one fee paid | W | 1 / 3 | 1.1 | 0 | 1 / 3 | **0** | 0 |
| Mark six fees paid in one sitting | M | 1 / 13 | 2 to 3 | 0 | 1 / 13 | **0.5** | 0 |
| Confirm "I've paid" from a parent | W | 1 / 3 | 0.8 | 0 | **0 / 2** (still asks UPI or cash) | 0 | 0 |
| Remind one parent about a fee | M | 1 / 3, no Copy | 0.5 | 0 | 1 / 3, **Copy added** | 0 | 0 |
| Remind all six | M | 1 / 13 | 3 | 0 | 1 / **8** ★ | 0 | 0 |
| Find a student | W | 2, only if you know the batch | 1.5 | 0 | **1** / 2, or 3 with the find box | 0 to 0.4 | 0 or 1 |
| Add a student | M | 2 / 5 | 4.0 | 1 | 2 / **4** | **0** | **0** (name can stay blank) |
| A student left | M | 2 / 3 | 1.5 | 0 | 2 / 3 | 0 to 0.4 | 0 |
| Share my page | W | 1 / 2 | 1.2 | 0 | 1 / 2 | **0** | 0 |
| Change a photo, words, or price | M | 2 / 4 | 0.5 | 0 | 2 / 4 (d) | 0.2 | 0 |
| See this month's numbers | M | 2 | 0.9 | 0 | **1** (on My page) | 0 | 0 |
| Turn on an extra tool | R | 2 / 3, then find where it went | 0.6 | 0 | 2 / 3, **its first step opens** | 0 | 0 |
| Download the fees in Excel | M | 1 / 2 | 6.5 | 0 | 1 / 2 | **0** | 0 |
| Look at the neighbour side | W | 1 / 2 | 0.7 | 0 | **0 / 1** | 0 | 0 |

### Hosts with food, services or things made at home

| Job | How often | Today: reach / finish | Scroll | Words | After: reach / finish | Scroll | Words |
|---|---|---|---|---|---|---|---|
| See how many to make, by when | D | 0 to 1 | 0.4 | 0 | 0 | **0** | 0 |
| Write down an order, new person | D | 2 / 6 | 0.4 | 1 | **1 / 5** | 0 | 1 |
| Write down an order, a regular | D | 2 / 6 | 0.4 | 1 | **1 / 3** ★ | 0 | **0** |
| Mark an order paid | D | 1 / 2 | 0.3 | 0 | 1 / 2 | 0 | 0 |
| Mark an order collected | D | 2 / 3 | 0.5 | 0 | 0 / **1** | 0 | 0 |
| Send today's menu | D | 1 / 2 | 0 | 0 | 1 / 2 | 0 | 0 |
| Switch an item off for today | W | 2 / 3 | 0.1 | 0 | 1 / **2** | 0 | 0 |
| Ask someone to pay | W | 1 / 3 | 0.3 | 0 | 1 / 3 | 0 | 0 |
| Host with two pages: see the other page's work | D | 3 / 4 | 0.7 | 0 | **0 / 0** ★ | 0 | 0 |
| Services: note a job, mark it done, mark it paid | W | same screens as food, counted there | | | same as food (d) | | |
| Away until a date (services) | R | 2 / 4 | 0.5 | 0 | 2 / 4 (d) | 0 | 0 |

### Parents and residents

| Job | How often | Today: reach / finish | Scroll | Words | After: reach / finish | Scroll | Words |
|---|---|---|---|---|---|---|---|
| Is there a class today? Is my child there? | D | 1 | 0 to 1 | 0 | **0** | 0 | 0 |
| Say "absent today" | W | 1 / 2 | 0 to 2.3 | 0 | 1 / 2 | **0** | 0 |
| Say "running late" | W | 2 / 3 | 0 to 2.3 | 0 | 1 / **2** | 0 | 0 |
| On leave for some days | R | 3 / 5 | 0.1 | 0 | 2 / **3** | 0 | 0 |
| Pay the host by UPI | M | 2 / 3 | 0 to 2.2 | 0 | 1 / **2** | 0 | 0 |
| See this month's attendance | M | 2 | 1.3 | 0 | **1** | 0 | 0 |
| Book a trial, signed in | R | 1 / 3 | 0.5 | 0 | 1 / 3 | **0** | 0 |
| Book a trial from a WhatsApp link, new person | once | 1 / 16 | 0.5 | 3 + 16 digits | 1 / **11** | 0 | 3 + 16 digits |
| First visit to Home, until the first listing | once | 10, over 7 screens | 0 | 0 | **0, over 1 screen** ★ | 0 | 0 |
| Find tiffin | W | 1 | 0.3 | 0 | 1 | **0** | 0 |
| Search | W | 2 | 0 | 1 | 2 | 0 | 1 |
| Order food (opens WhatsApp) | W | 1 / 4 | 0 | 0 | 1 / 4 | 0.4 | 0 |
| Save a page, see saved pages | W | 1, then 1 | 0 | 0 | 1, then 1 | 0 | 0 |
| Make the text bigger | once | 1 / 2 | 0.4 | 0 | 1 / 2, **from any screen** | 0 | 0 |
| Change the language | once | 0 / 1 | 0 | 0 | 1 / 2 (see §7, a small loss) | 0 | 0 |
| Get help | R | 1 / 2 | 0.9 | 0 | 1 / 2 | 0 | 0 |
| Start hosting | R | 1 / 2 | 0.1 | 0 | **0 / 1** | 0.5 | 0 |

**The two-taps rule holds.** Every weekly host job is reached in ≤ 2 taps from Today, every monthly one in ≤ 3.
**No daily or weekly job takes more taps to finish than today.** Two rare ones do, on purpose: changing the *weekly* time is 5 taps where it was 3, because the parents are told in the same step (today that is another 6 taps, and nothing reminds the host). Changing the language is 2 where it was 1, because the same small button now also holds Bigger text (§7).

## 3. Feature review

One row for every feature and setting. I started from PRODUCT.md and checked against all routes and every section of `messages/en.json`. **How often** is assumed. Verdicts: KEEP · MOVE · RENAME · MERGE · IMPROVE · EXTRA TOOL · HIDE. "–" means no change.

### 3a. For hosts with classes
| Feature | Helps whom, how | How often | Where now | Where next | Name now → EN / HI | Working better | Verdict |
|---|---|---|---|---|---|---|---|
| Next class today | Host: which class is it | Daily | Today, 1.4 screens down | Top of Today | Today's classes → **Next up** / अगली क्लास | Shows time, how many marked, who won't come | IMPROVE |
| Mark attendance | Host: who came | Daily | Today tile | Button on Next up, and on each later class | Mark attendance – / हाज़िरी लगाएं | Two names side by side when there are 12 or fewer; children with a note first | IMPROVE |
| "Mark other 11 present" | Host: one tap for the usual day | Daily | Attendance | Same place | – | Best button in the app. Don't touch | KEEP |
| Undo a mark, clear a mark | Host | Weekly | Attendance | Same | – | – | KEEP |
| Attendance for another day or batch | Host who forgot | Weekly | Attendance pickers | Same, plus "Not marked" on the batch | Mark another day – | One line on Today if yesterday isn't marked | IMPROVE |
| Tell absent parents | Parent hears the same day | Weekly | After marking | Same | – | **Copy** beside WhatsApp (audit C.3) | IMPROVE |
| Make-up: a child of the same batch who comes on other days | Host with a visitor | Monthly | Attendance | Same | Add a child from another day → **Someone else came** / कोई और भी आया | Says when that day is full; "Make-up" on the name; can be removed | KEEP |
| Parent notes (late, absent, leave) | Host knows before class | Daily | Card on Today | Inside the class they belong to | From parents → on the class itself | No own card any more | MERGE |
| Fees, who has paid | Host stops chasing | Weekly | Today tile | Today tile, with the number | Fees – / फ़ीस | "Fees · 6 not paid" | IMPROVE |
| Mark paid (UPI, Cash, Other) | Host | Weekly | Sheet behind the row | The row itself | Mark paid → **Paid** / पेमेंट मिला | Row turns into UPI / Cash, then Undo. "Other" stays in the row's details | IMPROVE |
| "I've paid" from a parent | Host confirms | Weekly | A line on the row | First in the list, and one line on Today | – | One tap: "Yes, received" | IMPROVE |
| Fee reminder | Host | Monthly | Row → sheet | Row → Remind, and "Remind all" | Remind – / याद दिलाएं | Copy added (C.3); all, one after another ★ | IMPROVE |
| No fee this month, paid another way, mark as not paid | Host, for one child | Monthly | Sheet behind the row | Student card | Today's words | A "No fee this month" group in Fees, as today | KEEP |
| UPI ID and the ₹1 test | Money goes to the right person | Once | Top of Fees, 200 px | One small line at the end of Fees; in full on My page | Parents pay to → **Your UPI ID** / आपकी UPI ID | Stays big while it is empty or untested | MOVE |
| Fee discounts (sibling, early…) | Host with discounts | Rarely | Tool | Student card → Fee | Discounts → **Discounts** / छूट | – | EXTRA TOOL |
| Per-class and one-time fees | Host who charges per visit | Rarely | Tool | Batch → Fee | Per-class and one-time fees – / हर क्लास या एक बार की फ़ीस | – | EXTRA TOOL |
| Pause a fee | Child away for weeks | Rarely | Tool "Scheduling" | Student card → Fee | Pause / pro-rata → **Pause a fee** / फ़ीस रोकें | Own switch | EXTRA TOOL |
| Message parents | Host stops retyping | Weekly | Today tile | Today tile, and on every batch | Message – / मैसेज | Pick the message first; the next batch is already chosen | IMPROVE |
| Ready messages (cancelled, time, extra, holiday, own words) | Host | Monthly | Message | Same | – | Starts with the next batch and day; change with one tap | IMPROVE |
| Send as alert and open WhatsApp | All parents get it | Weekly | Two steps, then 11 single buttons | One button for the group; "One by one" with Next ★ | Send → **Alert 9 and open WhatsApp** | Says who gets what before you press | IMPROVE |
| Last messages | Host who sends the same thing | Weekly | Nowhere | Top of "Your own words" ★ | – → **Last time** / पिछली बार वाला | Uses the host's own saved text | NEW ★ |
| Cancel a class | Parents don't come for nothing | Monthly | Message, 5 steps | Message, or batch → Change | Class cancelled → **No class** / क्लास नहीं | Saved and told in one go | IMPROVE |
| Change time for one day | Host | Monthly | Message → Time changed | Batch → Change time | Change time for one day → **Only this day** / सिर्फ़ इस दिन | One screen for both, with a choice | MERGE |
| Change the weekly time | Host | Rarely | Edit batch | Batch → Change time | Edit → **Every week** / हर हफ़्ते | The message to parents is ready at once (today nothing tells them) | IMPROVE |
| Extra class | Host | Monthly | Your classes card | Batch, and on a day without class on Today | Extra class – / एक्स्ट्रा क्लास | Opens with the next free day | IMPROVE |
| Second class the same day, chosen students | Host before a show | Rarely | Tool "Scheduling" | Extra class → choice | Scheduling → **Second class, or a few students** / दूसरी क्लास, या कुछ स्टूडेंट | Own switch | EXTRA TOOL |
| Holiday | Host | Rarely | Message | Same, and My page → Class times | Holiday – / छुट्टी | Dates as "Thu 24 Dec", never a bare date box (G.5) | IMPROVE |
| Batches (create, edit, end) | Host | Monthly | Your page → Batches and students | Students → batch | Batch – / बैच | The batch screen is one place for time, seats, fee, students | MOVE |
| Students list | Host | Weekly | Inside each batch only | **Students tab**, all in one list | Batches and students → **Students** / स्टूडेंट | Find box (from 9 students), one chip per batch | NEW |
| One student (attendance, fee, parent, note) | Host asked "how much do I owe" | Weekly | Three screens | **Student card**, from any name ★ | – → the child's name | Fee, this month, parent's WhatsApp, move, left | MERGE ★ |
| "Active" and "Waiting for parent" chips | Nobody (everybody is active) | – | Every student row | Only when a parent hasn't joined | Active → gone | "Parent hasn't joined · Send link" | HIDE |
| Add students (one by one, paste numbers) | Host | Monthly | Batch → Add | Batch, and the Students tab | Add students – | Hint: "Leave the name blank, the parent fills it in" (A.8) | IMPROVE |
| Invite link for parents | Parent joins | Weekly at first | Batch | Batch, student card | Invite → **Send the join link** / जुड़ने का लिंक भेजें | – | RENAME |
| Move to another batch | Host | Rarely | Student row | Student card | – | – | MOVE |
| Student left | Host | Rarely | Student row | Student card, last row | Left – / चले गए | – | MOVE |
| Export students (Excel) | Host's own copy | Rarely | Batches | Students → Download Excel | – / Excel डाउनलोड करें | – | MOVE |
| Free first class (on/off, what to bring) | More students | Rarely | Your page row | My page row | Free first class – / पहली क्लास मुफ़्त | – | KEEP |
| Trial requests (accept, other day, no) | More students | Weekly | Card on Today | "Waiting for you" on Today | Trial requests – / ट्रायल | One line until opened | IMPROVE |
| Enrol after the trial | More students | Weekly | Trial requests | Same line on Today, after the class | Enrol → **Add to the class** / क्लास में जोड़ें | – | RENAME |
| Waitlist | Full batch | Rarely | Tool "Scheduling" | Batch | Waitlist – / वेटलिस्ट | Offered when a batch fills up. Own switch | EXTRA TOOL |
| Levels and badges | Parent sees progress | Monthly | Tool, admin Off | Student card | Levels & badges – / लेवल और बैज | Not named while the admin switch is Off | EXTRA TOOL |
| Families list with tags | Host with 10+ families | Monthly | Tool, admin Off | Students → Families chip | Families list → **Families** / परिवार | As above | EXTRA TOOL |
| Offer message to past families | Host filling seats | Rarely | Tool, admin Off | Message → Offer | Campaign text → **Offer** / ऑफ़र | As above | EXTRA TOOL |

### 3b. For hosts with food, services, or things made at home
| Feature | Helps whom, how | How often | Where now | Where next | Name now → EN / HI | Working better | Verdict |
|---|---|---|---|---|---|---|---|
| Orders for today, by time | Cook | Daily | Food Today | Same, in time order with classes if they have both | – / आज के ऑर्डर | Always on Today, whichever page is chosen | IMPROVE |
| Prep list (how many of each) | Cook | Daily | Food Today | Same | Prep list → **To make** / क्या बनाना है | – | RENAME |
| Add an order | Cook, from WhatsApp | Daily | Log orders → New | Button on Today and on Orders | Log orders → **Add order** / ऑर्डर लिखें | Regular customers as one-tap names ★ | RENAME |
| Collected, cancelled | Cook | Daily | Orders | Row on Today and Orders | – | Collected is one tap, with Undo | IMPROVE |
| Payments (UPI, Cash on the row) | Cook | Daily | Payments | Same, next to class fees for a mixed host | Payments – / पेमेंट | The number on the tile | KEEP |
| Payment request on WhatsApp | Cook | Weekly | Payments row | Same | – | – | KEEP |
| Today's menu message | Cook | Daily | Message | Same | Today's menu – / आज का मेन्यू | – | KEEP |
| Menu items, price, veg and allergens | Buyer | Weekly | Your page → Your menu | My page → Menu | Your menu → **Menu** / मेन्यू | Switch items on and off in the list itself | IMPROVE |
| Max a day | Cook | Rarely | Item form | Same | – | – | KEEP |
| Festive or weekly menu | Cook at Diwali | Rarely | Your page | My page, when it is on | Festive menu → **Special menu** / ख़ास मेन्यू | – | EXTRA TOOL |
| Tiffin list (plans, customers, monthly dues, pause days) | Cook with monthly customers | Daily for a few | Your page | Orders → Tiffin | Tiffin roster → **Tiffin list** / टिफ़िन लिस्ट | Goes into the Excel file (C.3) | EXTRA TOOL |
| Excel of orders | Cook | Monthly | Orders | Same | – | Tiffin payments added | KEEP |
| FSSAI number | Buyer, law | Once | Your page | My page, with the number itself on the row | FSSAI number – | Shown big until it is accepted, then one line | KEEP |
| Food Seller Declaration | Buyer, law | Once | Publish, More | Same | – | Words untouched | KEEP |
| Followers of a kitchen, "new menu" alert | Cook and regulars | Weekly | Public page | Same; count on My page | Follow – / फ़ॉलो करें | – | KEEP |
| Services or items (name, price, stock, days) | Buyer | Monthly | Your page | My page | Your services / Your items – | – | KEEP |
| Jobs (when, done, paid) | Host with services | Weekly | Log jobs | **Jobs tab** | Log jobs → **Add job** / काम लिखें | Same row as food orders | RENAME |
| Away until a date | Neighbours don't wait | Rarely | Your page | My page status card | Away – / अभी नहीं | One switch with a date | MOVE |
| Help me set a price | New host | Rarely | Next to price boxes | Same | – / क़ीमत सोचने में मदद | Opens on tap only | KEEP |

### 3c. The host's page and growth
| Feature | Helps whom, how | How often | Where now | Where next | Name now → EN / HI | Working better | Verdict |
|---|---|---|---|---|---|---|---|
| Page status (live, paused, waiting, draft) | Host | Weekly at first | Your page | Top of My page | – | One sentence and one button | IMPROVE |
| Share on WhatsApp, Copy link | More students | Weekly | Your page, 1.2 screens down | Second thing on My page | – | Always in sight | MOVE |
| QR code | Host at the door | Rarely | Behind the Poster tool | With the poster | QR – | – | KEEP |
| Poster to print | Host | Rarely | Tool | My page → Share | Poster and QR – / पोस्टर और QR | – | EXTRA TOOL |
| "Create with AI" text to copy | Almost nobody | Rarely | Poster screen | One small line there | – | Helps almost nobody. Keep it because it costs nothing | KEEP |
| Photos of the space | Buyer | Rarely | Your page | My page | Photos of the space – | "Being checked" is shown as done from your side | IMPROVE |
| About you, class times, price | Buyer | Rarely | Rows on Your page | Tap the words on a small copy of the page | About you – | Edit where you see it | IMPROVE |
| Host states (safety facts) | Parent | Once | Your page | My page | Host states – | Words untouched | KEEP |
| Tower and flat | Parent, after accepting | Once | More → Profile | More → You | Confirm your flat – | My page says so when the page shows another tower than the confirmed flat, as today | KEEP |
| Ask for the clubhouse as the place | Host without room at home | Rarely | More, own row | Same: own row on More | Today's words | Was wrongly folded into Events | KEEP |
| How it's going (month in numbers) | Host | Monthly | Your page **and** More | My page only | How it's going → **This month** / इस महीने | One home | MERGE |
| Summary of last month (1st to 7th) | Host | Monthly | How it's going | Same | – | – | KEEP |
| Milestones | Host, a small smile | Rarely | Your page **and** More | Inside This month | Milestones – / अब तक | One home | MERGE |
| Openings of the page in 7 days: in all, by poster QR, by shared links | Host | Weekly | Your page | My page: the number on top, the two sources one tap below | – | Today's words, with "only you see this" | KEEP |
| Tips for your page | New host | Rarely | More | More → Learn | Tips for your page → **Tips** / सुझाव | – | MERGE |
| Ideas to start something new | Someone who may host | Rarely | Home, Profile, Your page | Home row "Run something from home?" (since 31 Dec 2026 a strip below the last listing, Aditya), and More → Learn for hosts | See ideas and start – | Not on a live host's page any more | MOVE |
| Second and third page, switching | Host with two kinds of work | Rarely | More, Pages | My page: chips at the top | Switch page → the page's name | No switching for daily work ★ | IMPROVE |
| Ratings from parents (admin Off) | Parent | Rarely | Tool-like, Off | My page → This month | Your ratings – | Not named while Off | KEEP |
| Recommendations (admin Off) | Resident | Rarely | Listing page, Off | Same | – | As above | KEEP |
| Events, going, take part, results, certificate (admin Off) | Host of a workshop | Rarely | Tool, Off | My page → Events | Your events → **Events** / इवेंट | "You're going" changes when an event is over or cancelled (G.6) | EXTRA TOOL |
| Extra tools | Host who has settled in | Rarely | More → More tools | More → Extra tools | More tools → **Extra tools** / एक्स्ट्रा टूल | One switch per tool; the first step opens | RENAME |
| Offers at the right moment | Host | Rarely | Five places | Same places, one roof (§12) | – | – | IMPROVE |
| "Want more tools?" one-time card | Host | Once | Today | The gentle reminder (§12) | – | – | MERGE |

### 3d. For parents and residents
| Feature | Helps whom, how | How often | Where now | Where next | Name now → EN / HI | Working better | Verdict |
|---|---|---|---|---|---|---|---|
| My child's day | Parent | Daily | My activities → This week | **Home**, first strip | This week → **Today** / आज | One button: "Can't come?" | MOVE |
| Absent today, running late, on leave | Host knows | Weekly | Class page, and one button on My activities | One sheet from the strip ★ | Tell Meera → **Can't come?** / नहीं आ पाएंगे? | Late, absent, away: three choices in one place | MERGE |
| "Present" alert | Parent at work | Daily | Phone alert, Updates | Same | – | – | KEEP |
| Class page (fees, attendance, notes) | Parent | Weekly | 4 screens long | Same address, shorter | – | Now, Pay, This month. Older months behind one line | IMPROVE |
| Pay by UPI, copy UPI ID, "I've paid" | Parent | Monthly | Class page | Strip on Home when a fee is due, and class page | – | – | IMPROVE |
| WhatsApp the host | Parent | Weekly | Class page | Same | – | – | KEEP |
| Child's progress, certificates (admin Off) | Parent | Rarely | Class page | Same | – | – | KEEP |
| Rate the class (admin Off) | Parent | Once | Class page | Same | – | – | KEEP |
| Remove us from this class | Parent's right | Rarely | End of class page | Same place, same words | – | Named in the legal text | KEEP |
| Join a class by link ("Yes, that's us") | Parent | Once | `/join/…` | Same | – | Words untouched; one screen | KEEP |
| Child's name and age group: confirm card | Parent's right | Once | Top of My activities, can fill 2 screens | Same place, one at a time, with the child's day still visible | – | Never covered, never in the queue; no longer pushes classes away | IMPROVE |
| Browse by type | Everyone | Weekly | Three chips | Same three chips, one line | – | Chips stay on one line at 320 px in Hindi | KEEP |
| Search, voice | Everyone | Weekly | Home and Search | Same | – | – | KEEP |
| "What parents are asking for" | Everyone, hosts | Rarely | Search | Same | – | – | KEEP |
| Filters (age, days, time, price, seats) | Parent | Rarely | Home | Behind one chip | More filters → **Filter** / फ़िल्टर | – | KEEP |
| Compact listing card | Everyone | Weekly | Home | Same | – | Smaller photo space when there is no photo | IMPROVE |
| Trending, Featured | Almost nobody in a society of 30 to 60 pages | Rarely | Home | Hidden until there are 40 live pages | – | Says plainly: helps almost nobody now | HIDE |
| Demand box ("Didn't find it?") | Neighbour, hosts | Rarely | End of the list, empty searches | Same | Tell neighbours what you need → **Ask for it** / बताएं क्या चाहिए | "Hosts see what neighbours ask for. Never your name." (C.7) | RENAME |
| Saved | Resident | Rarely | A whole tab | Chip on Home | Saved – / सेव किए | – | MOVE |
| Listing page | Everyone | Weekly | `/p/…` | Same address | – | Who, when, how much, where, seats on the first screen | IMPROVE |
| "On Aangan since … · … classes held" | Parent: facts instead of praise | Once | Listing page, under the name | Same place, one line | – / सितंबर 2026 से आंगन पर · 104 क्लास हुईं | Same rules as today: every live page shows its first month; classes only on a class page, and only from 10 | KEEP |
| Free trial | Parent | Rarely | Sheet on the page | Same | Book free trial – | Remembers what you were booking through sign-in | IMPROVE |
| Ask for a seat, batch-mates | Parent | Rarely | Listing page | Same | – | – | KEEP |
| Order on WhatsApp, custom order | Buyer | Weekly | Food page | Same | – | The button is there before sign-in and says why it asks | KEEP |
| Follow a kitchen | Regular customer | Rarely | Food page | Same | – | – | KEEP |
| Request a service or a thing | Buyer | Rarely | Page | Same | – | – | KEEP |
| My tiffin | Buyer | Weekly for a few | My activities | My classes, under "Orders" | My activities → **My classes** / मेरी क्लास | Title turns into "My orders" for someone with only orders. Today a buyer sees only a tiffin plan. A list of the buyer's own single orders or jobs doesn't exist, because the host writes those down without an account; it would need a database change and isn't planned | RENAME |
| Event page, Going, Interested (admin Off) | Resident | Rarely | `/event/…` | Same | – | See G.6 | IMPROVE |
| Report this page | Safety | Rarely | End of page | Same words and place | – | – | KEEP |
| Share a page | Neighbour | Rarely | Page | Same | – | – | KEEP |

### 3e. Account, set-up, and everything around it
| Feature | Helps whom, how | How often | Where now | Where next | Name now → EN / HI | Working better | Verdict |
|---|---|---|---|---|---|---|---|
| Welcome cards (3) | Almost nobody | Once | Before Home | Address opens Home; one line on Home for new visitors | – | Show the listings instead of describing them | HIDE |
| "What brings you here?" | Nobody | Once | Before Home | Gone; the Home row does it | – | – | HIDE |
| Language | Everyone | Once | Big switch, everywhere | Small button, everywhere | EN / हिं → **हिं A+** | With text size | MERGE |
| Bigger text | Older neighbours | Once | Profile | Same small button | Bigger text – / बड़े अक्षर | – | MOVE |
| Interests question | Nobody | Once | Resident set-up | Not asked (G.1) | – | Columns stay | HIDE |
| Children's ages question | Nobody, and it is about children | Once | Resident set-up | Not asked (G.1) | – | The untrue line "We show classes that fit" goes with it (C.7) | HIDE |
| Tower | Parent, host | Once | Before Home | Asked when it is needed (first trial, order, page) | – | – | MOVE |
| Sign in: mobile, email, Google | Everyone | Rarely | Three-way choice | Mobile first; the others one tap below | Sign in – | Says what you were doing: "Trial at Meera's Kathak" | IMPROVE |
| Face ID or fingerprint | Regular users | Rarely | Card on several screens | The queue (§12), and More → You | – | – | MERGE |
| Two consent ticks and alerts choice | Law | Once | Own screen | Same screen as the name | – | **Words and ticks untouched** | MERGE |
| "We've updated our terms" | Law | When it changes | Own screen | Same | – | Untouched | KEEP |
| Name, edit name | Everyone | Once | Own screen | With the ticks; More → You | – | – | MERGE |
| Install on the home screen | Regular users | Once | Card | The queue | – | – | MERGE |
| Phone alerts, test alert | Everyone | Once | Settings | Profile or More → Alerts | Settings → **Alerts** / अलर्ट | Asked when the first class or order exists | MOVE |
| Updates list | Parent | Weekly | Bell | Bell | Updates → **Alerts** / अलर्ट | "Present" lines fold into one per day; what needs you on top | IMPROVE |
| Quiet hours | Parent | Once | Alerts | Same | – | – | KEEP |
| Download my data | Your right | Rarely | Profile | Privacy & data | – | Host Agreement tick, food declaration, FSSAI checks, tiffin notices added (A.14) | KEEP |
| What you agreed to | Your right | Rarely | Profile | Privacy & data | – | – | KEEP |
| Delete my account | Your right | Once | More, in one list with business rows | Privacy & data | – | Reach 3 taps on purpose | MOVE |
| Terms, Privacy, Complaints, Host Agreement | Your right | Rarely | Profile, foot of every host's page | Same, on **every** host's page, also before signing in | – | All four, as today | KEEP |
| Need help?, complaints | Everyone | Rarely | Three places | One button on More, Profile and error screens | Need help? – / मदद चाहिए? | Opens WhatsApp with the name of the screen, nothing else | IMPROVE |
| See the welcome screens again | Nobody | Never | Settings | Gone | – | Plain: helps nobody | HIDE |
| Switch between host and resident | Host | Weekly | More, 0.7 screens down | Pill at the top | – → **⇄ Resident**, **⇄ Host** | One tap | IMPROVE |
| Sign out | Shared phone | Rarely | Profile | Same | – | – | KEEP |
| Offline screen, install icon, share picture | Everyone | – | – | Same, new look | – | – | IMPROVE |
| Concierge set-up and claim link | Host whose page Aditya built | Once | `/claim/…` | Same | – | Ends on the same "Send for checking" | KEEP |

### 3f. Admin (look only; not redesigned)
Drafts, pages, flats, photos, FSSAI, hosts, requests, demand, reports, grievances, ideas and kits, tips, guide, RWA page, import, audit log, six switches: **KEEP** all. Three things that slow Aditya down, for a later run: (1) Home lists counts, but approving a page needs a second click into the page and a third for its photos; a page, its photos and its flat could be checked on one screen. (2) There are 20 places in four groups; "waiting for you" could be one list. (3) With "Send for checking" (§8), approving is the moment the page goes live, so that button should say so.

**What helps almost nobody, in plain words:** the welcome cards, "What brings you here?", interests, children's ages, "See the welcome screens again", Trending, the "Active" chip, and "Create with AI". Six of these eight go. Trending waits until there are 40 live pages, and "Create with AI" stays as one small line because it costs nothing.

## 4. The day-one app

Everything not on these lists has to earn its place later.

**A new class host sees:** Today (next class, Mark attendance, Fees, Message) · Students · My page (status, share, page details) · More with nine rows (You, Alerts, Bigger text and language, Extra tools, Learn for hosts, Need help?, Privacy & data, Terms, Sign out).
**A new food, service or made-at-home host sees:** the same four places. Today shows orders or jobs, and the second tab is Orders or Jobs.
**A new parent sees:** Home (your child today, search, three chips, the listings) · My classes (their class, fees, tell the host) · Profile (eight rows).
**A neighbour who isn't signed in sees:** Home with the listings, at once. No questions first.

What isn't there on day one: waitlist, second class, pausing a fee, discounts, per-class fees, poster, special menu, tiffin list, levels, families, offers, events, trending, milestones, tips cards, the ideas card on a live page.

## 5. Screen review

**EXISTS** = stays, gets the new look and words. **WEAKER** = exists, doesn't do its job well enough, changes as described. **NEW** = doesn't exist today. **Every old address keeps working**: where a screen merges, its address opens the new place (a server redirect with the same id), because WhatsApp messages, alerts and printed QR posters point there.

### 5a. New
| Address | Screen | Replaces |
|---|---|---|
| `/host/students` | Students, everyone in one list, find box, one chip per batch. For other hosts the same address shows Orders or Jobs | The search through each batch |
| Sheet on any host screen | Student card: fee, this month, parent, move, left | Pieces of three screens |
| Sheet on Home and My classes | "Can't come?": late, absent, away for some days | Three buttons on the class page |
| Sheet on every screen | Language and text size | Big switch, and Bigger text in Profile |
| Sheet on Today | Extra tool reminder | One-time card |

### 5b. Resident and public
| Address | Tag | What happens |
|---|---|---|
| `/` | WEAKER | Your child's strip, search, one line of chips, listings on the first screen |
| `/search` | EXISTS | "Ask for it" wording |
| `/saved` | EXISTS | Opens from the Saved chip. No longer a tab; address stays |
| `/activities` | WEAKER | My classes: today, classes, trials, orders. Confirm-card shows one at a time |
| `/activities/[enrollment]` | WEAKER | From 4 screens to about 2; older months behind one line. It is at 168.4 KB, so it must lose code, not gain |
| `/activities/progress/[enrollment]` | EXISTS | – |
| `/activities/rate/[code]` | EXISTS | – |
| `/updates` | WEAKER | Alerts: what needs you first, "present" lines folded by day |
| `/profile` | WEAKER | Eight rows |
| `/profile/alerts` | EXISTS | – |
| `/profile/settings` | WEAKER, merges | Opens Profile › Alerts. "See the welcome screens again" goes |
| `/profile/name` | EXISTS | – |
| `/profile/flat` | EXISTS | – |
| `/profile/help` | EXISTS | – |
| `/profile/legal` | EXISTS | – |
| `/profile/data`, `/profile/consents`, `/profile/delete` | EXISTS | Behind one row, "Privacy & data" (this name is in the legal text) |
| `/profile/ratings` | EXISTS | – |
| `/p/[code]/[[...slug]]` | WEAKER | The front door: who, when, how much, where, seats on the first screen. Stays: "On Aangan since … · … classes held" under the name, Terms · Privacy · Complaints at the foot |
| `/event/[id]` | WEAKER | G.6: an ended or cancelled event says so and no longer "You're going" |
| `/event/certificate/[entry]` | EXISTS | – |
| `/report/[code]` | EXISTS | – |
| `/ideas`, `/ideas/[slug]`, `/ideas/disclaimer` | EXISTS | – |
| `/join/[token]` | EXISTS | Same words, new look |
| `/tiffin/[token]` | EXISTS | – |
| `/waitlist/[batch]` | EXISTS | – |
| `/terms`, `/privacy`, `/host-agreement`, `/contact` | EXISTS | New look only |

### 5c. Getting in
| Address | Tag | What happens |
|---|---|---|
| `/language` | WEAKER, merges | Opens Home. Home shows one line "हिंदी में देखें" for a first visit |
| `/welcome` | WEAKER, merges | Opens Home |
| `/onboarding` | WEAKER, merges | Opens Home |
| `/onboarding/resident` | WEAKER, merges | Opens Home; tower is asked when needed |
| `/onboarding/host` | WEAKER | 8 screens instead of 21 (§8) |
| `/signin` | WEAKER | Mobile first, and says what you were doing |
| `/signin/phone`, `/signin/email` | EXISTS | – |
| `/signin/mobile` | EXISTS | – |
| `/signin/name` + `/signin/consent` | WEAKER, merge | One screen: name, the same two ticks, the same alerts choice, word for word |
| `/signin/finish`, `/signin/continue` | EXISTS | – |
| `/signin/updated` | EXISTS | – |
| `/claim/[token]` | EXISTS | Ends on "Send for checking" |
| `/~offline`, not-found, error | EXISTS | New look; one way out each |

### 5d. Host
| Address | Tag | What happens |
|---|---|---|
| `/host/today` | WEAKER | For the person, all pages in one, next class on top |
| `/host` | WEAKER | My page: status, share, this month, page details |
| `/host/more` | WEAKER | 9 to 12 rows, and a main heading (G.4) |
| `/host/more/tools` | WEAKER | Extra tools: one switch per tool, with where it lives |
| `/host/attendance` | EXISTS | – |
| `/host/attendance/[batch]/[date]`, `…/class/[slot]` | WEAKER | Two columns, notes first, G.4 fixes. Must not grow |
| `…/tell`, `…/class/[slot]/tell` | WEAKER | Copy beside WhatsApp (C.3) |
| `/host/batches` | WEAKER, merges | Opens `/host/students` |
| `/host/batches/[id]` | WEAKER | Batch: time, seats, fee, students; one row of actions |
| `/host/batches/new`, `/host/batches/[id]/edit` | EXISTS | Same form, chips for days and usual times |
| `/host/batches/[id]/add` | WEAKER | One box at a time; hint about the name (A.8) |
| `/host/batches/[id]/time` | WEAKER | "Only this day" or "Every week" |
| `/host/batches/[id]/levels`, `…/waitlist` | EXISTS | Tools |
| `/host/today/extra` | EXISTS | Opens with the next free day |
| `/host/today/add` | WEAKER, merges | Opens `/host/today/extra` |
| `/host/message` | WEAKER | Message first, batch already chosen, one button |
| `/host/fees` | WEAKER | Names first; UPI ID small at the end |
| `/host/fees/pause` | EXISTS | Tool |
| `/host/trials`, `/host/trial` | EXISTS | – |
| `/host/insights` | EXISTS | This month: the rest of the numbers, today's words |
| `/host/bio`, `/host/photos`, `/host/states`, `/host/when` | EXISTS | Opened from My page |
| `/host/poster` | EXISTS | Tool |
| `/host/tips` | EXISTS | Learn for hosts |
| `/host/pages` | WEAKER, merges | Chips at the top of My page; "Add another page" stays here |
| `/host/publish` | WEAKER | "Send for checking" with the same ticks |
| `/host/agreement` | EXISTS | Words untouched |
| `/host/families`, `/host/campaigns`, `/host/ratings` | EXISTS | Tools, admin Off |
| `/host/events` and `/new`, `/[id]`, `/[id]/edit`, `/[id]/results` | EXISTS | Tool, admin Off |
| `/host/events/clubhouse` | EXISTS | Opened from its own row on More, as today; not tied to Events |
| `/host/catalog`, `/item`, `/away`, `/share` | EXISTS | Opened from My page |
| `/host/catalog/jobs`, `/jobs/new` | WEAKER | The Jobs tab |
| `/host/catalog/payments`, `/host/food/payments` | EXISTS | Bar shows Today as active, not "Your page" (a fault today) |
| `/host/food/orders`, `/orders/new` | WEAKER | The Orders tab |
| `/host/food/menu`, `/menu/item` | WEAKER | Switch on and off in the list |
| `/host/food/message` | EXISTS | – |
| `/host/food/fssai`, `/declaration` | EXISTS | Words untouched |
| `/host/food/drop`, `/tiffin` | EXISTS | Tools; hosts who use them keep them On |

### 5e. Admin and behind the scenes
| Address | Tag |
|---|---|
| `/admin`, `/admin/audit`, `/demand`, `/drafts`, `/drafts/[id]`, `/drafts/new`, `/flats`, `/fssai`, `/grievances`, `/guide`, `/hosts`, `/ideas`, `/ideas/[slug]`, `/import`, `/pages`, `/photos`, `/reports`, `/requests`, `/rwa`, `/tips`, `/tips/[slug]` | EXISTS, look only |
| `/dev/ui` | EXISTS, new parts added |
| Downloads: `/host/batches/export`, `/host/fees/export`, `/host/food/orders/export`, `/host/catalog/jobs/export`, `/profile/data/export`, `/admin/import/template` | EXISTS |
| Doors: `/host/go/[batch]`, `/host/qr`, `/host/mobile`, `/join/[token]/mobile`, `/trial/mobile`, `/again`, `/auth/callback`, `/auth/google` | EXISTS |
| `/og/p/[code]` (share picture) | WEAKER, new look: name, ages, days, price in big letters |
| `/api/*` (sms-hook, phone-event, verification-expiry, csp-report, feed-count, message-wa) | EXISTS |

**Counts:** 5 new (1 screen, 4 sheets) · 11 addresses merge into another screen and keep working · nothing is deleted.

## 6. From the page I'm on

What someone wants next, without leaving. "Sheet" = slides up over the same page.

| Screen | They want to see or change | How, without leaving |
|---|---|---|
| **Today** | Who isn't coming | On the class itself |
| | A trial came in | Accept or say no in the line itself |
| | "Neha says paid" | "Yes, received" in the line itself |
| | Move or cancel this class | Tap the class: batch sheet with Change time, No class, Message |
| | Which food is due at 7 | The orders are listed, with Collected on each |
| **Mark attendance** | A child isn't on the list | "Someone else came" at the end of the list |
| | Why a child is absent | The parent's note is under the name; else pick a reason |
| | Tell the parents | One line after marking |
| **Students** | How much does she owe, who is the parent | Tap the name: student card |
| | New student | "Add" on the same screen |
| | This batch's time, seats, fee | The strip above the names, each with Change |
| **Student card** | Mark the fee, message the parent, move, left | All on the card |
| **Fees** | One wrong mark | Undo at the bottom for 6 seconds, later in "Paid" → the name |
| | This child pays less | Tap the name: student card → Fee |
| | Last month | Arrows beside the month |
| | My UPI ID is wrong | Small line at the end, Change in place |
| **Message** | Another batch, another day | Chips above the message |
| | Different words | Tap the message and type |
| | Who gets what | The line above the button |
| **My page** | What neighbours see | A small copy of the page; tap a part to change it |
| | Is it live? | First line |
| **More** | Turn a tool on | Extra tools, and the tool's first step opens |
| **Home** (parent) | Say absent or late | Button on the child's strip: sheet |
| | Pay | Shows on the strip when a fee is due |
| | Only food, only weekends | Chips and Filter, the list changes under your finger |
| **A host's page** | Which batch fits a 6-year-old | Batches show ages; the trial picks the one that fits |
| | Ask before booking | The green **WhatsApp** button beside the main one, icon and word. Not signed in: it asks for that first, as today, because only signed-in neighbours get a host's number. The prototype skips this step |
| | Go back to this later | Save, or share it to yourself |
| **My classes** | When is the next class, was she there | On the card |
| | Older months | "Older months" opens in place |
| **Alerts** | Only what needs me | It is on top, the rest is folded by day |

## 7. Navigation

### Four ideas that hold the whole app together
1. **Today belongs to the person, not to the page.** A host with a class page and a food page sees both in one list, by time. No page switching for daily work.
2. **One home for each thing.** A batch has one screen. A student has one card, opened by tapping the name anywhere. A message has one place to be written.
3. **A door says what is behind it.** "Fees · 6 not paid" and not "Fees".
4. **One clear next step per screen,** and one ask per visit (§12).

### Host: six structures, scored
Score = expected taps per week for reaching things, from any host screen. The weekly counts are **my assumption** for a class host with 3 batches (attendance 6, notes 3, messages 2, fees 5, find a student 3, share 1, trial 1, numbers 1, a one-day change 0.5, tools and settings 0.5). I also halved and doubled each line in turn: H1 and H2 stayed tied at the top every time.

| Structure | Tabs | Taps a week to reach | Good | Bad |
|---|---|---|---|---|
| H0 · as today | Today · Your page · More | 25, plus about 12 screens of scrolling | Few tabs | Students have no home; the same batches twice on Today |
| **H1 · chosen (Q1, 24 Dec)** | **Today · Students · My page · More** | **20.5** | Students one tap away; the three Today actions stay as Aditya likes them; every place has a name | Four tabs instead of three: changes rule 4 |
| H2 · the diary | Today · Students · Fees · My page, account behind your name at the top | 20.5 | No "More" drawer to fill up again | Fees would sit twice (tab and Today action); help, privacy and settings hide behind a name in a corner, the worst place for people who aren't used to apps |
| H3 · three tabs, better Today | Today · My page · More | 23.5 | No rule changes | "Where is Riya?" still starts with "which batch is she in?" |
| H4 · one bar for everybody | Home · My classes · My work · Profile | 46.5 | No switching between host and neighbour, ever | One extra tap on every host job, every day |
| H5 · Appendix A's first idea | Today · Students · Fees · More, My page as the first card in More | 22.5 | Fees always one tap away | Fees sits twice (tab and Today action), and Share and My page move one tap further |

**H1 is chosen.** It ties with H2 on taps, so findability decides: a door marked "More" is something anyone can find, and a name in a corner isn't. If the neighbours' test shows that nobody opens More, H2 is the next candidate.

**The second tab carries the word for what you run**, and never changes while you use the app:

| You run | Second tab (EN / HI) | Behind it |
|---|---|---|
| Classes | Students / स्टूडेंट | Everyone, with a find box and one chip per batch |
| Food, or things made at home | Orders / ऑर्डर | All orders by day, and the tiffin list if it is on |
| Services | Jobs / काम | All jobs by day |
| Two kinds of page | People / लोग *(Q1 doesn't name this word; it is part of the approved plan)* | The same lists under two chips: Students · Orders |

It changes once in a host's life: the day they add a second kind of page. The app says so in one line that day. Position and icon stay.

### What Today looks like
From top to bottom, on a 320 px phone with normal data, everything down to "Later today" is on the first screen:
1. **Next up:** batch, time, how many, how many marked, and who won't come. Its button is **Mark attendance**: the first big action.
2. **Fees** with the number not paid · **Message**: the second and third big action.
3. **Waiting for you:** one line each, only when something waits: a trial request, "Neha says paid", a photo not accepted.
4. **Later today,** each class with its own Mark button. When all is marked: "All marked for today".
5. **Next days:** one line. With no class today, the card says when the next one is and offers "Extra class today".

The second list of the same batches ("Your classes") goes. What it did (Students, Edit, Extra class) is on the batch, which opens from any line.

**Two kinds of page.** The Next-up card is whatever comes first, a class or a pick-up time. The food part has its own heading, "Kavita's Tiffin · 5 orders", with **Add order** beside it. Fees reads "Fees and payments · 9 not paid" and lists both, with a chip per page.

### Resident: four structures, scored
Same method, for a parent with two children in classes (child's day 5, fees 0.5, absent or late 1, browse 1, saved 0.3, updates 1, settings 0.1).

| Structure | Tabs | Taps a week | Good | Bad |
|---|---|---|---|---|
| R0 · as today | Home · Saved · My activities · Profile | 8.4 | Known | Saved fills a tab for a society with 30 to 60 pages; the child's day is not on Home |
| **R1 · recommended** | **Home · My classes · Profile** | **2.9** | Your child's day is on Home; three big targets | Saved is a chip on Home, less visible |
| R2 · child first | My classes · Find · Profile | 4.2 | Good for a parent | Worst for the 65-year-old and for anyone without a child in a class: the first tab is empty |
| R3 · one bar for everybody | Home · My classes · My work · Profile | 2.9 | No switching | An empty "My work" for nine people out of ten |

**I recommend R1.** Home starts with a small strip for your own children and is a normal Home for everybody else.

### Someone who is host and parent
- A small pill at the top right names the *other* side: **⇄ Resident** when you are a host, **⇄ Host** when you are browsing. One tap switches and you land on that side's first tab. Today it is More → Switch to resident view, with scrolling.
- ★ Host Today also carries one quiet line for your own child ("Your child: Aarav · Art, 5:30 PM"), so an afternoon with both doesn't need switching.
- Pure residents never see the pill. Home has one row for them: **"Run something from home? Start here."** *(Aditya, 31 Dec 2026: out of the listings. One full-width strip with a light violet background, below the last listing and above "Need help?", on phone and laptop. Same words and link. Built in R5b.)*

### Three kinds of top
- **On a tab:** the title, the pill (hosts only), and one small button **हिं A+** that opens a two-line sheet: language and text size. On the resident side also the bell.
- **On any other screen:** back, the title, and the same small button.
- **On a page opened from WhatsApp:** the same small button and nothing else. The page is the message.

*Why language moves into a two-line sheet:* today's switch takes a third of the bar on every screen for something people set once, while Bigger text, which an older neighbour needs first, is hidden in Profile. The cost is one extra tap, once.

### Desktop, above 1024 px
The same tabs, the same words, in a rail on the left. Lists use the width: Today in two columns (classes left, waiting and fees right), Students as a list with the open student beside it, Fees as a table, Home as a three-column grid. Nothing exists only on desktop.

#### Wide layout: what the plan said, what was built (R4b part 2)
Aditya, 29 Dec 2026: take the recommendation, as long as every screen below 1024 px stays exactly as it is and nothing in level 3 is touched. No case changes a phone screen.

| Where | The plan or the prototype | The real screen | Chosen, and why |
|---|---|---|---|
| Today, the right column | The plan: "waiting and fees right". The prototype drew the fees on the left, and "later today" on the right | The next class, the three big actions, waiting, fees, later classes | **The plan's sentence:** classes and the three actions left, waiting and fees right. A host reads the day on one side and what is open on the other |
| Home | "A three-column grid" | A list of cards | Three columns from 1024 px. With Bigger text two, because three would cut names |
| Students, before anybody is opened | Nothing said | The list; a tap opens the student in a sheet | The right half says "Tap a name. The fee, attendance and parent then stand here." No student opens by itself: nobody should meet a child's details they didn't ask for |
| An open student's address | "An address opened on a phone and on a computer shows the same thing" (brief) | `?s=` opens a student, on a phone in the sheet | The address names the student while they stand beside the list, so the same address opens the same student on a phone. Opening one adds no step: Back leaves Students, as on a phone |
| Fees | "As a table" | Rows with name, sum, line and buttons | The same rows get columns with heads: name, sum, what the parent said, buttons. No new number |
| My page | Drawn in the prototype, not in the plan's sentence | One long column | Two columns, as drawn |
| Mark attendance | Drawn in the prototype, not in the plan's sentence | One name under the other | More names in a row, so a class of 12 needs no scrolling. The first tap on a name does the same |
| More, Profile, Message, set-up steps with the rail | Nothing said | One column | One readable column beside the rail. Long lines are hard to read |
| Sheets from below | Nothing said | They slide up from the bottom edge | A window in the middle with a ✕; the same content and buttons |
| A page opened from WhatsApp, sign-in, first set-up | "The same small button and nothing else" | One column, no bar | Unchanged in the middle, no rail: there is no bar to replace |

### Compared with Appendix A and the earlier plan
**An honest note:** the brief asked me to open Appendix A only after writing my structure. It was in the same message, so I had seen it. I wrote the five days, the job map and the scores first and judged its ideas by the same numbers, but I can't claim a fully fresh start. `IA-replan.md` I did read only afterwards.

| Idea | Mine first | Kept | Why |
|---|---|---|---|
| Host bar B (Today · Students · My page · More) | Same shape | **Both** | The scores agree. Mine adds: the second tab takes the word of what you run, and has an answer for two kinds of page |
| Host bar A (Fees as a tab) | H5 | Dropped | Fees is already one tap from Today; as a tab it would sit twice |
| "Next up" card with its action | Same | **Both** | Mine adds the parents' notes and the "nobody today" answer |
| Paid → two big choices, with Undo | Same | **Both** | The row itself turns into UPI / Cash, so no sheet covers the names |
| Saved as a chip, three resident tabs | Same | **Both** | |
| Child strip on Home reuses "This week" | A strip with one button that says absent, late or leave | **Mine** | A strip you can answer from saves the trip to the class page |
| Pill switches in one tap | Same, and it names the other side | **Mine** | "Host" on a pill can mean "you are" or "go to". An arrow and the destination can't |
| Language small and visible | One button for language **and** text size | **Mine** | Bigger text is what an older neighbour needs first |
| "First-week guide that disappears" | None | **Dropped** | It is one more card to close. The screens should explain themselves |
| "I'm stuck" opens WhatsApp with the screen name | None | **Appendix A's** | Better than my plain "Need help?". Name of the screen only, never what is on it |
| Undo instead of "Are you sure?" | Same | **Both** | Kept a question only where a message has already gone out, or for delete |
| IA-replan: Host Today stays unchanged | Changed | **Mine** | It was right for that segment. Counting finish taps and scrolling shows why it isn't enough |
| IA-replan: an offer at the moment of need, one per screen | Same | **IA-replan's** | It is the best part of that plan. §12 brings the offers under one roof and adds the fixed order |
| IA-replan: one switch for a whole group ("Scheduling") | One switch per tool | **Mine** | "Scheduling" switches on three things at once and says none of them. A waitlist is a waitlist |
| IA-replan: More has 4 groups with 16 to 21 rows | 3 groups with 9 to 12 rows | **Mine** | The page's rows live on My page; private data rows live behind one door |

## 8. First ten minutes

Counted by driving the app today; "after" was counted in the prototype. The trial is 10 taps where the phone opens the keyboard by itself and 11 where it doesn't (iPhone).

| Journey | Today | After |
|---|---|---|
| First visit to Home, until the first listing | 7 screens · 10 taps · 0 words | **1 screen · 0 taps** |
| WhatsApp link, new person, trial sent | 10 screens · 16 taps · 3 words · 16 digits | **5 screens · 11 taps** · 3 words · 16 digits |
| Host, from "I want to host" to a draft | 13 screens · 22 taps · 2 words · 16 digits | part of the next line |
| Host, until the page is sent for checking | 21 screens · 52 taps · 2 words · 19 digits, **then come back later**, tick, publish (about 6 more) | **8 screens · 33 taps** · 9 words · 19 digits, then one tap on "Go live" when the page is approved. With ★5, after the lawyer's yes: nothing more |
| Parent set-up | Part of the 7 screens above | None. Tower is asked with the first trial or order |

### What we cut, and why it is safe
| Cut or moved | Why |
|---|---|
| Welcome cards, "What brings you here?" | The listings explain the app better than cards about listings |
| Interests, children's ages | Nobody uses the answers. Decided by Aditya (G.1). The columns stay; new rows leave them empty |
| Tower before Home | Asked once, when a host needs to know it |
| Three equal ways to sign in | Mobile first. "Use email" and "Continue with Google" sit under it. Someone who used Google before still sees it first on that phone |
| Name and consent as two screens | One screen. **Both ticks, the alerts choice and every word stay exactly as they are**, unticked, in the same order |
| "When do you run it?" and later "Add your first batch" | The same question. The first batch *is* the answer |
| Seven "Host states" taps, one screen each | One screen, seven lines, each still answered by hand. Nothing is pre-answered |

### WhatsApp link to trial (5 screens)
1. **The page.** Who, ages, days, price, tower, seats on the first screen. One main button: "Book free trial · Mon 5 PM"; beside it, smaller, "WhatsApp".
2. **The trial.** Batch and day are already chosen (change with one tap); child's first name, age group, the consent tick.
3. **Your mobile.** Above it: "Trial at Meera's Kathak, Mon 28 Dec, 5 PM", so nobody wonders where it went.
4. **The code.** Fills itself from the SMS where the phone allows it.
5. **Your name**, the two ticks, the alerts choice. Then "Request sent", with the answer to "what happens now?".

The child's name stays on the phone until step 5 is done. Nothing about a child is saved before the parent has agreed.

### "I want to host" to "Sent for checking" (8 screens)
1. **What do you run?** Class · Food · Service · Made at home. *(Event joins the list when its admin switch is On.)*
2. **Its name**, and what it is (picked from a list). A small copy of the page grows on top from here on.
3. **Your first batch:** days, time, ages, seats, price. *(Food: first item, with veg or egg and its allergens, as today. Service or made: first service or item.)*
4. **Photos of the space.** "Later" is allowed; without photos the page can't be sent (as today), so step 8 asks again.
5. **Host states:** seven lines, word for word, each answered by hand.
6. **Sign in** (mobile and code), then name and ticks. It comes here so that people see their page before we ask for anything.
7. **Your flat:** tower, flat, one paper to show it is yours.
8. **Check and send.** The page as neighbours will see it. A few lines about you (today's app needs them too). Not for classes: when you work. A parent whose flat is confirmed already skips step 7. For food: the FSSAI number and the six ticks of the Food Seller Declaration, word for word. The Host Agreement in short, then its tick word for word, and one button: **Send for checking**. *(In the food journey this is the longest screen. Counted for a class only.)*

Then Today says: "Sent for checking. You'll get a message here. Nothing more to do." ★ When Aditya approves the page, its photos and the flat, it goes live by itself. Today the host must come back, tick and publish; the app also tells them that photos and flat are "still to do" when both are already sent.

**One legal line to settle first:** the Host Agreement says "nothing goes live until you publish it yourself" (line 8). See §9. **Decided 24 Dec: ★5 waits for the lawyer.** Until then the host gets one last button, "Go live", in the message that says the page is approved: still far shorter than today. Today says "Sent for checking. You'll get a message here." and leaves out "Nothing more to do".

**What this needs:** one new nullable column (when the host asked to go live), and the host's tick stored at sending time, with its version. The admin's checks stay the same, and food still needs an accepted FSSAI number. If the Host Agreement changes in between, the page waits for a new tick. *(The column may not be needed before ★5 is built; R4a checks that in its own plan.)*

## 9. Words

One word per idea, everywhere. A button says what happens when you press it.

### The words we keep to
| Idea | EN | HI | Never |
|---|---|---|---|
| The group that meets every week | batch | बैच | class, course, group |
| One meeting on one day | class | क्लास | session, slot |
| What neighbours open | page | पेज | listing, profile |
| Monthly or per-class money from parents | fees | फ़ीस | dues |
| Money for orders and jobs | payments | पेमेंट | dues |
| Not yet marked as paid | not paid yet | पेमेंट बाकी | unpaid, due, pending, overdue |
| Marked as paid | paid | पेमेंट मिला | received, settled |
| A child in a batch | student | स्टूडेंट | participant, member, kid |
| The free first class | free trial | फ़्री ट्रायल | demo |
| What the host switches on later | extra tool | एक्स्ट्रा टूल | advanced, premium, unlock, upgrade |
| Message from the app to a phone | alert | अलर्ट | notification, update, push |
| Something sent on WhatsApp | message | मैसेज | broadcast, campaign |
| Aditya looks at it | checking | जाँच | verification, review, approval |

### Every rename
| Now (EN / HI) | New EN | New HI | Where |
|---|---|---|---|
| Your page / आपका पेज | **My page** | मेरा पेज | Host tab |
| Batches and students / बैच और स्टूडेंट्स | **Students** | स्टूडेंट | New host tab |
| My activities / मेरी ऐक्टिविटी | **My classes** (or My orders) | मेरी क्लास (मेरे ऑर्डर) | Resident tab |
| Updates / अपडेट | **Alerts** | अलर्ट | Bell |
| Today's classes, Your classes | **Next up**, Later today | अगली क्लास, आज बाद में | Today |
| "Paid" · "Mark paid", two forms today | **Mark paid**, with an empty box in front | पेमेंट मिला | Fees row. A button that only says "Paid" reads as if the money had come (I stumbled over it myself) |
| Collected (orders) | **Collected**, with an empty box in front | ले गए | Orders |
| Says paid | **Parents say they paid** | माता-पिता: “पेमेंट कर दिया” | Fees |
| Parents pay to | **Your UPI ID** | आपकी UPI ID | Fees, Payments |
| Class cancelled (message) | **No class** | क्लास नहीं | Message |
| Change time for one day · Edit | **Change time** → Only this day · Every week | समय बदलें → सिर्फ़ इस दिन · हर हफ़्ते | Batch |
| How it's going | **This month** | इस महीने | My page |
| More tools | **Extra tools** | एक्स्ट्रा टूल | More |
| Scheduling | **Waitlist** · **Second class, or a few students** · **Pause a fee** | वेटलिस्ट · दूसरी क्लास, या कुछ स्टूडेंट · फ़ीस रोकें | Extra tools |
| Log orders · Log jobs | **Add order** · **Add job** | ऑर्डर लिखें · काम लिखें | Today, Orders, Jobs |
| Prep list | **To make** | क्या बनाना है | Food Today |
| Tiffin roster | **Tiffin list** | टिफ़िन लिस्ट | Orders |
| Festive menu | **Special menu** | ख़ास मेन्यू | My page |
| Publish my page (first time) | **Send for checking**, then **Go live** | जाँच के लिए भेजें, फिर लाइव करें | Set-up, Today, My page |
| Under review (flat, photos) | **Being checked** | जाँच हो रही है | Flat, Photos, My page |
| Tell neighbours what you need | **Ask for it** | बताएं क्या चाहिए | Empty search |
| Enrol | **Add to the class** | क्लास में जोड़ें | After a trial |
| Tips for your page · Ideas (on More) | **Learn for hosts** | होस्ट के लिए सुझाव | More |
| Campaign text (admin Off) | **Offer** | ऑफ़र | Message |
| Active (chip) | *gone* | | Student row |
| Settings (Profile) | **Alerts** | अलर्ट | Profile |

**The same thing has several Hindi names today.** "My activities" has four spellings (मेरी ऐक्टिविटी, मेरी एक्टिविटी, मेरी गतिविधियाँ, मेरी गतिविधियों पर वापस), "free trial" two (मुफ़्त, फ़्री), attendance two (हाज़िरी, अटेंडेंस). R1 brings each down to one.

"My" on a door, "your" in a sentence: the tab says **My page**, the sentence says "Your page is live."

### Dates (G.5)
Always the day and the month in letters: **Thu, 24 Dec** · **गुरु, 24 दिस**. Never 12/24/2026. A date box opens our own row of day chips (today, tomorrow, the next five), and "Another day" opens the phone's own calendar; the chosen day is then shown in letters. The tiffin start date gets limits: not before today, not more than 60 days ahead.

### Legal lines that name a screen or a button
Nothing here changes a consent sentence, a tick or the food declaration. Production was counted again on 24 Dec 2026: 3 profiles (1 admin, 2 test), 0 Host Agreement ticks. **No real resident yet**, so a screen's name may be corrected inside `launch-1` and logged.

| Text | Names | We rename it? |
|---|---|---|
| Privacy, Contact | Profile → Help and complaints → "Raise a complaint" | No |
| Privacy; the re-accept screen, line 1 (EN + HI) | Profile → Privacy & data: Download my data, What you agreed to, Delete my account, Keep my account, Your ratings and recommendations | No. All these names stay |
| Privacy, child's data | My activities → "Remove us from this class" | **Yes, "My activities" → "My classes"**: one line (`privacy.en.md`, line 83), in R3b |
| Privacy | "Saved list" | No, still true as a chip |
| Privacy, Host Agreement | "Confirm your flat", "Flat confirmed" | No |
| Terms, Host Agreement | "Report this page" | No |
| Privacy | "Running late", "Absent today", "On leave" | No, the three choices keep these names inside the sheet |
| Privacy | "WhatsApp {your name}" | No |
| Terms, line 39 | "The publish screen shows the number" | No. The number is still shown on that screen |
| Host Agreement, line 94 | "tick the new version before you publish again" | No |
| **Host Agreement, line 8** | "**nothing goes live until you publish it yourself**, signed in to your own account" | **This is the one real question.** With the ★ idea "Send for checking goes live by itself", the host's last act is Send, not Publish. I would read Send as publishing, but that is the lawyer's call. Until answered, R4a ships the short set-up and keeps one last button, "Go live" (Aditya, 24 Dec) |
| Privacy | "Stop levels and badges" | No |
| Terms, "Money" (EN + HI) | "I've paid" and "Mark paid" are notes, not receipts | No. Both buttons keep exactly these words, also in Hindi ("मैंने पेमेंट कर दिया", "पेमेंट मिला") |

New row for the lawyer list: **77**, "The host ticks the Host Agreement and taps Send for checking; the page goes live when the admin approves, without a second tap. Does that fit 'nothing goes live until you publish it yourself' (Host Agreement, line 8), and may that line say 'until you send it for checking yourself' inside `launch-1`?" It is in `LAWYER-CHECKS.md` since 24 Dec, when Aditya said yes to that ★ idea. The allergen words are row **78**.

## 10. Look and motion

### What "2026 standard" means for these people
**How I studied:** this machine can't open the sites of PhonePe, Google Design, Nielsen Norman Group or Apple, so I read **search extracts only**, not the articles. What I write about how WhatsApp, a UPI app, MyGate and a food app behave on screen is partly from memory. Treat it as a hint.

- **WhatsApp** moved its tabs to the bottom in 2024, with four labelled tabs. So four labelled tabs is something every neighbour already does all day (gsmarena, 9to5google).
- **A UPI app** (PhonePe's 2025 redesign) kept its main actions in exactly the same place, because people reach for them without reading. So: Mark attendance, Fees and Message never move.
- **MyGate** puts "let this visitor in" on its first screen (its own help pages). So: what waits for you is on Today, and you answer it there.
- **A food app** (from memory) shows veg, price and a button on every line, before you sign in. Our food page does too.
- **Google's research on bolder design:** 46 studies, over 18,000 people; the main button was found up to four times faster, and people over 45 caught up with younger ones. It is Google testing its own design. The brief's second point, that removing text labels made things harder, I could not confirm in the extract; I follow it anyway, because it costs nothing.
- **Pop-ups** (Nielsen Norman Group): not before people have got something, best after a finished job, and never several on a small screen.
- **Apple's design awards 2026** (Tide Guide, Moonlitt, Grug among them): one strong idea per screen, big numbers, few boxes.

**So for this audience "2026" is not glass and glow. It is:** one big clear thing per screen · numbers and names large, everything else quiet · fewer boxes, more space · the answer before the tap · the same place every time · it answers your finger at once · it works in the sun and in big letters.

### Three looks, on the same screens
All three are in the prototype behind the small "Look" button.

| | **A · Courtyard** | **B · Peacock** | **C · Diary** |
|---|---|---|---|
| Idea | Today's violet, marigold and cream, made calmer. Violet only where you can press; marigold only for "waits for you" | Deep blue-green and marigold on a cool white | Ink on warm white, ruled lines instead of boxes, a marigold marker for what matters |
| Feels like | A friendly neighbour | A calm, serious tool | The diary the host already uses |
| Strong at | Known from the logo and the poster; warm | Best contrast in the sun; stands apart from the violet UPI apps | Fewest boxes, fits most on a small screen |
| Weak at | Violet is also PhonePe's colour, and Fees sits next to money | A new colour for poster and icon; nearer to WhatsApp green, so the WhatsApp button needs its own green and always its word | Plainest; food and gifts look a little dry |

**A, Courtyard, is chosen (Q2, 24 Dec).** It keeps what people have already seen (the icon and every shared page), and most of the gain comes from the calm, not from the colour. From C I took the ruled lists: names now stand on lines, not in 36 separate cards. That did more for calm than any colour.

### The rules of the look (all three)
- **Three layers, not one white card for everything:** (1) one *lead card* per screen in colour: the thing to do now; (2) *lists* on lines, straight on the page; (3) *quiet lines* in grey. A white card only where something can be opened or answered.
- **An arrow only where a tap opens another screen.** Buttons have words. Where a name can be tapped, something shows it: an arrow, or the word "Change" beside it.
- **A button that marks something shows an empty box** ("☐ Mark paid", "☐ Collected"), a finished one shows a tick. Without the box, "Paid" reads as done.
- **Sizes:** screen title 21 · lead line 26 · names and body 17 (16 at least) · small lines 14 to 15, never for the only copy of something you need · tab names 13. Bigger text: ×1.2 on all.
- **Touch:** every target ≥ 44 px, main buttons 52 to 56, in the lower half where the screen allows it.
- **Corners:** 8, 14, 24, round. **Shadow:** one soft one, only on the lead card and on sheets.
- **State is never only a colour:** paid has a tick and the word, absent has a cross and the word, late has the word.
- **Batches are told apart by their name, never by a colour code**, so nobody has to learn colours.
- **Pictures:** real photos of the space or nothing. No photo: no picture box at all, instead of 180 px of empty violet. The pictures in the prototype are drawings that stand in for photos.

### Contrast (measured, WCAG; body text needs 4.5, large text and signs 3.0)
| Pair | Courtyard | Peacock | Diary | Needs |
|---|---|---|---|---|
| Text on the page | 16.2 | 14.9 | 16.1 | 4.5 |
| Small grey text on the page | 7.3 | 7.2 | 7.4 | 4.5 |
| Small grey text on white | 7.7 | 7.6 | 7.8 | 4.5 |
| Link on the page | 6.9 | 7.5 | 16.1 | 4.5 |
| Main button text | 7.2 | 7.9 | 17.2 | 4.5 |
| Light button text | 6.2 | 6.7 | 14.3 | 4.5 |
| Lead card text | 10.8 | 10.5 | 16.9 | 4.5 |
| Lead card small text | 7.6 | 7.7 | 7.8 | 4.5 |
| Lead card button text | 11.5 | 9.3 | 17.2 | 4.5 |
| WhatsApp button text | 5.0 | 5.7 | 5.0 | 4.5 |
| Waiting card text | 15.1 | 14.0 | 15.3 | 4.5 |
| Waiting card small text | 6.8 | 6.8 | 7.0 | 4.5 |
| "Not paid yet" tag | 7.6 | 7.6 | 7.6 | 4.5 |
| "Paid" tag | 5.5 | 5.5 | 5.5 | 4.5 |
| Red word or sign | 6.2 | 6.2 | 6.2 | 4.5 |

All pairs pass in all three looks. The switched-off main button (grey on sand) is 5.2 to 1 or better, so it can still be read.

### Logo
| | Idea | 48 px | Round crop | One colour |
|---|---|---|---|---|
| **1 · The tile** | Today's "आ", redrawn: heavier, optically centred, with a marigold line that is the floor of the courtyard | Yes | Yes | Yes |
| **2 · The courtyard** | A courtyard seen from above: a square ring with one open door, and a marigold dot in the middle | Yes | Yes | Yes |
| **3 · The doorway** | An arch with "आ" standing in it | The letter gets small | Yes | Yes |

**1, the tile, is chosen (Q2, 24 Dec).** It says the name, it is already the app's icon, and people who can't read English know it. Logo 2 is the better sign and the better story ("aangan" means courtyard). All were drawn by hand as vector shapes; the letter comes from Baloo 2, whose licence allows it. Not in the bars, not on Google's sign-in screen.

### Motion
| Where | What moves | How long |
|---|---|---|
| Any press | Shrinks to 97% | 120 ms |
| Sheet | Up from the bottom, back down | 300 in, 220 out |
| Fee row turns into UPI / Cash | The two buttons slide in from the right, the name stays | 180 ms |
| Paid | The row leaves the list; a line below says who, how much, how, with Undo | 220 ms |
| Changing tabs | Short fade only | 120 ms |
| Opening a page from a card | Browser view transition where it exists; nothing where it doesn't | 220 ms |
| Page sent for checking, first trial accepted | One small tick with a ring, once | 400 ms |
| **Mark attendance** | **Nothing but the press** | 0 |

Only position and opacity move. "Reduce motion" on the phone leaves fades only. View transitions don't play on the phone's own Back gesture, and a tap can get lost while one runs, so they are used only from a card to its page, and the prototype and the app must both work the same without them.

**Later:** dark mode (the colours are already named by job, so it is a second list, not a rebuild) · a Diwali or Holi strip on Home, nothing more.

### Every surface people see
| Surface | What it becomes |
|---|---|
| Sign in | One question, one box, "what you were doing" above it |
| Empty | One sentence, one thing to do. Never a blank box, never a sad face |
| Loading | The shape of the screen in soft grey, at once; no spinner |
| Error | What happened, "Try again", and "I'm stuck" (WhatsApp with the screen's name) |
| Offline | "No internet. Pages you opened lately still work." and Try again, as today |
| Alerts on the phone | Name first, then the fact: "Riya is present · Beginners, 5:04 PM". No emoji, no exclamation mark |
| Share picture (WhatsApp) | Name, ages, days and price in big letters, readable in a chat bubble |
| Poster and QR | Same letters and colours; the QR stays black on white |
| Certificate | Same frame, first name only, as today |
| Install icon | The tile, also as a one-colour version for Android |
| Bars and status bar | Page colour, no logo |

## 11. States

Designed for **normal**: 3 batches with 12 students, 1 trial, 1 note, 6 fees open. Heavy: 6 batches with long names, 25 students each, Hindi, Bigger text.

| Screen | Empty | One | Normal | Very full | Loading | Offline | Error |
|---|---|---|---|---|---|---|---|
| **Today** | New host: "Add your first batch". No class today: when the next is, "Extra class today" | One class, no "Later today" | First screen holds next class, Fees, Message, what waits | At most 3 lines wait, then "3 more"; later classes in lines | Grey next-up card and two tiles | The last opened copy, with "No internet" on top (pages opened lately work offline today) | "Couldn't load today" · Try again |
| **Mark attendance** | "No students yet" · Add students | One name, full width | Two columns, 12 names on one screen of a normal phone (10 at 320 × 640) | One column from 13 names, or when a name is longer than 9 letters; button stays in reach | Grey rows | The mark says "Not saved · Try again" on the name, as today. Nothing pretends to be saved | The mark goes back, with a line that says so |
| **Students** | "Add your first students" · Paste numbers | No find box, no chips | Chips, 36 names on lines, find box | Find box on top stays; 150 names load in pieces of 40 | Grey lines | Last list, no changes | Try again |
| **Fees** | "Everybody has paid." when all are paid; "No students yet" for a new host | One row | 4 to 6 names on the first screen | Says-paid first, then not paid; paid ones folded | Grey rows | Reading only, says so | The row goes back to not paid |
| **Message** | "Add students first" | Batch chosen | Batch chosen, message ready | Batch chips scroll sideways, chosen one first | Grey | No alert can go out, and it says so; Copy still works | What went out and what didn't |
| **My page** | Set-up checklist | – | Status, share, numbers, parts | Long names wrap to two lines, then cut | Grey | Reading only | Try again |
| **Home** | "No pages here yet" · Ask for it | One card, no filters | Strip, chips, two cards on the first screen | Two children: one line each; three classes: the next, "2 more today" | Grey cards | Last list | Try again |
| **A host's page** | A closed page: "This page isn't open right now", other pages below | One batch: no list | Two or three batches | Six batches: the first three, "3 more" | Grey | "No internet" with WhatsApp link if known | Page not found, search |
| **My classes** | "No classes yet" · Find one | One card | Two cards | Trials and orders under their own heading | Grey | Last list | Try again |
| **Orders** | "No orders yet" · Add order | One row | By day, by time | Grouped by time, find box from 15 | Grey | Last list | Try again |

Heavy pictures are in `shots/`, and the prototype has a switch under "Look": Normal · Very full · Empty · Every tool on · **Unusual days** (a class moved, cancelled or added, a trial outside the age range, a child who left, a photo not accepted). For a host, the same sheet also shows My page while it is a draft, being checked, paused, taken down or closed.

## 12. Extra tools, and one prompt at a time

### The tools
"Extra tools. Free, like everything here." That line stands once, at the top of the list. Never "locked", "unlock", "upgrade", never a padlock.

**For class hosts**
| Tool EN / HI | One line | Moment of need | First step that opens | Where it lives then |
|---|---|---|---|---|
| **Waitlist** / वेटलिस्ट | Keep names when a batch is full | A batch reaches its seats, or an add is refused as full | That batch's waitlist, with its link to share | Batch, one line |
| **Second class, or a few students** / दूसरी क्लास, या कुछ स्टूडेंट | Practise twice a day, or with some only | Host picks a day that already has the class | Extra class with that choice open | Extra class |
| **Pause a fee** / फ़ीस रोकें | Ask for less when a child is away for long | A parent's leave covers 7 days or more in this fee month | That child's pause | Student card → Fee |
| **Discounts** / छूट | Sibling, early or your own reason | Two children with the same parent; or a fee changed by hand twice | Pick the kind | Student card → Fee |
| **Per-class and one-time fees** / हर क्लास या एक बार की फ़ीस | For drop-ins and workshops | Host puts "0" or "per class" words into the fee | The batch's fee | Batch → Fee |
| **Poster and QR** / पोस्टर और QR | Print it for the notice board | After "Share my page" is used 3 times | The poster, ready | My page → Share |
| *Levels and badges, Families, Offer, Events* | | | | *Shown only if Aditya's admin switch is On. Off today, so never named* |

**For food hosts:** Tiffin list / टिफ़िन लिस्ट ("Monthly customers, pause days, dues"; moment: the same person ordered on 5 days in two weeks; lives in Orders) · Special menu / ख़ास मेन्यू ("For Diwali or for the week"; moment: from 14 days before a festival in the app's fixed list; lives on My page) · Poster and QR.
**For services and things made at home:** Poster and QR only, so they get no regular reminder; the offer appears after the third share.
**Parents and residents:** nothing. Their app is simply simple.

### The two reminder styles, both in the prototype
- **Style 1, Aditya's:** every 15 days a sheet with all tools that are still off, each with Turn on.
- **Style 2:** the same rhythm, one tool that fits, with the reason from the host's own records ("Beginners is full: 12 of 12. Keep a waitlist?") and "See all extra tools".

**Style 2, every 15 days, is chosen (Q3, 24 Dec).** In style 1 the host sees five offers and no reason; the easy answer is to close it. Style 2 asks one question that can be answered without reading a list. If none of the tools has a reason, **nothing is shown that time**: no reason, no reminder.

### The rules, for both
1. First choice is always the moment of need, on the screen where it happens.
2. The regular one: at most every 15 days, only after a finished job and back on Today. Never on opening the app, on Mark attendance, offline, or while a trial or a parent's note waits.
3. **Turn on · Not now · Don't remind me.** Starts after 14 days and 5 days of real use. Two "Not now" in a row: 30 days. A third: it stops. Extra tools stays in More. (These numbers are proposals, not research.)
4. Turn on opens the tool's first step.
5. The tool sits on the screen of its job, marked "New" until it has been opened once. **Today never grows.** With every tool on, Today looks exactly the same; the batch has one more line, the student card two more, My page two more. That case is in the prototype ("Look" → "Every tool on").
6. On, but not used for 30 days: one offer to hide it. Hiding never deletes anything.
7. Only the host's own records. Never "hosts like you".
8. A tool whose admin switch is Off is never shown or named.
9. Never an extra tool: attendance, students, fees, message, trials, share, Excel, language, help, privacy, consent, report, delete account, anything that keeps money right.

### Where the memory lives
`tool_offer` can hold "Not now", but its function accepts only `levels`, and three tables with fixed lists (`profile_feature`, `host_tool`, `host_offer`) each hold a part. Widening their lists would mean dropping a check, which rule 2 forbids. So: **one new additive table, `host_extra`**: profile, tool (a short name, no fixed list in the database; the app's own list decides), on or off, switched on at, opened at, last used at, "not now" count, quiet until. A first read fills it from the old tables, which stay. It is covered by Download my data, is deleted with the account, and gets a row in `docs/RETENTION.md`. Row rules: only the owner reads or writes, with its own database test.

### One prompt at a time
| Place in the queue | Prompt | When it may ask | "Not now" |
|---|---|---|---|
| 1 | Phone alerts | Right after something worth an alert exists: first class joined, first trial request. *(For a neighbour who orders food: no card. Orders go through WhatsApp, so the app can't know that one was sent and has no "order ready" alert; brief of 26 Dec)* | 30 days, twice at most |
| 2 | Put Aangan on your home screen | Third visit on another day | 30 days, twice at most |
| 3 | Face ID or fingerprint | After the second SMS code on the same phone | 60 days, twice at most |
| 4 | Extra tool | See above | 15, then 30 days, then never |
| 5 | A tip, or an idea to start something | A quiet Today, no class within the hour | Next one after 15 days |

- **At most one ask per visit** (a visit ends after 30 minutes without a tap). If the first in line isn't due, the next may ask; if none is, nobody asks.
- It sits at one place: a slim card at the end of the first screen of Today or Home. Style 1 and 2 use a sheet, because a tool needs an answer.
- **The box about what we keep about a child** ("Please confirm…") and **"Is that you?"** are not prompts. They stand first on My classes, in full and word for word, one after the other ("1 of 2"). On Home it is one line in the "waiting for you" colour that leads there, under the child's day, so that it no longer pushes "Can't come?" two screens down.
- **Never in the queue, never covered by it:** consent, "Is that you?", the updated terms, safety, a cancelled class, an unsent mark.
- Memory: `host_extra` for tools; for the rest the phone's own storage, as install and passkey do today.

## 13. Claude's ideas ★

The best ten. "IN" ones carry a ★ in the prototype. **Aditya said yes to all ten on 24 Dec 2026;** number 5 waits for the lawyer.

| # | ★ Idea | Problem, for whom | Saves | Costs | Replaces | Risk | Call |
|---|---|---|---|---|---|---|---|
| 1 | **Today is for you, not for one page.** Classes and orders of all your pages in one list, by time | A host with two kinds of page doesn't see tonight's orders while the class page is chosen | 4 taps, several times a day; one kind of mistake | Medium. No new data; Today reads up to three pages | Page switching for daily work | A very full Today. Drawn and checked | **IN** |
| 2 | **One card per student,** opened from any name | "How much do I owe?" needs three screens today | 2 to 4 taps, 1.5 screens of scrolling | Medium. A sheet, ≤ 30 KB, no new data | Row buttons on three screens | None that I see | **IN** |
| 3 | **Names in two columns** on Mark attendance, up to 12 names | A host with one free hand scrolls 2.6 screens | All the scrolling | Small. No code added: a style | The one-column list for small batches | Long names, big letters: then it goes back to one column by itself | **IN** |
| 4 | **One after another.** After one WhatsApp opens, "Next: Dev's parent" waits | 6 reminders mean finding the next name each time | About 5 taps in 13, and all the searching | Small. No new data | Single buttons in a long list | Nobody can see if WhatsApp was really sent, so the app says "opened", not "sent" | **IN** |
| 5 | **Send for checking, and it goes live by itself** | A new host waits, must notice, come back, tick and publish. Some never will | 6 taps and a day or more | One nullable column, a small change in approving | The second visit | The legal line in §9: needs the lawyer. Without it there is one last button | **IN, waits for the lawyer.** Until then one last "Go live" button |
| 6 | **Neighbours see the listings first.** No questions before Home | A 65-year-old meets 7 screens before the first kitchen | 6 screens, 10 taps | Small, it removes code | Welcome, three questions | We know less about them. Nobody used the answers | **IN** |
| 7 | **"Can't come?" one button, three answers:** late, absent, away | Parents hunt for the right button on a page of 4 screens | 1 to 2 taps, up to 2.3 screens | Small, a sheet | Three buttons | – | **IN** |
| 8 | **Last time.** Your own last message to this batch, ready to send again | Hosts who send the same words every week | A typed message | Small. The text is already stored (`host_message`) | – (adds one chip; the empty box is what it replaces) | An old date inside an old text: the app marks dates before sending | **IN** |
| 9 | **Regular customers as names.** "Kapil · Dal ×2, as last time" | A cook writes the same order every morning | 1 tap and the typed name | Small. From the host's own orders | – (adds a row of names above the empty name box) | An old order repeated by mistake: it opens filled in, it isn't saved at once | **IN** |
| 10 | **Your child, on your host Today.** One quiet line | A host who is also a parent switches sides at the busiest hour | 2 taps | Small | Switching | One more line on Today. Only when the child has a class today | **IN** |

**The rest, for later or on request**
- LATER · Voice note into a message ("say it, we write it"): lovely for hosts who don't type, but it needs a paid or on-phone service and a privacy line.
- LATER · A paper register to print for one batch and month. Helps hosts who don't trust the phone yet.
- LATER · "Who hasn't paid" as one message to the group without names ("Six fees are open"), so nobody is named in a group.
- LATER · A tiny line on Alerts, "You're all caught up", once everything is read.
- LATER · Long-press on a batch chip for Message. Hidden, so never the only way.
- LATER · Calendar file for a parent ("Add to my calendar").
- LATER · Marks made without internet are kept on the phone and sent later. Today a mark says "Not saved · Try again". Helpful in the basement, but it is real building work.
- LATER · Admin: approve page, photos and flat on one screen (§3f).
- QUESTION, touches money · A true one-tap "Paid" on the row, for hosts who turn it on themselves. Aditya said no on 13 Dec because of mis-taps, and I agree: the row turning into UPI / Cash costs the same three taps as today without any reading. Not drawn.
- QUESTION, touches children's data · Letting a second parent see the same child. Many families need it. It needs its own consent and a lawyer's answer. Not drawn.

## 14. How we will know it worked

Look after 4 weeks with real hosts. Only counts, no names, no typed text. Each needs a starting number from the first week.

| # | Measure | From | Good sign (my guess) |
|---|---|---|---|
| 1 | Hosts who mark attendance in 3 of 4 weeks | `attendance_marked` | 7 of 10 class hosts |
| 2 | Share of marked classes that are marked on the same day | database count | 8 of 10 |
| 3 | Fees marked in the app, per host and month | **new** `fee_marked` | 6 of 10 fees |
| 4 | Trial requests per 100 openings of a page from a link | page view + **new** `trial_requested` | Twice the first week |
| 5 | New hosts who get from the first question to "sent" | **new** `setup_step` | 6 of 10, same day |
| 6 | "Need help?" from the same screen | **new** `help_opened` with the screen's name | No screen above 1 in 5 |
| 7 | Reminder answers: Turn on, Not now, Don't remind me | **new** `prompt_shown` (R4b: its third answer is `never`) | Turn on beats Don't remind me |
| 8 | Did people open More? | page view `/host/more` | If under 1 in 5 hosts in a month, look at structure H2 |

**The moment that proves Aangan's worth (Aditya, 25 Dec 2026):** a host's first trial request from a neighbour they didn't know, because it brings them something WhatsApp doesn't.
- **What can be measured:** the database can show each class page's first trial request, and how long it took after going live (`trial_request`: page and time; `business.published_at`). A host can't request a trial on their own page. The rows go after 400 days, or earlier if the asking neighbour deletes their account.
- **What can't:** whether the two people knew each other. The app never claims it. Ask the hosts, in the talks after launch.
- No new event, screen or number for this in R2b.

**Six new events, approved 24 Dec 2026:** `trial_requested` · `fee_marked {method, from}` · `setup_step {step}` (R4a; Privacy names it since 28 Dec 2026, ★ R4a-c) · `help_opened {screen}` · `prompt_shown {prompt, answer}` · `tool_turned_on {tool, screen}` (R4b; named `screen`, because `from` is a word our own filter blocks for every event; Privacy names it, lawyer row 85). None carries an amount, a name, a phone number or a typed word. And one fix to an old one: `more_row_tap` sends the whole address with its ids; it should send the row's name only (E.3).

**Where a trial request started: yes (Aditya, 26 Dec 2026; built in R3a part 2, `src/lib/trials/from.ts`).** `trial_requested` carries one fixed word, `from: link | app | unknown`, and nothing else: no page, person, class or child. `link` = the page was opened from outside (a WhatsApp link, the poster's QR code). `app` = the person came from Home, Search or Saved. `unknown` = anything else; never guess. It has to survive the way through sign-in. A hint, not proof that the two were strangers.
**Repaired in R3a part 1:** `fee_marked` lost its word for the screen (`from`) in our own privacy filter since R2b, so the counts since 25 Dec carry only how it was paid.

## 15. Build runs

Seven runs instead of six: R4 is split, because host set-up touches publishing and legal text and shouldn't share a run with the tools. **After each run the app is whole:** no tab or button leads to something a later run builds, and every old address opens something. Every run changes words, so every run runs **`phone-layout.spec.ts` whole on both phones**, plus all `@critical` tests.

| Run | What it builds | Database | Size limits (KB gz) | Tests touched | `@critical` guards |
|---|---|---|---|---|---|
| **R1 · New clothes** · **BUILT** (24–25 Dec 2026; `docs/handoff-R1-2026-12-25.md`) | The look's colours, sizes and parts on every screen. Small button for language and text size. One-tap pill. One prompt at a time (without tools). All renames that don't move a screen. Dates in letters (G.5), ended events (G.6), the three accessibility faults (G.4), untrue lines (C.7), the full address in `more_row_tap` (E.3). Logo, icon, share picture, error, empty and offline screens. **Bars stay as they are** | None | Shared part 149.9 → ≤ 150; Mark attendance ≤ 161.4; class page ≤ 168.4 | `phone-layout`, a11y, icons, share picture, language, prompts, events | Sign-in, consent words unchanged, attendance, privacy pages |
| **R2a · Today and Students** · **BUILT** (25 Dec 2026; `docs/handoff-R2a-2026-12-25.md`) | Four host tabs. Today for the person. Students tab with find box and batch strip. Orders and Jobs in the same place for other hosts. Batch screen. Attendance in two columns. My page and More in their first new shape, so that no row is lost | None | Today ≤ 160; Students ≤ 160; Mark attendance ≤ 161.4 | host-today, batches, attendance, food-today, jobs, two-page host | Attendance, host sees only own students, RLS |
| **R2b · Fees and messages** · **BUILT** in two parts. **Part 1** (25 Dec 2026; `docs/handoff-R2b-part1-2026-12-25.md`): student card with Move, one Fees list, paid in the row with Undo, Remind all, Copy, earlier months, tiffin in Excel, A.8. **Part 2** (26 Dec 2026; `docs/handoff-R2b-part2-2026-12-26.md`): Message with "Last time", Change time with "Every week", Extra class, each on one screen with one button; Remind all goes on where the host stopped | Student card. Paid in the row with Undo. Remind all, one by one. Copy on both messages (C.3). Message in one screen. Change time with "Every week" and its message. Hint about the child's name (A.8). Tiffin payments in Excel | None planned; Aditya's answer 3 (25 Dec): small additive functions, `20270113100000_r2b_fees.sql`; part 2: two empty columns and functions, `20270114100000_r2b2_messages_times.sql` (his answer 3 for part 2) | Fees ≤ 162; Message ≤ 163; student card ≤ 30 on tap | fees, message, time change, extra class, roster, exports | **Money**, message goes only to own parents, attendance |
| **R3a · The front door** · **BUILT** in two parts. **Part 1** (26 Dec 2026; `docs/handoff-R3a-part1-2026-12-26.md`): Home without questions, sign-in with the mobile first, name, tower and ticks on one screen, true weekly times. **Part 2** (27 Dec 2026; `docs/handoff-R3a-part2-2026-12-27.md`): the host's page, the trial that remembers, allergen words, alerts card, `trial_requested` | Host's page, with its facts line, the legal links at the foot and the word on the WhatsApp button (`legal.spec.ts` and `s13e-trust.spec.ts` hold the first two). Trial that remembers. Mobile first sign-in. Name and ticks on one screen. Home without questions; tower when needed (G.1). Old set-up addresses open Home. **Two parts** (Aditya's answer 1, 26 Dec) | None (columns stay, new rows leave them empty); part 1: a new version of one read function, `20270115100000_r3a_true_times.sql` | Page ≤ 159; Home ≤ 161; trial sheet ≤ 30 | listing, trial, sign-in, consent, onboarding, search, legal, trust | **Sign-in, consent, privacy, children** |
| **R3b · The parent's side** · **BUILT** (27 Dec 2026; `docs/handoff-R3b-2026-12-27.md`) | Three resident tabs. Child strip. "Can't come?". My classes. Shorter class page. Alerts folded by day. One legal line renamed | None planned; one read-only function for Home, `20270116100000_r3b_my_day.sql` (Aditya told on 27 Dec) | Home ≤ 162; class page ≤ 166 (from 168.4) | activities, class page, updates, saved, deletion | Parent sees only own child, consent card, privacy |
| **R4a · Becoming a host** · **BUILT** (27 Dec 2026; `docs/handoff-R4a-2026-12-27.md`) | Set-up in 8 screens. My page final. Send for checking, then one last "Go live" button (★5 waits for the lawyer). More rows in Download my data (A.14); half-finished sign-ups (A.17). **★ R3a-b:** a host's page with batches shows no "For" (Aditya's yes, 27 Dec 2026) | Two nullable columns on `business`, `sent_at` and `page_ok_at` (the second for Aditya's yes, his answer 5; the tick already had its table), and functions: `20270117100000_r4a_become_host.sql` | Set-up ≤ 163; My page ≤ 163 | onboarding-host, publish, claim, admin approve, data export | **Consent and Host Agreement tick, food can't go live without FSSAI**, admin rules |
| **R4b · Extra tools and desktop** · **BUILT** in two parts. **Part 1** (28 Dec 2026; `docs/handoff-R4b-part1-2026-12-28.md`): table, Extra tools, offers, reminder, Privacy words. **Part 2** (29 Dec 2026; `docs/handoff-R4b-part2-2026-12-29.md`): desktop, tip on a quiet Today, poster, certificate, `TRY-IT.md`, the reminder that waits for Undo | Extra tools with one switch each. Reminder. Offers under one roof. Side rail above 1024 px. Poster and certificate in the new look | **New table `host_extra`** (approved 24 Dec) with its row rules, export, deletion, RETENTION | Extra tools ≤ 160; reminder ≤ 10 on tap | tools, offers, features, desktop, poster | RLS on the new table, deletion, hidden tools never named |

**Between the runs:** nothing waits for a phone test (Q5, 24 Dec). Each run is tested on both phone sizes by script as always, and adds its numbered checks to `docs/PHONE-TESTS.md`. **After R4b:** Aditya's phone tests and the neighbour test (`TRY-IT.md`), then what they find is fixed. Then the last run of the pre-launch audit (S-AUDIT run 3). *(That order is my proposal: an audit before the fixes would have to be done twice.)*
**Error reports come from the server only (E.1, Sentry; corrected by Aditya, 24 Dec 2026).** R1 takes the browser start out and tests that no name, number, flat or child leaves the server. Aditya sets the key (`SENTRY_DSN`) after R1 is live.
**Notes the audit left for docs** (test map rows 134 to 143, milestones in SEGMENTS, the old address in PHONE-TESTS lines 8 and 281, G.8): done in R1.

### The audit's findings, one row each
| Finding | Answer | Run |
|---|---|---|
| **G.1** Set-up asks for interests and children's ages | Not asked any more. Columns `interests`, `kid_age_bands`, `no_kids` stay | R3a, done 26 Dec |
| **C.7** "We show classes that fit" isn't true | The line goes with the question | R3a, done 26 Dec |
| **C.7** "Tell neighbours" isn't true | "Ask for it. When 2 neighbours want the same thing, it shows here. Never your name." (Aditya's answer 3) | R1 |
| **C.3** No Copy on the absent-child message and the fee reminder | Copy beside WhatsApp on both, and in "one by one" | R2b, done 25 Dec |
| **C.3** Tiffin payments are in no Excel | In the orders file | R2b, done 25 Dec |
| **G.5** Dates that look like mm/dd | Always "Thu, 24 Dec"; own day chips; limits on the tiffin start date | R1 |
| **G.6** Ended or cancelled event says "You're going" | "This event is over" or "Cancelled by the host"; the unused line `page.food` goes | R1 |
| **G.4** Attendance rows hide the parent's note from screen readers | The note is part of the row's spoken name | R1 |
| **G.4** Quick filters don't say if they are on | Say "on" or "off" | R1 |
| **G.4** More has no main heading | Has one | R1 |
| **A.8** The child's name before the parent joined | "Leave the name blank. The parent fills it in when they join." under the box | R2b, done 25 Dec |
| **E.1** Error reports would start in the browser as soon as the key is set | Server only, no replay, a test that nothing personal leaves; then Aditya sets the key | R1 |
| **E.3** `more_row_tap` carries an address with ids | Row name only | R1 |
| **A.14** Download my data misses some rows | Agreement tick, food declaration, FSSAI checks, tiffin notices and money, order tower. A customer's flat and the free notes stay out: the file promises that nobody else's flat is in it | R4a, done 27 Dec |
| **A.17** Half-finished sign-ups keep the number | Deleted after 7 days by the nightly job, only if the person never said yes to anything and nothing hangs on the account | R4a, done 27 Dec |
| **G.8** Three stale places in the docs | Corrected | R1 |

### Ideas found while building
Each waits for Aditya's yes (level 2 in the brief). The last column has the answer.

| ★ | Found in | Problem | What it would give | Cost | Advice, then the answer |
|---|---|---|---|---|---|
| **★ R1-a · No price talk on a finished event** | R1 | A cancelled or finished event still shows "₹200 per person" and "For the whole event. Pay the host directly." under "Cancelled by the host" | Nobody pays for something that isn't happening. The words are about money, so they were left alone | Small: hide two lines when the event is over or cancelled; one test | **Aditya, 25 Dec 2026: yes. Built in R3b,** with his answer 4 of 27 Dec: a cancelled event that had a price keeps one line, "Already paid? Ask Meera." |
| **★ R1-b · Sheets that open faster** | R1 | On a slow phone (Pixel 5 profile, Fast 4G, 4× slower processor) the trial sheet and the date sheet in Mark attendance take about 0.4 s to open; the target is 0.3 s. It was the same before R1 (measured side by side) | The two most used sheets feel instant | Medium: a lighter sheet, or draw the first line before the rest loads. No new tool | **Aditya, 25 Dec 2026: yes. The date sheet in R2a (0.10 s), the trial sheet in R3a part 2: 0.22 s signed out, 0.25 s signed in (was 0.47)** |
| **★ R2a-a · Tabs for a host with only events** | R2a | A host whose only page is an event page has no bar at the bottom, so there are no tabs; they reach everything from My page. It was so before R2a, and Events is still switched off | Every host's app has the same shape, and Today can show the next event and how many are coming | Small to medium: "Events" as the word on the second tab, one card on Today; no new data | **Aditya, 25 Dec 2026: yes, but only together with switching Events on.** Not in any redesign run |
| **★ R2b-a · Remind all goes on where you stopped, also after the phone closed the app** | R2b | "Remind all" knows for whom WhatsApp was opened only while the app is open. A phone short of memory may close Aangan while WhatsApp is in front; then the list starts again at the first parent, and the host taps **Skip**. Remembering it on the phone needs a phrase in Privacy › "On your phone", which lists what is kept there. The same list also doesn't name an older memory: "Opened ✓" at an absent child's parent (since S6a) | Nobody is reminded twice by mistake | Small: a few lines of code, numbers of fees only, for one day, never sent to us. One phrase inside `launch-1`, "for which parents you opened WhatsApp today" (HI, for the record: "आज आपने किन माता-पिता के लिए WhatsApp खोला"), logged, lawyer row 80 | **Yes (Aditya, 25 Dec 2026).** Built in R2b part 2, both memories with the one phrase |
| **★ R3a-a · The host sees the tower of a neighbour who asks for a trial** | R3a | A host gets "Neha asks for a trial" with no hint of where Neha lives. The tower is in Neha's account when she filled in the optional box, but no host sees it, and in R3a nobody new may | The host knows if the family is next door or at the other end, and it feels like a neighbour, not a stranger. Useful for classes at home and for pick-up | Small in code: one more word on the trial card. But it is a new use of a person's data: the line at the box ("So pages from your tower come first.") and Privacy have to say so **before** the person fills it in; towers given earlier were given for another reason and must not be shown. Lawyer row needed | **My advice: not now.** Ask 5 hosts after launch if they miss it. If yes: a separate choice at the trial ("Show my tower to Meera"), never automatic. **Waiting for Aditya** |
| **★ R3a-b · "For" that agrees with the batches** | R3a part 2, on the live version | A class page has two places for ages: each batch ("11–13 yrs") and the page itself ("For: Everyone"). A host who changes one doesn't think of the other, so a page can say both. It was so before the redesign; the new first screen makes it easier to see | A neighbour reads one answer to "is this for my child?" | Small: on a class page with batches, leave out "For", as "When" is already left out for the same reason. Search and the filters stay as they are | **Yes (Aditya, 27 Dec 2026): in R4a**, which rebuilds My page, where the host fills it in. A page without batches keeps "For" |
| **★ R3b-a · Many old fees answered at once** | R3b | A host who never marks fees leaves a line per month for the parent. Since R3b a fee that is due stands on Home, so a parent who paid ten months in cash reads ten open fees and must say "I've paid" ten times (each month on its own, as the plan wants). Home shows two and leads to the rest, so nothing is hidden, only long | One tap for all older months: "I paid all of these". The host still confirms each payment, or all of them, themself | Medium: a new action for the parent and for the host, both about money | **Wait for a real host (Aditya, 27 Dec 2026).** Not built, in no run, until a real host has this. The better cure is then on the host's side: a line on Fees, "11 months not marked for Riya. Paid?" |
| **★ R4a-a · Change a page's name later** | R4a | A page's name can't be changed in the app once it is saved. The old set-up said it could. A typing mistake needs a message to Aditya | A host puts it right alone | Small to medium: one box in "About you". The name is part of the page's address and stands on posters, so old links must keep working (they do: the code decides), and a live page's new name needs a look by Aditya | **My advice: yes, after launch,** together with a second "Page is fine" for live pages. **Waiting for Aditya** |
| **★ R4a-b · An alert when a page is sent, and when it is ready** | R4a | Aditya sees a sent page only when opening the admin side; the host learns it is ready by WhatsApp, if Aditya taps Send | Nobody waits longer than needed | Small: two more kinds of phone alert, without a name on the lock screen. New alerts are level 2 | **My advice: the one for Aditya yes, the one for hosts not yet** (few hosts have alerts on). **Waiting for Aditya** |
| **★ R4a-c · Count how far new hosts get (`setup_step`)** | R4a | The count is approved (part 14) and built, but Privacy lists every usage count by name and doesn't name this one. So our own filter dropped it at first | Aditya sees at which screen new hosts stop, the fifth measure of part 14 | Tiny: one phrase in Privacy ("how far you got when setting up a page", lawyer row 84) and one line of code | **Yes (Aditya, 28 Dec 2026).** Built in R4a: the phrase stands in Privacy, the count is on. It carries the screen's name and nothing else, up to "sent" |
| **★ R4b-a · Send only the words a screen needs** | R4b part 1 | Whoever opens Aangan gets every sentence of the whole app once, in their language: about 59 KB in English, 71 KB in Hindi (compressed), also a neighbour who looks at one page. It was so before the redesign. It isn't in our page sizes, because those count program code only | The first opening gets quicker on a weak connection, most of all in Hindi, and a neighbour's phone no longer holds the words of host and admin screens | Medium: every screen part that runs on the phone must say which words it needs; one forgotten line shows as an empty label. A session of its own, with a check for that | Yes, but after the neighbour test, not in part 2. **Open** |
| **★ R4b-b · The reminder waits for "Undo"** | R4b part 1 | After Mark attendance the small question comes up over the line "2 marked present · Undo". While it is open, Undo can't be tapped. Nothing is lost: the class stands under "Marked today" and can be opened and changed | A tap by mistake can be taken back at once, also on the one day in 15 when the app asks something | Small: ask only once that line is gone, and only if the host touched nothing since, so that nobody taps "Turn on" by mistake. But a host who closes the app right after attendance would then hardly ever see a reminder | Leave it as approved and watch for it in the neighbour test. **Aditya, 28 Dec 2026: yes. Built in R4b part 2** |
| **★ R5a-a · Four small things part 19d promises and the app never had** | R5a | The line-by-line check found four lines that stand in 19d but never existed, also not before the redesign: ask again for yesterday's service request with one tap · edit an order (today: delete and add again) · show the jobs of one day · "Paused" on a parent's class whose page is paused | Fewer taps for a cook who mistyped; a parent isn't surprised by a page that rests | Small each. "Edit an order" is the useful one | **My advice: "Edit an order" after the first real cook asks for it, the others not.** **Waiting for Aditya** |
| **★ R5a-b · Send a page's words back with a reason** | R5a, journey 8 | Aditya can refuse a photo or a flat paper with a reason, and the host reads it. For the words of a page there is only "Page is fine". If something in them is wrong, he has to write to the host himself | The host sees on My page what to change, and the page comes back by itself | Medium: one reason on the page (a new column, additive), one line on My page and on Today | **My advice: yes, before more than about ten hosts.** Until then WhatsApp does it. **Waiting for Aditya** |
| **★ R5b-a · "Cancel" at the sign-up asks first** | Aditya, 31 Dec 2026: "I pressed Cancel after the code without realising it deletes the account" | After the code, **Cancel** stands top left, exactly where the arrow **←** stood on the screens before. The thumb means "one step back". But on "Your name" and "Before you start" it ends the sign-in, deletes the half-made account and forgets a waiting trial request, without a word. On "Your mobile number" the same word only signs out, and **Skip for now** is there anyway. So one word does two things and says neither | Nobody loses the code, the name and the waiting request by one wrong tap. Whoever really wants out still gets out, and we keep nothing | Small: one little sheet, two sentences in English and Hindi, tests. Sign-in files only, no database, no legal text. **Proposal:** (1) Keep the deletion. Someone who never agreed must leave nothing behind. (2) Tapping **Cancel** opens a sheet: **"Stop signing in?"** · "You haven't agreed to anything yet, so we keep nothing. Next time you need a new code." Big button **Go on**, below it as a plain line **Stop and delete**. With a trial waiting, one line more: "Your trial request goes too." (3) On "Your mobile number" no Cancel at all: **Skip for now** is the way out. **Against it:** one tap more for the few who do want out, and the word "delete" may frighten a new person. That is why the sheet says first that nothing was kept, and why **Go on** is the big button. **Weaker way:** only rename Cancel to "Stop and delete": cheaper, but the thumb still lands there by habit | **My advice: go (8/10), as the first thing after the neighbour test.** Cheapest check before: in the neighbour test nobody signs in, so ask one person to sign up on their own phone and watch the top left corner. **Waiting for Aditya. Not built** |
| **★ R5b-b · "Your child: Tara · Art" on a host's Today can be tapped** | R5b, first-time eyes | A host who is also a parent sees her child's class on Today, but as plain text (so decided in ★ 10). It looks like the rows around it. To say "Tara can't come" she has to find **Resident** at the top first | A mother who teaches says "can't come" in two taps from where she already is | Small: the line opens the child's class on the Resident side, the way a tapped alert does since R5b. A few bytes on Today, which has 0.4 KB left | **My advice: wait for the neighbours** (point 9 in TRY-IT.md). If two of five tap that line, build it. **Waiting for Aditya** |
| **★ R5b-c · Search finds dishes, and a kitchen says when it cooks** | R5b, first-time eyes | "rajma" finds nothing although a kitchen has it on its menu, and a food page never says "tonight, 7 to 9 PM", only its order-by time and its days | A neighbour who is hungry now sees at once if it can still be tonight | Medium: the search has to look into menus (a database change, additive) and one line on the food page | **My advice: after the first two real kitchens.** Until then the words "food", "dinner", "khana", "tiffin" find every kitchen (repaired in R5b). **Waiting for Aditya** |
| **★ R5b-d · A page whose script got lost loads itself again** | R5b, full suite | On a bad connection one of a page's 14 script files can get lost. The page then stands there complete, but no button does anything until it is loaded again. Tried on Home in both engines: 13 of 14 files are asked for once only | Nobody taps a dead button in the lift or the basement | Small to medium: a few lines that notice a lost file and load the page once more, never twice. They must stand in every page before anything else, so Home and Mark attendance have to give up the same bytes | **My advice: only if a neighbour says "I tap and nothing happens".** Never seen with a real person. **Waiting for Aditya** |

## 16. Costs

| Item | Cost |
|---|---|
| Fonts (Mukta, Baloo 2), already in the app, open licence | ₹0 |
| Logo, drawn by hand as vector shapes | ₹0 |
| Icons, the free set already in the app | ₹0 |
| Hosting, database, SMS: same plans; mobile-first sign-in may send a few more SMS than today, inside the present plan as long as sign-ups stay in the hundreds | ₹0 expected |
| New services or tools | None |
| **Total** | **₹0** |

## 17. The strongest case against this plan

1. **Nobody outside has used even the present app.** This is a second guess on top of a first guess. Five neighbours for 15 minutes could teach more than this whole document. *What would change my mind: TRY-IT.md. If two people fail the same task, that part changes.* **Aditya decided on 24 Dec to test after the runs.** So a wrong guess is found later and costs more to change.
2. **Seven runs delay the first real host by weeks,** while the present app works and waits only for the lawyer and one last audit. A host who gets three students from Aangan will forgive a long Today. *If Aditya has two hosts waiting now: build only R1, R2a and R3a, launch, and do the rest after.*
3. **Four tabs is a third more than three.** Rule 4 exists because hosts are easily lost. I say a named door is easier than a hidden one, but I can't prove it. *If the older neighbour in the test can't say what "Students" and "More" are for: go back to three.*
4. **It breaks the one habit that exists.** Aditya knows today's app by heart. After R2a they will reach for things that have moved, and will feel slower for a week.
5. **My numbers flatter me.** I counted taps in a prototype that I built and know. A new person hesitates; taps don't show that.
6. **Fewer questions means knowing less.** Without interests and ages there is nothing to suggest later. I think that is right for a society with 30 to 60 pages and right for children's data, but it can't be made good later.
7. **"Goes live by itself" removes the host's last look.** The page they sent is what appears. If Aditya corrects a word while checking, the host sees it only afterwards. *The message that says "You're live" shows the page and has "Change" beside it.*
8. **Every run changes words in two languages on many screens,** and words are where the last faults came from (a Hindi word breaking at a slash turned `main` red). That is why `phone-layout.spec.ts` runs whole in every run.

## 18. What broke when I attacked the prototype

I tapped every job myself with a script at 320 × 640 in four settings (English, Hindi, Hindi with Bigger text and very full data, English with Bigger text), then looked at the pictures. After every single tap the script checked for sideways scrolling, targets under 44 px, words wider than their button, tiny text and raw values. **Only in Chrome's engine on a computer.** This machine has no Safari engine, and no real phone has been used yet: the iPhone, the keyboard, the swipe back and the sunlight need Aditya's hand.

### What broke, and is fixed
| # | How bad | Where | What happened | Now |
|---|---|---|---|---|
| 1 | Broken | Remind all | The black "opened" line lay over the next button, so the second reminder couldn't be tapped | The line stands inside the sheet; other lines move to the top while a sheet is open |
| 2 | Broken | "Yes, received" on Today | It wrote "UPI" without asking. The database needs to know UPI or cash, and the parent doesn't say which | The same two buttons as everywhere: UPI, Cash |
| 3 | Broken | Today, very full | A class from this morning stood as "Next up" while the 4:30 class was running | The running or next class leads; older ones stand below as "not marked yet" |
| 4 | Broken | Correct a mark | One tap more than today | After saving, the names stay on the screen: "Wrong mark? Tap the name." |
| 5 | Broken | Start hosting | One tap, but two screens down | After the second page on Home, half a screen down |
| 6 | Ugly | One long name (Venkatasubramaniam) | Broke in the middle of the word | The name gets smaller instead |
| 7 | Ugly | "Paid", "Collected" | A button that looks like an answer | An empty box in front, and "Mark paid" |
| 8 | Ugly | Child's name on the coloured card | 30 px high to tap | 44 px |
| 9 | Broken on phones | Every box you type in | The prototype rebuilt the box at each letter, which can close the keyboard or spoil Hindi typing | The box stays the same one; only what changed is redrawn |
| 10 | Ugly | Fees, very full | "Remind all" stood after 23 names, five screens down | It stands above the list |
| 11 | Broken | A host's page | **Aditya found it:** Terms, Privacy and Complaints were gone | Back at the foot of every host's page. In the prototype they only show a note; the real texts stay as they are |
| 12 | Broken | A host's page | **Aditya found it:** "On Aangan since … · … classes held" was gone, and had no row in part 3 | Back under the name, one line at 320 px (two in English with Bigger text); the row is there |
| 13 | Broken | A host's page | **Aditya found it:** the WhatsApp button was an icon without its word, against the rule in part 10 | Icon and word |
| 14 | Broken | Every main screen | Facts, prices and privacy lines of today's app were missing | Compared line by line, see part 19 |
| 15 | Broken | Mark attendance | "Mark all present" also marked the child whose parent had written "sick" | That child is left out and the button counts the others, as today |
| 16 | Broken | Parent's class page | Kabir's leave was shown on Riya's page | Each child has their own notes |
| 17 | Broken | Change time | "Only this day" also changed the weekly time | Only that day changes |
| 18 | Broken | Host with two pages | One UPI ID for both pages | Each page has its own, as today |
| 19 | Broken | Message | The "new time" message was empty after saving | It is ready |
| 20 | Broken | "Someone has asked for a trial" | It showed the parent's tower | First name only, as today |
| 21 | Broken | Fees, parent's class page | With two unpaid months, "I've paid" for one month changed both | Each month is paid and taken back on its own |
| 22 | Broken | Orders | "Orders today" went down each time one was collected | It counts all orders of the day; the prep list counts what is still to cook |
| 23 | Broken | Message | "3 parents get an alert", although not everybody has turned alerts on | Today's words: "3 on Aangan · 2 on WhatsApp", then "Sent in the app to 3 parents" |
| 24 | Broken | Trial on a host's page | Offered days on which that batch has no class | The next three real class days of a batch with a free seat |
| 25 | Broken | Set-up | Food could be sent without the declaration, and a page without photos | Both are asked before "Send for checking", as today |
| 26 | Broken | Host's page, visitor | WhatsApp opened without signing in | "Only neighbours who sign in can see the host's number", as today |
| 27 | Broken | Numbers | Some sums didn't add up between Fees, Today and My page | They are computed from the same sample now |
| 28 | Broken | Extra class | Saving a second class for one batch deleted another batch's second class; a third one never showed on Today | Each stands on Today with its own marks |
| 29 | Broken | Change time, every week | The message said "from next week", but today's class moved at once | This week keeps its times |
| 30 | Broken | Orders | An order written from Tomorrow's list was saved for today | It is saved for the day it is written from, and the message says which |
| 31 | Broken | Parent and host | The same child had a different attendance and fee on the two sides | One record for both |
| 32 | Broken | Payments | Tiffin money of November vanished when it was marked paid | It is counted and listed under Paid |
| 33 | Broken | Set-up of one more page | It wiped the host's other pages and students, and asked for the flat again | Everything stays; a confirmed flat isn't asked for twice |
| 34 | Broken | Close this page | Its classes, orders and questions carried on | They stop with the page, and come back with "Open again" |
| 35 | Broken | Child-safety stop | A host's other page could still be published | None can, with today's words, until Aangan has looked |
| 36 | Broken | Saving a page as a visitor | After signing in, the page was not saved | It is saved, and Saved opens |

### Read as a 65-year-old who sees it for the first time
Fixed: nothing showed that a class name can be tapped (now "Change ›"). Extra class, the thing Aditya could not find in December, was hidden behind it.
**Still open. Watch for these with the neighbours** (since R5b they stand in `TRY-IT.md`, with four more):
1. **"हिं A+"** is one button for two things. Is it read as "language"?
2. **"Resident"** at the top: does a host know it means "see the app as a neighbour"?
3. **Attendance starts from absent.** A paper register starts from present. The button says it, but the hand has a habit.
4. **"Extra tools":** does it sound like something to pay for?
5. **Where do I change my fee?** I put it with the batch (Students). Some will look on My page. Both lead there.
6. **"Saved"** was the fourth chip on Home and needed a swipe on a small phone. *(As built it stands beside the name, always in sight.)*
7. **After WhatsApp opens,** does the person find the way back?

### What held up
150 students, ₹1,25,000, a thali with a 70-letter name, two-letter and hyphenated names, Hindi with Bigger text, an empty app, a host with two pages, and every tool switched on.

### Our own rule list (`aangan-ui` §7)
| | Check | |
|---|---|---|
| 1 | Facts only, real numbers, children, money, no ranking, free | Holds |
| 2 | Host screens: three actions, large targets, both languages | Holds. Four tabs: Aditya said yes on 24 Dec (Q1) |
| 3 | No dead ends | Holds. Tapping into the search box shows recent searches and what neighbours ask for, as today |
| 4 | Buttons say what, when, how much | Holds |
| 5 | Words on photos | Only the "1 / 4" counter, on a dark pill |
| 6 | Value bigger than label, one set of corners | Holds |
| 7 | Motion | Holds; "Reduce motion" leaves fades only |
| 8 | Break it | The table above |
| 9 | Short lines | Holds |

**Two places where I leave our own design rules on purpose,** both approved by Aditya on 24 Dec 2026:
- **Photo on a host's page:** a band of about a fifth of the screen, not 40 to 50%. The answers (which batch, when, how much, is there a seat) matter more in the first second. Tap the photo for all of them, full size.
- **Three tabs for residents** instead of Home · Saved · My activities · Profile. The rule says "four at most", but it names these four.

## 19. Line by line: today's screens against the new ones

You found three lost lines on a host's page. A first check found four more. So on 24 Dec I put today's app beside the prototype and went through the main screens line by line: a host's page, host Today (class, food, two pages, service, made at home), Mark attendance, Fees and Payments, Students, Message, My page, parent Home, My classes and the parent's class page. **278 lines were missing or changed on the ten screens.** I put them back, had the result checked a second time by fresh eyes, and they found 158 more points: lines still missing, and faults in what I had just put back. A third check found 73 more, mostly things that went wrong after a few taps (rows 28 to 36 in part 18 are the worst). All of these are corrected; I checked the last round myself, not with fresh eyes. My sentence "every feature has a row" was true for features and not for lines. That was not enough.

**The rule I used (Aditya, 24 Dec):** a fact, price, safety, privacy, consent or legal line goes back. Everything else is listed here as put back, or as cut and why. "Put back" means: it is in the prototype and in the build runs, in today's words. Where a word was already renamed in part 9 (batch, My classes, My page), the renamed word is used.

### 19a. A host's page, as neighbours see it (your four)
| Line | What was wrong | Now |
|---|---|---|
| Price | "₹1,800" stood without its unit | "per month", "per class", "one-time", or the pack ("500 g", "per blouse"), on every price. "Free" where it is free |
| Host states | Only on the two class pages | On every page type where today's app shows them: seven lines for class pages (event pages have the same seven in the app; I didn't draw an event page), four for food, service and made at home. Today's words |
| Food items | No word beside the green mark; "Contains: None of these" | "Veg" beside the mark on every item, and the clearer allergen line below |
| "You pay the host directly" | Missing on service, made-at-home and yoga pages | On every page that has a price. A class page with a free trial says "Free trial · no payment now" there instead, as today |

**Allergens, clearer words (Aditya said yes, 24 Dec 2026; the lawyer checks them before launch).** Today: "Allergens: Milk, Wheat (gluten)" and "No listed allergens". New: **"Host states: contains milk, wheat (gluten)"** and **"Host states: none of the 8 allergens listed below"**, with one line under the menu that names the eight (milk, egg, wheat (gluten), peanuts, nuts, soy, sesame, mustard). Hindi: "होस्ट के अनुसार: इसमें दूध, गेहूँ (ग्लूटेन) है" and "होस्ट के अनुसार: नीचे लिखी 8 चीज़ों में से कोई नहीं". It stays what the host stated. It never says "allergen-free" or "safe". The Food Seller Declaration, the host's tick list and today's messages are not changed. The words are built in R3a (`LAWYER-CHECKS.md`, row 78).

### 19b. Put back, screen by screen
| Screen | Lines that are back |
|---|---|
| **Host Today** | The page's name beside the date · A cancelled class stays in the list as "Cancelled", with "Put the class back on" · "Time changed today", "Extra class", "2nd class · Chosen students" · "3 of 12 marked", "No students today" · Time of a class after it is marked · Parent's note on a later class · Leave dates for the next 7 days · Accepted trials still to come, and "Class cancelled" on a trial whose class is off · After a trial: "Enrol {child}?", also when the class is full, and "Done. Their details are deleted." · A child outside the age group · Asking parent by first name, never the tower · "An adult, for themselves" · "You can go back up to 30 days" · With no class today: Extra class today, Mark another day · Page name under a class for a host with two pages · What an alert shows on a locked phone (under "From parents") · Extra class: "Only on that day", "Only their parents see this class", and which day would be a second class |
| **Orders** | Orders are deleted 180 days after pickup, download them any time · Tower of the person, and flat: only you see it · "No menu yet" and "no regular tiffin yet" when empty · Tiffin list: what a skip or pause is, who skips on which day, each month paid or not · Tiffin rows by month, paid by UPI, Cash or Other · The day an order is for · Items that are off, marked "Off" · "Paid" is your own record · Delete an order |
| **Food Today** | "Your food page isn't live yet" · Earlier unpaid orders and tiffin dues in the Payments number · One count per dish for the whole day · Tiffins to make, and how many are off · Send today's menu, also for a host with two pages · Class fees and food payments named apart |
| **Today of a host with a service, or things made at home** | Jobs or orders today and coming up, with dates · "3 not paid yet", an older one included · Your services or items with price and unit; for things made at home also how many days they take · Away until a date · "Your page isn't live yet" · Kept 180 days, download Excel · "Share my page: Copy or WhatsApp" as the third big action · Payments with the last 30 days, the ready message and "your own record". *In the prototype: Look → "Today and Payments of a host with…"* |
| **Mark attendance** | "Mark other 9 present" leaves out children whose parent said absent · Count of present, absent, not marked · Trial child by name · Age group (said once when it is the same for all) · The parent's reason (Sick, Travel) · A word for each state, not only a colour · "Time changed", "Extra class" · Class cancelled that day, and put it back on · 30 days back, class days marked · Make-up: who can be added, "the day is full, add anyway?", the "Make-up" mark, remove it · Second class: which one, chosen students, the way to the usual class · "Number ending 4298" for a child without a name, or no parent's name yet · Date and time after saving · Tell absent parents: nothing goes until you tap send, "Opened" beside those done, date and names in the message |
| **Fees and Payments** | "Check your UPI app or cash first" before confirming "says paid" · Money goes to you, Aangan never touches it · No fee this month, and its group with ₹0 · Mark as not paid · Paid another way · The lower fee and its reason · Classes × price for a per-class fee · Paused fee: on the row, in the reminder, and the pause screen with the new amount · A child who left and still owes · Parent's name before they join · Batch, parent and host in the reminder · Every paid child in the Paid list · Who gets a fee (not trials) · UPI ID: test with ₹1, copy, empty box, which page it belongs to · Excel has parents' numbers, keep it private · Payments: last 30 days, nothing unpaid, kitchen and date in the request, Copy, tiffin money of this month and the last |
| **Students** | A parent removed a child's details · Excel has parents' numbers · Neighbours see only seats, never names or numbers · Add another batch · Fee by days a week, per class, one-time, free · Different times on some days, and the next class date · Coming changes, with Remove · Seats and fees don't change when a class is cancelled · Parent's number and name · Trial, and "make Active" · Left, with date · "This isn't us" · Comes only on some days · Discounted fee and why · Make-ups this month · Joining date · Parent confirmed · What parents see before signing in, the state of the link, stop the link, copy the invite · "Remove from list" deletes the number · Add only parents who agreed · First name only · Batch full: the page will show Full · Phone contacts: what is used · Waitlist: name, date, and that offering a seat shows the number · An adult student without a "parent" · Search also finds a child who left |
| **Message** | The new-time message after a time change was blank · Same message to parents who aren't on Aangan · To some parents, or to one · Holiday: how many class days, which batch, extra classes removed too, seats and fees don't change · Cancelled, but the second class is still on · Someone has a trial in that class · 500 letters and how many are left · "Parents see it exactly like this" · No class yet: Add a class · Menu: portions left, "Order on WhatsApp", turn on an item first |
| **A host's page, more lines** | Fee per class, one-time or free on each batch · Full, and join the waitlist · Services and items with price and unit; days only for things made at home · The request typed out for WhatsApp: items, date, your flat, total, nothing is saved · Where, When, For whom · Away until a date · Follow, and that nobody sees who follows · Made fresh, or how long it keeps · Egg mark with the words "Contains egg" · Left today, sold out today · Special menu, until when, and which items belong to it · Only neighbours who sign in see the host's number · In the order: nothing is saved, tower and flat, total · Host Agreement link |
| **My page** | Paused, paused for a report, taken down, closed, or no page can be published: why, what to do, who to ask, when it is deleted · Draft: only you can see it, the checklist, the flat check, the FSSAI check · Photos being checked or not accepted · Host states and days for a food page · The FSSAI number itself · Openings by poster QR and by shared links · "Only you see these numbers" · The whole month in numbers, and last month's summary · Hide my page and Close this page, each with its question · Up to 3 pages, each with its own link · Page tower differs from the confirmed flat · UPI ID in full · The page's address in letters · Allergens, egg mark, how many left, on each menu line · Clubhouse as the place · Which number neighbours can WhatsApp · Food Seller Declaration, with its date · Child-safety stop, word for word, also on the host's other pages |
| **Set-up** | Veg or egg, and allergens, with the first food item · FSSAI number and the six ticks of the declaration · The Host Agreement in short above its tick · Photos and "about you" before sending; for food, services and made at home also when you work |
| **Sign-in** | Why we ask for the name, and who sees it · Complaints and contact · Alerts can be turned on or off anytime · For a host: why we ask for the mobile number |
| **Profile** | "Your account will be deleted on …", with "Keep my account" · Flat confirmed or not · Kitchens you follow, with Unfollow |
| **Alerts** | What an alert shows on a locked phone · The fee after the discount |
| **Parent Home** | Sign in for a visitor · Read in Hindi · Host's first name, next class day and time, seats left or none, children from your tower, Save, on each card · Pages from your own tower first · A saved page that takes no more students · Recent searches, and what neighbours ask for · No children's names or flats in an ask · Face ID or fingerprint, on Profile |
| **My classes** | "Is that you?" and "Please confirm what we keep about your child", word for word · Trial: which page and host, the address after yes, what to bring, WhatsApp, cancel, class cancelled · Place on a waitlist, and leaving it · Tiffin: plan, price, pauses · The next 7 days, day by day · Cancelled, extra, away, second class on a coming class · "… offered you a seat", reply on WhatsApp · Page, host, days and time on each card · "You left on …" · An empty page for a visitor, and for a host |
| **Parent's class page** | Usual days and times, business and host name · Coming changes · Today cancelled: no absent or late buttons · "Seen" · Each child has their own note and leave · Reason · Also on WhatsApp · Leave: any dates, how many classes, at most 60 days · Why the fee is different, earlier unpaid months, how it was paid, no fee this month, take back "I've paid", the UPI ID in letters, the wrong app opened, paid in cash, no UPI ID yet · 90 days by date, in words, with reason and who wrote it · Only your own child's days · What "Remove us from this class" does |

### 19c. Cut, and why
None of these is a price, a safety line or a legal line. Three are facts that moved ("Your classes", "Active", "Parent confirmed"); each row says where the fact is now. One is a privacy line that isn't true today ("Only you see the discount").
| Screen | Today's line | Why it goes |
|---|---|---|
| Host Today | "Your classes", every batch a second time | The Students tab holds the batches. The next class date moved there |
| Host Today | What a batch is; three big tiles without a batch | A new host sees one next step instead: "Add your first batch" |
| Host Today | Save an extra class without telling the parents | Saving and telling are one step, so nobody comes to a closed door. Saving sends the message in the app at once; after that you can copy it instead of opening WhatsApp |
| Mark attendance | Hint "tap again for present" | The line above the names says it |
| Mark attendance | WhatsApp button for a child whose parent wrote themselves | The parent already knows |
| Students | "Active" on every row | Everybody is active. Trial, left and "parent hasn't joined" are still shown |
| Students | "Parent confirmed" on every row | It is on the child's card. The row shows the exception: "parent hasn't joined" |
| Students | "Only you see the discount" | It isn't true today: the parent sees the lower fee and its reason. The real app should lose this line too (R2b) |
| Students | What a batch is, and how to add | The button says what comes next |
| Fees | Page name under the month | For a host with one page |
| Message (food) | "Share today's menu on your WhatsApp groups" | The button says it |
| My page | "Add your first batch, optional" | The first batch is asked in set-up |
| My page | "Want to start something new?" | Not on a live host's page. It is under More → Learn |
| My page | Poster always there for food, service and made at home | It is an extra tool. **For pages that have it today the tool starts On** |
| Parent Home | Trending this week | Hidden until there are 40 live pages |
| Parent Home | Welcome cards with "Free for everyone" | The listings explain the app better |

### 19d. Stays in the app, not drawn in the prototype
Nothing is lost here: the build keeps today's words and behaviour. I didn't draw them because they are small answers, limits or errors, or because they can't be seen today.
| Screen | Lines |
|---|---|
| A host's page | Paused, taken down, "menu coming soon", no photo yet, orders closed · Order or request from yesterday, once more ("Order again") · In a request: at her place or yours · A custom order (cakes, bulk) · Refusals (own page, already asked, no more today) |
| Orders | Ready · Share the prep list · Any other day · Edit an order |
| Tiffin list | Add a plan, add a subscriber (their flat: only you see it), the invite link (works once, 30 days), last tiffin date, cancel a notice |
| Jobs and items (service, made at home) | Filter by day · Ready, collected · Edit or remove an item · Limits |
| Host Today | "Add Thursday every week instead" · The question "Get a phone alert when a parent sends a note?" (in the queue, part 12), help for iPhone and for blocked alerts · Day limits and refusals for an extra class |
| Mark attendance | Pick a reason · Clear a mark (Undo is drawn) · "Not saved · Retry" on the name · Extra classes of the last days to mark · "Nobody comes on this day" · Change batch at the top; choose a batch when no class runs · Tell absent parents before all are marked |
| Students | Archive a batch · Change days, ages, seats, fee (the form as today) · "Not now" on the waitlist question · Change a child's days · Language of the invite · Edit names and age group · Parent's name box, age group, joined up to 60 days back · Check pasted numbers · A trial for an adult, or without a parent's name · Why a fee can't be paused (seven short reasons) · Limits and errors · Remove from the waitlist, and what comes after offering a seat |
| Fees and Payments | Use the same UPI ID as my other page · UPI ID checked, saved, removed · Months before the last one · "{child} is away 9 days. Pause the fee?" (the offer, part 12) · A row whose details were taken back · "Couldn't save, check your internet" |
| Message | All classes at once · A holiday of one day · Holiday limits (30 days long, 60 ahead) · Any other date up to 60 days ahead · Class is on after all · 20 messages a day · Couldn't send, couldn't copy, link no longer works |
| My page | Flat or FSSAI number not accepted, or expired, with the reason · Closed while paused, and "leaving" · Add your mobile number · Numbers hidden while they are samples · My page of a service or made-at-home host (its Today is drawn) · Milestones · Before closing: fees in Excel and a note to parents · What happened after open again, close or delete · Delete this draft · Ask for the clubhouse (own row on More) · The phone's own Share button · Write in the app, or email · Empty parts ("Not added", "Off") · Face ID offer (in the queue) · Tell followers, once a day |
| Parent Home | What the list is showing, with "Show everything" · Kinds of class under Learn & Play · The filters · Speak to search · Limit on asks per day · Invite someone who runs one · Install card (in the queue) · Email us |
| My classes, class page | Other answers to a trial · Two children on the same day · No child's name yet · Today's class is over · "Paused" on a class of a page that is paused · Older months open to dates · Notice not sent, tap to retry · WhatsApp blocked or over the limit |
| Profile | Alerts, Privacy & data and its downloads, as today |
| **Behind an admin switch that is Off today** | Child's progress with its consent · Rate this class, stars on a card · Events you're going to, Events, Ratings, Recommendations · Families card. They come back with their switch, word for word |

### 19e. For the build
Every run now starts with this list: before a screen is replaced, its rows in 19b and 19d are the check list, and the run's report names any line that is not there. 19a, the front door and parent lines: R3a and R3b. Host lines: R2a, R2b and R4a.
