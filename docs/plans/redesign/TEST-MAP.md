# What is tested, and what is not · R5a, 30 and 31 Dec 2026

One row for every feature in PLAN.md part 3, for every ★ idea that was built, and for every line in PLAN.md 19a, 19b and 19d.
Each test named here was opened and read: does it really prove the row, or does it only pass by? Tests are named "file › step".
**Nothing was taken over from the reports of the build runs.**

| | Rows | Proven | Partly | No test | Not built |
|---|---|---|---|---|---|
| Features (part 3) | 158 | **148** | 9 | 0 | 1 |
| ★ ideas that were built | 16 | **15** | 1 | 0 | 0 |

| Lines (19a, 19b, 19d) | There | Other words, same fact | Missing | Cut on purpose (19c) |
|---|---|---|---|---|
| 433 | **408** | 5 | 4 | 16 |

- **[S]** = sensitive: sign-in, consent, privacy, permissions, money, attendance. **Every [S] feature is proven**, but one: the card of last month, which shows on days 1 to 7 only.
- **!** = a line about facts, price, safety, privacy, consent or the law. **None of them is missing.** Two were on fewer screens than promised ("You pay the host directly" on sold-out and away pages); repaired in R5a.
- **PARTLY** = the test proves the rule, not the whole row. What is open stands in the last column.
- **In bold in the test column:** written or widened in R5a.
- **Seen on a screen** = while the whole suite ran on a phone (Pixel 5, English, 30 Dec), a recorder wrote down every sentence the screens showed, three times a second. *yes* (337): the words stood on the screen the plan names. *elsewhere* (24): on another screen of the app. *by its test* (29): the recorder missed it, the test in the last column reads it. *in the code* (10): the app has the words, but no test brings a screen into the state that shows them; I read them in the source only. *by eye* (13): a date, a name or a time, which no word search can find.
- 74 lines that are there have **no test of their own**; none of them is a "!" line. If one of them went missing, nobody would be told. They are the ones with "no test".

## Decisions for Aditya

None of these blocks a job, leaks data or gets money wrong. Nothing was changed.

1. **Today of a host with a class and a kitchen.** The plan mixes classes and orders by time; built is: classes first, orders under them. My advice: keep it, until a real host with both says otherwise.
2. **"To make" still counts an order after it is collected.** PLAN.md says both: 19 row 22 "counts what is still to cook", 19b "one count per dish for the whole day". Built is the second. My advice: keep it for the day; ask the first cook.
3. **Quiet hours** (no alerts at night). PLAN.md part 3d says KEEP, but they never existed; `SEGMENTS.md` lists them as out. My advice: take the row out of the plan; phones have their own.
4. **Four lines that 19d promises and the app never had:** ask again for yesterday's service request · edit an order · filter jobs by day · "Paused" on a class whose page is paused. They are new work: ★ R5a-a in PLAN.md.
5. **Three lines that 19c cuts are still there:** the WhatsApp button for a child whose parent wrote themselves (X5) · "Share today's menu on your WhatsApp groups" (X11) · "Add your first batch, optional" (X12). Harmless; they go with the next change to those screens.

## A. Features

### 3a · Classes, and things every host has

| Feature | As planned? | Test that proves it | Verdict | Still open |
|---|---|---|---|---|
| [S] Next class today | Yes | r2a-today › R2a-2, R2a-4; class-times › 3; attendance › 7; lib/host/queue.test.ts | PROVEN |  |
| [S] Mark attendance | Yes | r5-gaps › R5-5; r5-hard › R5-20 to R5-32, R5-46 · r2a-today › R2a-2, 3, 4; attendance › 3, 4, 14; s10d-host-home › S10d-6 | PROVEN |  |
| [S] "Mark other 11 present" | Yes | s10d-host-home › S10d-6; r2a-today › R2a-2, R2a-3 | PROVEN |  |
| [S] Undo a mark, clear a mark | Yes | attendance › 5, 6; s10c-fixes › S10c-5; s10c_clear_mark.test.sql | PROVEN |  |
| [S] Attendance for another day or batch | NOT AS PLANNED in part. Line on Today: yes. "Not marked" on the batch: no; both screens show name and time only, "Not marked" is only on Today  | r5-gaps › R5-2 · attendance › 8; pages › 3 | PROVEN |  |
| [S] Tell absent parents | Yes | r5-gaps › R5-10 · attendance › 12, 13; r2b-card › R2b-26; s13c-scheduling › S13c-4 | PROVEN |  |
| [S] Make-up: a child who comes on other days | Yes | parent-attendance › 10, 10b; s9c-host › S9c-7, S9c-15; s6b_parent_attendance.test.sql | PROVEN |  |
| [S] Parent notes (late, absent, leave) | Yes | parent-attendance › 3, 4, 5; r2a-today › R2a-2, R2a-11; r3b-day › R3b-1; queue.test.ts | PROVEN |  |
| [S] Fees, who has paid | Yes | r5-gaps › R5-4 · r2b-fees › R2b-7; r2a-today › R2a-6 (R2a-5 is a cook) | PROVEN |  |
| [S] Mark paid (UPI, Cash, Other) | Yes | r2b-fees › R2b-1, 3, 4, 5, 9; fees › 4, 5; phone-fees › F7, F9; r2b-card › R2b-21 (Other); r2b_fees.test.sql | PROVEN |  |
| [S] "I've paid" from a parent | Yes | r2b-fees › R2b-2; fees › 3, 4; phone-fees › F7 | PROVEN |  |
| [S] Fee reminder | Yes | r5-gaps › R5-4 · r2b-fees › R2b-8, R2b2-11; fees › 5; phone-fees › F9; r2b-card › R2b-21 | PROVEN |  |
| [S] No fee this month, paid another way, mark as not paid | Yes | r2b-card › R2b-21; fees › 8, 9; phone-fees › F11; r2b_fees.test.sql | PROVEN |  |
| [S] UPI ID and the ₹1 test | NOT AS PLANNED in part. Small line at the end, full ID on My page: yes. "Stays big while untested": no such state, the card is big only while the ID is empty (fees/FeesBoard.tsx, footer) | r5-gaps › R5-4 · fees › 2, 10; phone-fees › F4 / R5; r2b-fees › R2b-6; s13a-helpers › same UPI ID; s12c-csp (test link) | PROVEN |  |
| [S] Fee discounts | Yes | r2b-card › R2b-25; roster › 6; s-ia-more › 2; s10d-host-home › S10d-8; r4b-tools › R4b-4 | PROVEN |  |
| [S] Per-class and one-time fees | Yes | r5-gaps › R5-10 · r4b-tools › R4b-4; s10d-host-home › S10d-8; s10b-extra-class › S10b-4; s13c-scheduling › S13c-5; s7_fees, r2b_fees, s10b_extra_class sql | PROVEN |  |
| [S] Pause a fee | Yes | s13c-waitlist-pause › S13c-15, 16; s13c_waitlist_pause.test.sql | PROVEN |  |
| Message parents | Yes | host/message/load.test.ts (unit) · r2b-message › R2b2-1, R2b2-4b; s8-message › 1 | PROVEN |  |
| Ready messages (cancelled, time, extra, holiday, own words) | Yes | host/message/load.test.ts (unit) · s8-message › 4, 6, 7, 8; phone-class-times › T4; r2b-message › R2b2-5, 6; lib/message/ready.test.ts, compose.test.ts | PROVEN |  |
| [S] Send as alert and open WhatsApp | NOT AS PLANNED in part. One button and who gets what: yes (message/TellForm). The button says "Send to {n} parents", WhatsApp opens from its own button after it (decided, PLAN.md R2b part 2). | s8-message › 1, 2, 3; r2b-message › R2b2-1, 2, 5 | PROVEN |  |
| Last messages | Yes | r2b-message › R2b2-9; r2b2_messages_times.test.sql | PROVEN |  |
| Cancel a class | Yes | s8-message › 4, 5, 6; r2b-message › R2b2-4; s10b-extra-class › S10b-5; s8b_messages_cancel.test.sql | PROVEN |  |
| Change time for one day | Yes | r2b-message › R2b2-5; class-times › 2-5; phone-class-times › T4-T6, T9, T10 | PROVEN |  |
| Change the weekly time | Yes | r2b-message › R2b2-6; r3a-true-times; r2b2_messages_times, r3a_true_times sql | PROVEN |  |
| Extra class | Yes | s10b-extra-class › S10b-1, 2, 3, 5, 6; s10d-host-home › S10d-2, 3 | PROVEN |  |
| Second class the same day, chosen students | Yes | s13c-scheduling › S13c-1 to 10; r4b-tools › R4b-4; s13c_scheduling.test.sql | PROVEN |  |
| Holiday | NOT AS PLANNED in part. In Message: yes. "My page → Class times": no such door; the app, students/BatchCard.tsx:60-66 and the batch screens have none, and no decision found | s8-message › 8; r2b-message › R2b2-8; s13c-scheduling › S13c-10; r1-clothes › R1-4 (dates in letters, same field on another screen) | PROVEN |  |
| Batches (create, edit, end) | Yes | roster › 1, 11; s9c-host › S9c-8, S9c-14; s10d-host-home › S10d-9; r2a-today › R2a-10; class-times › 1 | PROVEN |  |
| [S] Students list | Yes | r2a-today › R2a-7, R2a-8; s10d-host-home › S10d-1; desktop › D-1; find.test.ts | PROVEN |  |
| [S] One student (attendance, fee, parent, note) | Yes | r5-gaps › R5-5 · r2b-card › R2b-20 to 25; desktop › D-3, D-5 | PROVEN |  |
| [S] "Active" and "Waiting for parent" chips | NOT AS PLANNED in part. "Active" is gone; students/StudentFacts.tsx:33 says "parent hasn't joined / माता-पिता नहीं जुड़े". "Send link" is not on the row, it is on the card (StudentCard.tsx:283) | r5-gaps › R5-5 · none | PROVEN |  |
| Add students (one by one, paste numbers) | Yes | roster › 2, 4, 5; r2b-card › R2b-26; r2a-today › R2a-10, R2a-13 | PROVEN |  |
| [S] Invite link for parents | Yes | roster › 7; lib/roster/invite.test.ts | PROVEN |  |
| [S] Move to another batch | Yes | r2b-card › R2b-23, R2b-24; r3a-true-times › R3a-22; r2b_fees.test.sql | PROVEN |  |
| [S] Student left | Yes | r2b-card › R2b-22 | PROVEN |  |
| [S] Export students (Excel) | Yes | r5-gaps › R5-5; journey-class-host › J1 · roster › 10; s5_roster.test.sql lines 125, 222, 224 | PROVEN |  |
| Free first class (on/off, what to bring) | Yes | s10-trials › S10-3 · 1 | PROVEN |  |
| [S] Trial requests (accept, other day, no) | NOT AS PLANNED in part. "Waiting for you" on Today: yes (today/Waiting.tsx). "Other day": the host has only Accept and Decline (trials/TrialRequests.tsx, PRODUCT.md:160); | s10-trials › S10-3 · 2, 3, S10-4, S10-5; r2a-today › R2a-11, R2a-13; s13g1-cancelled-trials | PROVEN |  |
| [S] Enrol after the trial | Yes | s10-trials › S10-6; s13c-waitlist-pause › S13c-17 | PROVEN |  |
| [S] Waitlist | Yes | s13c-waitlist-pause › S13c-11 to 14, 17; r4b-tools › R4b-2, R4b-4; s13c_waitlist_pause.test.sql | PROVEN |  |
| [S] Levels and badges | NOT AS PLANNED in part. Not named while admin Off: yes. Place: on the batch (students/BatchCard.tsx:69 → batches/[id]/levels, PRODUCT.md:162), nothing on StudentCard.tsx | s13b-levels › S13b-1 to 10; s13b_levels.test.sql | PROVEN |  |
| [S] Families list with tags | NOT AS PLANNED. A row on More, no Families chip on Students; still "Families list / परिवारों की लिस्ट" (plan "Families / परिवार"); builders' lists say "Same" (R2a-rows.md:79, R4b-rows.md:13), no decision by Aditya found | s13b-families › S13b-F1 to F5, F7; s13b_families.test.sql | PROVEN |  |
| [S] Offer message to past families | NOT AS PLANNED. A row on More (more/page.tsx:78); Message only has the card that offers the tool (message/page.tsx:116); "Offer text / ऑफ़र का मैसेज" (plan "Offer / ऑफ़र"); no decision by Aditya found | s13b-families › S13b-F6, F3 | PROVEN |  |

### 3b · Food

| Feature | As planned? | Test that proves it | Verdict | Still open |
|---|---|---|---|---|
| Orders for today, by time | the app (FoodList): always on Today, whichever page is chosen. NOT AS PLANNED: a class to mark is always the first card and food its own section below, also when a pick-up is earlier (today/page.tsx:182). | lib/food/pickup.test.ts (unit) · r2a-today › R2a-5, R2a-6 · s11a-food › a class page beside the kitchen | PARTLY | The sort is proven, the order on the screen not. Food stands under the classes, not mixed in by time (decision 1 below) |
| Prep list → To make / क्या बनाना है | Making.tsx (FoodLead, today-prep) and food/orders/page.tsx (prep-list); names right in EN and HI. NOT AS PLANNED against PLAN.md:1193 ("counts what is still to cook"): only the first card does. | s11a-food › host: Food Today tiles · r2a-today › R2a-5 · pgTAP s11a_food:173 | PARTLY | The lists still count collected orders; the plan says both (decision 2 below) |
| Add an order → Add order / ऑर्डर लिखें | Yes | r2a-today › R2a-13 · r2b-fees › R2b-10 (@critical) · pickup.test.ts (regulars) · pgTAP s11a_food:165-172 | PROVEN |  |
| Collected, cancelled | food/OrderRow.tsx: Collected is one tap on Today and Orders. NOT AS PLANNED (PLAN.md:349 "with Undo"): no Undo line; the button is a toggle, and a second tap stores "ready", not the "open" it was (OrderRow.tsx:16). | journey-kitchen › J4 (Delete now asks first) · r2a-today › R2a-5 · s11a-food › host: Food Today tiles · pgTAP s11a_food:179 | PARTLY | A second tap on Collected gives "ready", also when it was "open"; "cancelled" does not exist, only Delete |
| [S] Payments (UPI, Cash on the row) | Yes | r2a-today › R2a-5, R2a-6 · r2b-fees › R2b-6, R2b-7, R2b-11 (@critical) · s13a-helpers › V2b (@critical) · pgTAP r2b_fees:99-113, 192 | PROVEN |  |
| [S] Payment request on WhatsApp | Yes | r2b-fees › R2b-6 (@critical) · s11a-food › host: Food Today tiles | PROVEN |  |
| Today's menu message | Yes | r5-gaps › R5-8 · none for the message. Only: tile visible (s11a-food:235), screen opens (r2a-today:237), fits 320 px (s11a-food:321) | PROVEN |  |
| Menu items, price, veg and allergens | food/menu/page.tsx, on/off in the list. NOT AS PLANNED (name): host strings are still "Your menu / आपका मेन्यू" (messages/en.json and hi.json:2484, 2487); plan: Menu / मेन्यू. Only the public heading is (2632) | s11a-food › menu: allergens required; after the check (switch in the list); resident tests · pgTAP s11a_food | PROVEN |  |
| Max a day | Yes | s11a-food › host: Food Today tiles · pgTAP s11a_food:175 | PROVEN |  |
| Special menu / ख़ास मेन्यू (extra tool) | Yes | s11a-f-extras › festive menu, second trigger, after "order by" (@critical) · r4b-tools › R4b-3, R4b-5 · pgTAP s11a_f:119-170 | PROVEN |  |
| [S] Tiffin list / टिफ़िन लिस्ट (extra tool) | Yes | s11a-f-extras › plan, invite, pause, dues (@critical) · r2b-fees › R2b-6 · r4b-tools › R4b-3 · pgTAP s11a_f:172-231 | PROVEN |  |
| [S] Excel of orders | Yes | r2b-fees › R2b-6 (@critical, opens the file) · pgTAP s11a_food:181, r2b_fees:109 | PROVEN |  |
| [S] FSSAI number | Yes | journey-kitchen › J4 · s11a-food › FSSAI, after the check (@critical) · r4a-setup › R4a-8 · r4a-live › R4a-22 (@critical) · pgTAP s11a_food:112-131, 150 | PROVEN |  |
| [S] Food Seller Declaration | Yes | r5-gaps › R5-8; lib/food/declaration.test.ts (every word, both languages) · s11a-food › declaration (@critical) · r4a-setup › R4a-8 (@critical) · r4a-live › R4a-26 · lib/legal/legal.test.ts:196 · pgTAP s11a_food:136-153 | PROVEN |  |
| [S] Followers of a kitchen, "new menu" alert | public page and food/drop/TellFollowers.tsx. NOT AS PLANNED: the count is not on My page (host/page.tsx never loads it) but on Menu and Special menu (food/menu/page.tsx:78, food/drop/page.tsx:141) | s11a-f-extras › follow, number only, festive menu, second trigger, unfollow, logged out (@critical) · pgTAP s11a_f:90-158 | PROVEN |  |
| Services or items (name, price, stock, days) | Yes | s11b-services › gate, no-go words, made: 3 in stock (@critical describe) · pgTAP s11b:65-157 | PROVEN |  |
| [S] Jobs → Add job / काम लिखें | Yes | r2a-today › R2a-1 · s11b-services › service Today, made: 3 in stock · r2b-fees › R2b-11 (@critical) · pgTAP s11b:159-204 | PROVEN |  |
| Away until a date | NOT AS PLANNED: a row (host/page.tsx:197-201) that opens its own form screen catalog/away/page.tsx, not "one switch with a date" on the status card (the card only shows the date, page.tsx:293). Hindi is "बाहर हूँ" (hi.json:2848); | s11b-services › Away until tomorrow · catalog/rules.test.ts · pgTAP s11b:206-218 | PROVEN |  |
| Help me set a price | price sheet, opens on tap only. NOT AS PLANNED (Hindi): "दाम तय करने में मदद" (hi.json:2973); plan: क़ीमत सोचने में मदद | s13a-helpers › price helper · lib/price/sum.test.ts | PROVEN |  |

### 3c · Services, made at home, and a host's page

| Feature | As planned? | Test that proves it | Verdict | Still open |
|---|---|---|---|---|
| Page status (live, paused, waiting, draft) | Yes | host-page › what's left, one yes from the admin, admin pauses · r4a-live › R4a-20, 21, 22, 29 (@critical) · phone-pages › C9 | PROVEN |  |
| Share on WhatsApp, Copy link | Yes | r5-gaps › R5-10 · host-page › one yes from the admin · r2a-today › R2a-9 · pages › 1 · phone-pages › C9 | PROVEN |  |
| QR code | Yes | poster › not live yet, live → QR holds exactly | PROVEN |  |
| Poster to print (extra tool) | Yes | poster › poster: no phone, no flat · s10d-host-home › S10d-8 · s-ia-more › 3 · r4b-tools › R4b-3 | PROVEN |  |
| "Create with AI" text to copy | Yes | s13a-helpers › poster prompts (@critical) · lib/host/prompts.test.ts | PARTLY | The tap on Copy: only its words are read |
| Photos of the space | Yes | host-page › what's left, approves both, post mode · r4a-live › R4a-23 · r4a-setup › R4a-7 | PROVEN |  |
| About you, class times, price | NOT AS PLANNED: rows on My page that open their own screens (host/page.tsx:205-212) and a closed "How your card looks" (340, 348); plan (PLAN.md:375, 611): tap the words on a small copy of the page. | host-page › what's left, one yes from the admin, logged-out phone · parent-attendance › class times live on the batch | PROVEN |  |
| [S] Host states (safety facts) | Yes | r4a-setup › R4a-6 (@critical) · host-page › what's left, logged-out phone · r4a-live › R4a-20 | PROVEN |  |
| [S] Tower and flat | Yes | s10c-fixes › S10c-2, S10c-1 · admin › sets up the authenticator, reject (@critical) · r4a-live › R4a-20 · pgTAP s10c_tower_lock | PROVEN |  |
| Ask for the clubhouse as the place | Yes | s13d2-competitions › S13d2-1 (@critical), S13d2-2 | PROVEN |  |
| [S] How it's going → This month / इस महीने | Yes | s13a-helpers › insights, V2b (@critical) · r2a-today › R2a-9 · s-ia-more › 1, 3 · r2b-fees › R2b-7 (@critical) · pgTAP s13a:106-171 | PROVEN |  |
| [S] Summary of last month (1st to 7th) | Yes | lib/insights/cards.test.ts:76-120 · pgTAP s13a (numbers of last month) | PARTLY | The card shows on days 1 to 7 only. The function and its words are proven, the card on a screen not |
| Milestones | host/ratings, a screen of its own opened from This month (plan: inside it). NOT AS PLANNED (Hindi): "माइलस्टोन" (hi.json:3506, 3522); plan: अब तक | s13e-trust › S13e-4, S13e-8, S13e-11 · lib/trust/rules.test.ts | PROVEN |  |
| [S] Openings of the page in 7 days | Yes | poster › poster scan, the host's own scan · pgTAP s4b_page_opens | PROVEN |  |
| Tips / सुझाव | Yes | s13a-helpers › tips · calm-tip › T-1, T-2, T-3 · s-ia-more › 1 · pgTAP s13a:173-199 | PROVEN |  |
| Ideas to start something new | Yes | onboarding › "Run something from home?" on Home · r5b-home › R5b-1 (its place, below the last listing) · s9c-profile (128-131) · s9-ideas › S9-15, S9-16, S9-17 | PARTLY | The card on "Learn for hosts" is opened by no test |
| Second and third page, switching | Yes | pages › 1, 2, 4, 5, 7 · phone-pages › C9, U2, X2 to X5 · r2a-today › R2a-6 | PROVEN |  |
| [S] Ratings from parents (admin Off) | Yes | s13e-trust › S13e-1 to 6, 9, 11 (@critical but 9) · pgTAP s13e_trust | PROVEN |  |
| [S] Recommendations (admin Off) | Yes | s13e-trust › S13e-1, 2, 7 (@critical) | PROVEN |  |
| Events, going, take part, results, certificate (admin Off) | NOT AS PLANNED (name): still "Your events / आपके इवेंट" (en.json and hi.json:3329, 3798); plan: Events / इवेंट. Place: a class host's row is on More (more/page.tsx:80), only an event page has it on My page (host/page.tsx:178); | s13d1-events › S13d1-1 to 6, 8, R3b-11, 9, 10 · s13d2-competitions › S13d2-3 to 13 (mostly @critical) | PROVEN |  |
| [S] Extra tools / एक्स्ट्रा टूल | Yes | r4b-tools › R4b-1 (@critical), R4b-2, R4b-3, R4b-9 · s-ia-more › 2, 5 (@critical) · s10d-host-home › S10d-8 · ToolsList.test.tsx · pgTAP r4b_host_extra | PROVEN |  |
| Offers at the right moment | Yes | r4b-tools › R4b-4, R4b-5 · reminder.test.ts, festivals.test.ts | PROVEN |  |
| "Want more tools?" one-time card → the reminder | Yes | r4b-tools › R4b-6, 7, 8, 11, 12 | PROVEN |  |

### 3d · Residents, parents, sign-in, setting up

| Feature | As planned? | Test that proves it | Verdict | Still open |
|---|---|---|---|---|
| My child's day [S] | Yes | r3b-day › R3b-1, R3b-8, R3b-9 · r3b-screens › R3b-10 · r3b-private › R3b-P1, R3b-P2 | PROVEN |  |
| Absent today, running late, on leave [S] | Yes | r5-gaps › R5-6 · r3b-day › R3b-1, R3b-2, R3b-3 · parent-attendance › 2 to 7 · r2a-today › line 131 · s10e-resident › S10e-1 | PROVEN |  |
| "Present" alert [S] | Yes | s8-alerts › 3, S8-9 (not critical) | PROVEN |  |
| Class page (fees, attendance, notes) [S] | Yes | r3b-day › R3b-6, R3b-7 · parent-attendance › 1, 8, 9, 13 · s10d-host-home › S10d-7 | PROVEN |  |
| Pay by UPI, copy UPI ID, "I've paid" [S] | Yes | r3b-day › R3b-4, R3b-5, R3b-6 · fees › 3, 4, 6, 9 | PROVEN |  |
| WhatsApp the host [S] | Yes | r5-gaps › R5-10 · s10e-resident › S10e-2; the same button on the public page: host-page › "signed-in neighbour: WhatsApp Priya" · s9-discovery › S9-10 | PROVEN |  |
| Child's progress, certificates (admin Off) [S] | Yes | s13b-levels › S13b-1, 4, 5, 6, 8, 9 · s13d2-competitions › S13d2-10, 11, 12 | PROVEN |  |
| Rate the class (admin Off) [S] | Yes | s13e-trust › S13e-1, 3, 4, 5, 11 | PROVEN |  |
| Remove us from this class [S] | Yes | roster › 8 · s9c-host › S9c-9 · s5_roster.test.sql | PROVEN |  |
| Join a class by link [S] | Yes | roster › 7 · s10b-extra-class › S10b-7 · saudit2a_class_consent.test.sql | PROVEN |  |
| Child's name and age group: confirm card [S] | Yes | r5-gaps › R5-7 · r3b-screens › R3b-13 · r3b-private › R3b-P2 · s10-trials › S10-9 · s-audit-2a › consent sentence · s10_trials and saudit2a_class_consent .test.sql | PROVEN |  |
| Browse by type | Yes | r5-hard › R5-28 · s9-discovery › S9-1, S9-5, S9-13 · s9c-home › S9c-2 | PROVEN |  |
| Search, voice | Yes | s9-discovery › S9-2, S9-12, S9-14 · s9c-home › S9c-1 · s10c-fixes › S10c-7 | PROVEN |  |
| "What parents are asking for" [S] | Yes | s9-discovery › S9-3, S9-4 · s13f-week › S13f-4 | PROVEN |  |
| Filters | NOT AS PLANNED: the button still says "More filters / और फ़िल्टर" (FeedControls.tsx:128), not "Filter / फ़िल्टर", and quick filter chips stand beside it, so not behind one chip. R3a-rows.md:34 writes "Same"; | s9-discovery › S9-7 · r3a-true-times › R3a-21 · r1-clothes › R1-8 · r4a-live › R4a-25 · lib/discovery/discovery.test.ts | PROVEN |  |
| Compact listing card | Yes | s9c-home › S9c-3, S9c-10 · s10-trials › S10-11 · s9-discovery › S9-2 | PROVEN |  |
| Trending, Featured | Yes | s9-ideas › S9-18 | PROVEN |  |
| Demand box [S] | Yes | s9-discovery › S9-3, S9-4, S9-9b · s9c-home › S9c-1 | PROVEN |  |
| Saved | Yes | r3b-screens › R3b-10 · s9-discovery › S9-1, S9-9 · r3a-signup › R3a-1 | PROVEN |  |
| Listing page [S] | Yes | r3a-trial › R3a2-15, R3a2-17 · host-page › logged-out test · phone-resident › U10, R9 · r4a-live › R4a-25 | PROVEN |  |
| "On Aangan since … · … classes held" | Yes | s13e-trust › S13e-8 · r3a-trial › R3a2-15 | PROVEN |  |
| Free trial [S] | Yes | s10-trials › S10-1 to 12 · r3a-trial › R3a2-1 to 18 | PROVEN |  |
| Ask for a seat, batch-mates [S] | Yes | s9-discovery › S9-8 · s10-trials › S10-8 · s13c-waitlist-pause › S13c-11 to 14 | PROVEN |  |
| Order on WhatsApp, custom order [S] | NOT AS PLANNED: the button before sign-in does not say why it asks. It reads "Sign in to order", the line under it is about paying (:501), and the sign-in screen says nothing for a page address. | r5-gaps › R5-8 · s11a-food › "resident: Order on WhatsApp opens WhatsApp…", "Order again … custom order" | PROVEN |  |
| Follow a kitchen [S] | Yes | s11a-f-extras › follow, unfollow, logged out | PROVEN |  |
| Request a service or a thing | Yes | s11b-services › "Request on WhatsApp…", Away, sold out | PROVEN |  |
| My tiffin [S] | Yes | r3b-screens › R3b-16 · s11a-f-extras › invite, skip, pause | PROVEN |  |
| Event page, Going, Interested (admin Off) [S] | Yes | s13d1-events › S13d1-8, extended · s13d1-events › S13d1-3, 4, 5, 6, 8, R3b-11 · s9-discovery › S9-10 | PROVEN |  |
| Report this page [S] | Yes | s12a-privacy › 4 · s12c-reports › 1 to 4 · s-audit-2a › neutral admin alert | PROVEN |  |
| Share a page | Yes | phone-resident › line 147 (colour only); on the host's side: host-page › line 264, r4a-live › line 242, poster › line 253, r2a-today › line 300 | PARTLY | The neighbour's own Copy and share. The same buttons are proven on My page |

### 3e · Everyone: language, alerts, privacy, help

| Feature | As planned? | Test that proves it | Verdict | Still open |
|---|---|---|---|---|
| Welcome cards (3) | Yes | onboarding › 1, "old first-open addresses open Home" (not critical) | PROVEN |  |
| "What brings you here?" | Yes | onboarding › 1 | PROVEN |  |
| Language | Yes | r1-clothes › R1-1 · foundation › "EN/हिं switches…", "never flicks back" · onboarding | PROVEN |  |
| Bigger text | Yes | r1-clothes › R1-1 · signin › 7 | PROVEN |  |
| Interests question | Yes | r3a-signup › R3a-1 · onboarding › "answers from the old questions stay on the phone" | PROVEN |  |
| Children's ages question [S] | Yes | the same two | PROVEN |  |
| Tower [S] | Yes | r3a-signup › R3a-7 · s9c-profile › S9c-5 | PROVEN |  |
| Sign in: mobile, email, Google [S] | Yes | r3a-signup › R3a-1, R3a-8 · r3a-trial › R3a2-1 · signin.spec · onboarding | PROVEN |  |
| Face ID or fingerprint [S] | Small difference, NOT AS PLANNED: no own row under More → You; it is a part of Alerts (the app; the app). Queue: yes (prompts/PromptSpot.tsx) | passkeys.spec (7 tests) · s9c-profile › S9c-12 · lib/prompts/queue.test.ts | PROVEN |  |
| Two consent ticks and alerts choice [S] | Yes | r3a-signup › R3a-2 to R3a-6 · signin › 4 · legal › "consent screen links…" | PROVEN |  |
| "We've updated our terms" [S] | Yes | legal › S12b tests | PROVEN |  |
| Name, edit name [S] | Yes | r3a-signup › R3a-6 · s-audit-2a › name test · profile-name.spec | PROVEN |  |
| Install on the home screen | Yes | r1-clothes › R1-3 (lines 137, 165) · lib/prompts/queue.test.ts | PROVEN |  |
| Phone alerts, test alert [S] | Yes | s8-alerts › S8-2 · s10e-resident › S10e-5 · s10c-fixes › S10c-6 · push-fix › PF-1 · r3a-trial › R3a2-14 · s9c-profile › S9c-5 · s-audit-2a | PROVEN |  |
| Updates list | Yes | r3b-screens › R3b-12 · s8-alerts › S8-5 | PROVEN |  |
| Quiet hours | NOT AS PLANNED: they don't exist and never did. PLAN.md:445 says KEEP; docs/SEGMENTS.md:200 lists them as out, docs/STATE.md:995 says "no quiet hours" | none | NOT BUILT | They were never built (SEGMENTS.md lists them as out). The plan's row says KEEP: decision 3 below |
| Download my data [S] | Yes | r4a_become_host.test.sql:254-271 · r4a-live › R4a-26 · s12a-privacy › 2 · s-ia-more › 5 · s13g2-admin › 145 | PROVEN |  |
| What you agreed to [S] | Yes | s12a-privacy › 3 · s-audit-2a · s13b-levels › S13b-9 | PROVEN |  |
| Delete my account [S] | Yes | s12a-privacy › 1, 5 · saudit2a_account_delete.test.sql | PROVEN |  |
| Terms, Privacy, Complaints, Host Agreement [S] | Yes | legal › "public page footer", S12b "open logged out" · r3a-trial › R3a2-15 | PROVEN |  |
| Need help?, complaints | NOT AS PLANNED: opens a sheet (WhatsApp, email), and the message is "Hi Aditya, I need help with:" without the name of the screen. Only the error screen names the screen | s9c-home › S9c-11 · onboarding › 1 · signin › 3 · s9c-profile · legal · concierge › "Raise a complaint" · s13g2-admin › 145 · ErrorScreen.test.tsx, lib/screen-name.test.ts | PARTLY | The error screen with "I'm stuck" in a real browser; its words are proven by a unit test |
| See the welcome screens again | Yes | s9c-profile › S9c-5 | PROVEN |  |
| Switch between host and resident | Yes | r1-clothes › R1-2 · s10d-host-home › S10d-5 · s9b-mode › S9b-1 to 4 | PROVEN |  |
| Sign out [S] | Yes | s8-alerts › 8 · r3b-private › R3b-P4, R3b-P5 · signin › 7 · r3a-signup › R3a-7 | PROVEN |  |
| Offline screen, install icon, share picture | Yes | foundation › "installable: manifest + icons", "no network → friendly offline page" · hindi.spec · host-page › lines 344-348 · s13d2-competitions › S13d2-13 · lib/host/share-facts.test.ts | PARTLY | Nobody looks at the drawn share picture; the offline page runs on Android only |
| Concierge set-up and claim link [S] | Yes | r5-gaps › R5-11 · concierge › draft and claim link, "host: claim link signed out…", "other number…" (none critical) · s3b_concierge.test.sql:176-178 | PROVEN |  |

### 3f · Admin

| Feature | As planned? | Test that proves it | Verdict | Still open |
|---|---|---|---|---|
| Drafts [S] | Yes | concierge › "create a draft by hand", import (not critical) | PROVEN |  |
| Pages [S] | Yes | r4a-live › R4a-21 · host-page › "one yes from the admin", "admin pauses with a reason" · phone-admin › U12 · s4_host_page.test.sql:196-218 | PROVEN |  |
| Flats [S] | Yes | admin › approve, reject with note, 30-day expiry · open-file.test.ts | PROVEN |  |
| Photos [S] | Yes | host-page › "admin approves both photos", "post mode…" | PROVEN |  |
| FSSAI [S] | Yes | journey-kitchen › J4 · s11a_food.test.sql:123-131 · s-audit-2a › line 326 (layout only) · r4a-live › R4a-22 and s11a-food (both write the decision straight into the database) | PROVEN |  |
| Hosts [S] | Yes | s13g1-cancelled-trials › 137 | PROVEN |  |
| Requests [S] | Yes | concierge › "other number…", "Ask Aangan for help" · s3b_concierge.test.sql | PROVEN |  |
| Demand [S] | Yes | s10c-fixes › S10c-10 · s9-discovery › S9-3 · s13g2-admin › 144 | PROVEN |  |
| Reports [S] | Yes | s12a-privacy › 4 · s12c-reports › 4 | PROVEN |  |
| Grievances [S] | Yes | concierge › complaint · phone-admin › U12 · s13g2-admin › 145 · GrievanceActions.test.tsx | PROVEN |  |
| Ideas and kits [S] | Yes | s9-ideas › S9-15, 16, 17 · s13g2-admin › 144, "New idea with the category Other" · s9_ideas.test.sql | PROVEN |  |
| Tips [S] | Yes | s13a-helpers › "tips: drafts hidden … publishes" · s13a_host_helpers.test.sql | PROVEN |  |
| Guide [S] | Yes | s13g2-admin › 146 | PROVEN |  |
| RWA page [S] | Yes | s13g2-rwa › 147 (three tests) · RwaSheet.test.tsx | PROVEN |  |
| Import [S] | Yes | concierge › import | PROVEN |  |
| Audit log [S] | Yes | admin › "audit log: entries…" · concierge › "audit log has every step" · s3a_admin.test.sql:65-67 | PROVEN |  |
| Six switches [S] | Yes | s13e-trust › S13e-2, S13e-11 · s13b-levels › S13b-2, S13b-9 · s13b-families › S13b-F2 · s13d1-events › S13d1-2 · s13d2-competitions › S13d2-4 | PROVEN |  |

## B. ★ ideas that were built

| Feature | As planned? | Test that proves it | Verdict | Still open |
|---|---|---|---|---|
| **1** Today is for you, not for one page (yes 24 Dec) | Yes | r2a-today:204 › R2a-6 classes and a kitchen; pages:115 › 3 Today and Mark attendance cover both class pages | PROVEN |  |
| **2** One card per student, from any name (yes 24 Dec) | Yes | r2b-card:78 › R2b-20 one card, the same from Students, the batch, Fees and Today | PROVEN |  |
| **3** Names in two columns up to 12 names (yes 24 Dec) | Yes | r5-gaps › R5-5 · r2a-today:144 › R2a-3 two absent: 4 taps, nothing to scroll for | PROVEN |  |
| **4** One after another (yes 24 Dec) | Yes | r2b-fees:335 › R2b-8 Remind all | PROVEN |  |
| **5** Send for checking, and it goes live by itself (yes 24 Dec; the second half waits for the lawyer) | Yes | r4a-live:73, 170, 262, 475 › R4a-20, 21, 22, 29 | PROVEN |  |
| **6** Neighbours see the listings first (yes 24 Dec) | Yes | onboarding:13 › 1 a brand-new phone opens Home at once, 0 taps | PROVEN |  |
| **7** "Can't come?", one button, three answers (yes 24 Dec) | Yes | r3b-day:52 › R3b-1 | PROVEN |  |
| **8** Last time (yes 24 Dec) | Yes | r2b-message:363 › R2b2-9; r2b2_messages_times.test.sql:46-99 | PROVEN |  |
| **9** Regular customers as names (yes 24 Dec) | Yes | r2a-today:399 › R2a-13; pickup.test.ts › regular customers | PROVEN |  |
| **10** Your child, on your host Today (yes 24 Dec) | Yes | r5-gaps › R5-9; journey-two-hats › J3 · none: the testid is in no committed test | PROVEN |  |
| **R1-a** No price talk on a finished event (yes 25 Dec) | Yes | s13d1-events:383 › R3b-11 | PROVEN |  |
| **R1-b** Sheets that open faster (yes 25 Dec) | Yes | s9d-diet:234 › S9d-4 | PARTLY | The speed of every sheet; the ones on daily screens are measured |
| **R2b-a** Remind all goes on after the phone closed the app (yes 25 Dec) | Yes | r2b-message:415 › R2b2-11; opened.test.ts | PROVEN |  |
| **R3a-b** "For" that agrees with the batches (yes 27 Dec) | Yes | r4a-live:340 › R4a-25 | PROVEN |  |
| **R4a-c** Count how far new hosts get (yes 28 Dec) | Yes | r4a-live:73 › R4a-20; adapters.test.ts:282 | PROVEN |  |
| **R4b-b** The reminder waits for "Undo" (yes 28 Dec) | Yes | r4b-tools:418, 475 › R4b-11, R4b-12 | PROVEN |  |

## C. Lines of 19a, 19b and 19d

#### 19a A host's page

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| P1 **!** | Price with its unit on each batch | /p/{code}, anyone; live class page with a batch that has a fee | there | yes | r5-lines › R5-40 · r3a-trial:622 › R3a2-15 · a stranger's first screen, 320 px: who, ages, days, … |
| P2 **!** | "Free" where a batch is free | /p/{code}, anyone; batch with fee 0 | there | yes | r5-lines › R5-40 |
| P3 **!** | Price with its unit on dishes, services and items | /p/{code}, anyone; live food, service or made page | there | yes | r5-lines › R5-40 · s11b-services:125,126 › gate: no item on → Publish blocked (screen and server); 2 services … |
| P4 **!** | Price with its unit on the card in lists | / and /search, anyone; live page with a price | there | yes | r5-lines › R5-40 · s9-discovery:144 › S9-2 · search “dance” finds the page; the Hindi word नृत्य and the … |
| P5 | Host states, seven lines on class (and event) pages | /p/{code}, anyone; live class page, host has answered | there | yes | rules.test.ts:42 › classes and events get seven items, others four; host-page:326 › logged-out phone: page opens straight away (no language screen), … |
| P6 | Host states, four lines on food, service and made at home | /p/{code}, anyone; live food, service or made page | there | yes | rules.test.ts:42 › classes and events get seven items, others four |
| P7 **!** | "Veg" in words beside the green mark | /p/{code}, anyone; veg item switched on | there | yes | r5-lines › R5-40 |
| P8 **!** | Allergens: "Host states: contains ..." | /p/{code}, anyone; item with a ticked allergen | there | yes | s11a-food:176 › resident: Order on WhatsApp opens WhatsApp with items, total, … |
| P9 **!** | Allergens: "Host states: none of the 8 ..." | /p/{code}, anyone; item ticked "None of these" | there | yes | r5-lines › R5-40 |
| P10 **!** | One line under the menu that names the eight | /p/{code}, anyone; food page with an item on | there | yes | r5-lines › R5-40 |
| P11 **!** | "You pay the host directly", food page with something to order | /p/{code}, anyone, signed in or not; an item is on, not sold out, orders not closed | there | yes | r5-lines › R5-40 |
| P12 **!** | "You pay the host directly", service and made at home | /p/{code}, anyone, signed in or not; an item can be asked for, the page isn't Away | there | yes | r5-lines › R5-40 |
| P13 **!** | "You pay the host directly", class page, for a visitor | /p/{code}, visitor; a batch with a fee, no free trial | there | yes | r5-lines › R5-40 |
| P16 **!** | "You pay the host directly", class page, for a signed-in neighbour | /p/{code}, signed in; a batch with a fee, no free trial | there | yes | r5-lines › R5-40 |
| P14 **!** | "You pay the host directly" on EVERY page with a price: also when everything is sold out or closed, and when the page is Away | /p/{code}, visitor (all sold out or orders closed); anyone (Away); | there (repaired in R5a) | yes | r5-lines › R5-40 |
| P15 **!** | Class page with a free trial: "Free trial · no payment now" | /p/{code}, signed in / visitor; host offers a free first class | there | yes | s10-trials:121 › S10-1 S10-2 · a guest taps Book free trial → the sheet → no tick, …; r3a-trial:120 › R3a2-1 · a link, 5 screens, one request: nothing about the child … |

#### 19b Host Today

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| T1 | The page's name beside the date | /host/today, host; one page | there | by eye | no test |
| T2 | A cancelled class stays in the list as "Cancelled" | /host/today, host; class of today cancelled | there | yes | r2a-today:358 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an … |
| T3 | ... with "Put the class back on" | /host/attendance/{batch}/{today}, host; tap on the cancelled class | there | yes | r2a-today:370 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an … |
| T4 | "Time changed today" | /host/today, host; today's time was moved | there | by its test | class-times:131 › 3 · Today's class moved → Today shows “Time changed today”; Mark … |
| T5 | "Extra class" | /host/today, host; extra class today | there | yes | s10b-extra-class:144 › S10b-1 · no class today → Extra class today → 1 batch (0 taps) → … |
| T6 | "2nd class · Chosen students" | /host/today, host; second class today for some | there | elsewhere | s13c-scheduling:111 › S13c-2 · a 2nd class today: an overlapping time is refused, a … (partly: the second class stands on Today; "Chosen students" there is not asserted) |
| T7 | "3 of 12 marked" | /host/today, host; a class partly marked | there | yes | no test |
| T8 | "No students today" | /host/today, host; nobody comes on this day | there | yes | no test |
| T9 | Time of a class after it is marked | /host/today, host; a class is marked | there | by eye | no test |
| T10 | Parent's note on a later class | /host/today, host; note for a later class today | there | yes | parent-attendance:162 › 3 · host Today: “From parents” → tap → Mark attendance row → All … |
| T11 | Leave dates for the next 7 days | /host/today, host; leave note ahead | there | yes | r2a-today:364,365 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an … |
| T12 | Accepted trials still to come | /host/today, host; accepted trial ahead | there | yes | r2a-today:363 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an … |
| T13 | "Class cancelled" on a trial whose class is off | /host/today, host; trial accepted, class cancelled | there | yes | no test |
| T14 | After a trial: "Enrol {child}?" | /host/trials, host; the day after the trial | other words | yes | s10-trials:263 › S10-6 · after the class: Enrol → Riya is an active student, … |
| T15 | ... also when the class is full | /host/trials, host; class full | there | yes | s13c-waitlist-pause:300 › S13c-17 · Trial requests: after Enrol is refused as full, the page … |
| T16 **!** | "Done. Their details are deleted." | /host/trials, host; after "Not this time" | there | yes | r5-lines › R5-44 |
| T17 | A child outside the age group | /host/today and /host/trials, host; child's band is not in the batch | there | yes | r2a-today:361 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an … |
| T18 **!** | Asking parent by first name, never the tower | /host/trials, host; a request waits | there | yes | r5-lines › R5-44 · s10-trials:174,176 › S10-3 · 2 · Today shows Trial requests (1) → Accept → the parent …; r2a-today:362 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an … |
| T19 | "An adult, for themselves" | /host/trials, host; adult asked for themselves | there | yes | r5-lines:318 › R5-45 · a host hides the page and takes the UPI ID away; a trial by name … |
| T20 | "You can go back up to 30 days" | /host/today, host; no class today | there | yes | no test |
| T21 | With no class today: Extra class today | /host/today, host; no class today | there | yes | s10b-extra-class:125 › S10b-1 · no class today → Extra class today → 1 batch (0 taps) → … |
| T22 | With no class today: mark another day | /host/today, host; no class today | there | yes | no test |
| T23 | Page name under a class for a host with two pages | /host/today, host; two class pages | there | by eye | pages:120,121 › 3 · Today and Mark attendance cover both class pages, each batch … |
| T24 **!** | What an alert shows on a locked phone (under "From parents") | /host/today, host; a leave note for coming days | there | yes | r2a-today:366 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an … |
| T25 | Extra class: "Only on that day" | /host/today/extra, host; a batch exists | there | yes | no test |
| T26 **!** | Extra class: "Only their parents see this class" | /host/today/extra, host; "Chosen students" picked | there | yes | r5-lines › R5-44 |
| T27 | Extra class: which day would be a second class | /host/today/extra, host; tool "Second class" On | there | yes | no test |

#### 19b Orders

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| O1 **!** | Orders are deleted 180 days after pickup, download them any time | /host/food/orders, host of a kitchen; always | there | yes | r5-lines › R5-42 |
| O2 | Tower of the person | /host/food/orders, host of a kitchen; an order | there | by eye | r2a-today:189 › R2a-5 · an order: what to make in 0 taps, collected in 1, paid in … |
| O3 **!** | Flat: only you see it | /host/food/orders/new, host of a kitchen; Add order | there | yes | r5-lines › R5-42 |
| O4 | "No menu yet" when empty | /host/food/orders, host of a kitchen; no item on the menu | there | yes | no test |
| O5 | "no regular tiffin yet" when empty | /host/food/tiffin, host, tool Tiffin list On; no subscriber | there | yes | no test |
| O6 | Tiffin list: what a skip or pause is | /host/food/tiffin, host, tool On; always | there | yes | no test |
| O7 | Tiffin list: who skips on which day | /host/food/tiffin, host, tool On; a skip or pause ahead | there | yes | s11a-f-extras:288 › pause: the seller adds a pause for Ravi (not on Aangan); every … |
| O8 | Tiffin list: each month paid or not | /host/fees, host of a kitchen; a tiffin month is due or paid | there | by eye | s11a-f-extras:298,302 › dues: one row per subscriber this month in Payments; mark paid by … |
| O9 | Tiffin rows by month, paid by UPI, Cash or Other | /host/fees, host of a kitchen; tap "Mark paid" | there | elsewhere | s11a-f-extras:302,303 › dues: one row per subscriber this month in Payments; mark paid by … (partly: UPI only) |
| O10 | The day an order is for | /host/food/orders, host of a kitchen; always | there | yes | no test |
| O11 | Items that are off, marked "Off" | /host/food/orders/new, host of a kitchen; an item is switched off | there | yes | no test |
| O12 **!** | "Paid" is your own record | /host/food/orders, host of a kitchen; always | there | yes | r5-lines › R5-41; r5-lines › R5-42 |
| O13 | Delete an order | /host/food/orders, host of a kitchen; order opened | there | yes | no test |

#### 19b Food Today

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| F1 | "Your food page isn't live yet" | /host/today, host of a kitchen; page not live, never finished | other words | by its test | host-page:113 › host: what's left → photos being checked, About you, When, Host …; signin:69 › signed-in resident: Profile → Set up your page → straight to the … (partly: read on My page, not on Today) |
| F2 **!** | Earlier unpaid orders and tiffin dues in the Payments number | /host/today, host of a kitchen; unpaid orders or tiffin months | there | yes | r2b-fees:284 › R2b-6 · a class page and a kitchen in one list: own chip, own UPI …; r2b-fees:325 › R2b-7 · the sums agree: Fees, Today and My page |
| F3 | One count per dish for the whole day | /host/today, host of a kitchen; orders today | there | yes | r2a-today:187 › R2a-5 · an order: what to make in 0 taps, collected in 1, paid in …; s11a-food:253,254 › host: Food Today tiles; log 3 orders → prep list sums; '2 left'; … |
| F4 | Tiffins to make | /host/today, host, tool On; tiffin today | there | yes | r4b-tools:197 › R4b-3 · nobody loses a tool: the old Scheduling switch keeps three …; s11a-f-extras:241 › seller: a plan and two subscribers (first name + tower, flat only … |
| F5 | ... and how many are off | /host/today, host, tool On; a skip today | there | by its test | s11a-f-extras:276 › invite: the resident opens the link once, sees only their own plan … |
| F6 | Send today's menu | /host/today, /host/food/message, host of a kitchen; kitchen live | there | yes | s11a-food:235 › host: Food Today tiles; log 3 orders → prep list sums; '2 left'; … (partly: the door is visible; the text behind it is not read) |
| F7 | ... also for a host with two pages | /host/today, host with a class page and a kitchen; both live | there | yes | no test |
| F8 **!** | Class fees and food payments named apart | /host/today, host with a class page and a kitchen; both open | there | yes | r2a-today:216 › R2a-6 · classes and a kitchen: People; both on Today in 0 taps; …; r2b-fees:325 › R2b-7 · the sums agree: Fees, Today and My page |

#### 19b Today of a service or made at home

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| S1 | Jobs or orders today and coming up, with dates | /host/today, service or made host; open jobs | there | yes | s11b-services:321 › service Today: Add job · Payments · Share; log → Done → Paid (UPI) … (partly: the part of Today shows; no date is read) |
| S2 **!** | "3 not paid yet", an older one included | /host/today, service or made host; unpaid jobs | there | yes | r5-lines › R5-42 |
| S3 **!** | Your services or items with price and unit | /host/catalog, service or made host; items | there | yes | r5-lines › R5-42 |
| S4 | For things made at home: how many days they take | /host/catalog, made host; item "Made to order" | there | elsewhere | s11b-services:257 › made: 3 in stock + made to order; log an order for 3 → Sold out; a … |
| S5 | Away until a date | /host and /host/catalog/away, service or made host; Away on | there | yes | s11b-services:237 › Away until tomorrow: date shown, button off; it clears itself … |
| S6 | "Your page isn't live yet" | /host/today, service or made host; page not live, never finished | other words | by its test | host-page:113 › host: what's left → photos being checked, About you, When, Host … (partly: read on My page of a class host, not on Today of a service) |
| S7 **!** | Kept 180 days, download Excel | /host/catalog/jobs, service or made host; always | there | yes | r5-lines › R5-42 |
| S8 | "Share my page: Copy or WhatsApp" as the third big action | /host/today, service or made host with nothing else; always | there | yes | s11b-services:324 › service Today: Add job · Payments · Share; log → Done → Paid (UPI) … |
| S9 | Payments with the last 30 days | /host/fees, service or made host; always | there | yes | r2b-fees:282 › R2b-6 · a class page and a kitchen in one list: own chip, own UPI … |
| S10 | Payments: the ready message | /host/fees, service or made host; unpaid job | there | by its test | r2b-fees:270 › R2b-6 · a class page and a kitchen in one list: own chip, own UPI …; s11a-food:278 › host: Food Today tiles; log 3 orders → prep list sums; '2 left'; … (partly: food only) |
| S11 **!** | Payments: "your own record" | /host/fees and /host/catalog/jobs, service or made host; always | there | yes | r5-lines › R5-41; r5-lines › R5-42 |

#### 19b Mark attendance

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| A1 **!** | "Mark other 9 present" leaves out children whose parent said absent | /host/attendance/{batch}/{date}, host; a parent wrote absent | there | yes | s10d-host-home:181 › S10d-6 · Mark attendance: the child with a parent's note is on …; r2a-today:139 › R2a-2 · everyone came: 2 taps; the child whose parent wrote … |
| A2 | Count of present, absent, not marked | /host/attendance/{batch}/{date}, host; a list | there | yes | attendance:138 › 3–4 · Mark attendance opens on the running batch, today, 9 … |
| A3 | Trial child by name | /host/attendance/{batch}/{date}, host; accepted trial that day | there | yes | r5-lines:318 › R5-45 · a host hides the page and takes the UPI ID away; a trial by name … |
| A4 | Age group, once when it is the same for all | /host/attendance/{batch}/{date}, host; children with an age group | there | yes | no test |
| A5 | The parent's reason (Sick, Travel) | /host/attendance/{batch}/{date}, host; note with a reason | there | yes | parent-attendance:167 › 3 · host Today: “From parents” → tap → Mark attendance row → All … |
| A6 | A word for each state, not only a colour | /host/attendance/{batch}/{date}, host; a mark | there | yes | s13c-scheduling:140 › S13c-3 · marks in two classes on one day stay separate: Present in … |
| A7 | "Time changed" | /host/attendance/{batch}/{date}, host; time moved that day | there | yes | class-times:136 › 3 · Today's class moved → Today shows “Time changed today”; Mark … |
| A8 | "Extra class" | /host/attendance/{batch}/{date}, host; extra class that day | there | yes | s10b-extra-class:149 › S10b-1 · no class today → Extra class today → 1 batch (0 taps) → … |
| A9 | Class cancelled that day | /host/attendance/{batch}/{date}, host; class cancelled | there | yes | s8-message:178 › S8-5 · 4 · No class → the ready text → one tap cancels and tells; … |
| A10 | ... and put it back on | /host/attendance/{batch}/{date}, host; class cancelled | there | yes | r2a-today:370 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an … |
| A11 | 30 days back, class days marked | /host/attendance/{batch}/{date}, host; date list open | there | yes | attendance:216 › 8 · a past date: change a mark → kept; the switcher never offers … (partly: 31 dates are offered; the hint words and the marks on class days are not read) |
| A12 | Make-up: who can be added | /host/attendance/{batch}/{date}, host; "Someone else came" | there | yes | s9c-host:171 › S9c-7 · make-up: nobody to add → the link is greyed with the …; parent-attendance:318 › 10 · make-up: Chirag → “full … (3 of 3). Add anyway?” → Make-up … |
| A13 | "the day is full, add anyway?" | /host/attendance/{batch}/{date}, host; day is full | there | yes | parent-attendance:321 › 10 · make-up: Chirag → “full … (3 of 3). Add anyway?” → Make-up … |
| A14 | The "Make-up" mark | /host/attendance/{batch}/{date}, host; make-up on the list | there | yes | parent-attendance:324 › 10 · make-up: Chirag → “full … (3 of 3). Add anyway?” → Make-up … |
| A15 | ... remove it | /host/attendance/{batch}/{date}, host; make-up on the list | there | yes | parent-attendance:332 › 10 · make-up: Chirag → “full … (3 of 3). Add anyway?” → Make-up … |
| A16 | Second class: which one | /host/attendance/{batch}/{date}/class/{slot}, host; second class that day | there | yes | s13c-scheduling:125 › S13c-3 · marks in two classes on one day stay separate: Present in … |
| A17 | ... chosen students | /host/attendance/{batch}/{date}/class/{slot}, host; second class for some | there | yes | s13c-scheduling:194 › S13c-6 · chosen students: only they are on the list, only their … |
| A18 | ... the way to the usual class | /host/attendance/{batch}/{date}/class/{slot}, host; second class that day | there | yes | no test |
| A19 **!** | "Number ending 4298" for a child without a name | /host/attendance/{batch}/{date}, host; blank name | there | yes | r5-lines › R5-41 |
| A20 | ... or no parent's name yet | /host/attendance/{batch}/{date}/tell, host; parent's name unknown | there | elsewhere | no test |
| A21 | Date and time after saving | /host/attendance/{batch}/{date}, host; list open | there | by eye | no test |
| A22 **!** | Tell absent parents: nothing goes until you tap send | /host/attendance/{batch}/{date}/tell, host; somebody absent | there | yes | r5-lines › R5-41 |
| A23 | "Opened" beside those done | /host/attendance/{batch}/{date}/tell, host; WhatsApp opened | there | by its test | attendance:301 › 12 · Tell absent parents (1) → one WhatsApp chat, right number and … |
| A24 | Date and names in the message | /host/attendance/{batch}/{date}/tell, host; somebody absent | there | by its test | rules.test.ts:134 › English, as in the brief; rules.test.ts:142 › a past day says 'on 5 Dec', not 'today' |

#### 19b Fees and Payments

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| FP1 **!** | "Check your UPI app or cash first" before confirming "says paid" | /host/fees and /host/today, host; a parent says paid | there | yes | r2b-fees:129 › R2b-2 · “Neha says paid” on Today: UPI or cash is asked, 2 taps; … |
| FP2 **!** | Money goes to you, Aangan never touches it | /host/fees, host; UPI ID part opened, or no UPI ID yet | there | yes | r5-lines › R5-41 |
| FP3 **!** | No fee this month, and its group with ₹0 | /host/fees, host; a fee waived | there | yes | fees:214 › 8 · Excel download; audit keeps the count only; the month switcher … |
| FP4 | Mark as not paid | /host/fees, host; a paid row opened | there | yes | fees:185 › 5 · Bina: WhatsApp reminder to her parent's number with the amount … |
| FP5 | Paid another way | /host/fees, student card, host; a fee is marked | there | by its test | r2b-card:138 › R2b-21 · the card's fee: UPI or Cash, Undo while the card is open, … |
| FP6 **!** | The lower fee and its reason | /host/fees, host; child with a discount | there | yes | fees:102 › 1 · Today → Fees: the month, ₹0 collected, ₹2,850 not paid yet; …; r2b-fees:147 › R2b-2 · “Neha says paid” on Today: UPI or cash is asked, 2 taps; … |
| FP7 **!** | Classes × price for a per-class fee | /host/fees, host; batch paid per class | there | elsewhere | r5-lines › R5-44 · format.test.ts:25 › dueLine: plain, % discount, ₹ off, per class |
| FP8 **!** | Paused fee: on the row | /host/fees, host, tool Pause a fee; fee paused | there | yes | s13c-waitlist-pause:250 › S13c-15 · Pause for some days: the sum shows first; Fees and the … |
| FP9 **!** | Paused fee: in the reminder | /host/fees, host, tool Pause a fee; fee paused, reminder open | there | yes | r5-lines › R5-44 |
| FP10 **!** | Paused fee: the pause screen with the new amount | /host/fees/pause, host, tool Pause a fee; two dates picked | there | yes | s13c-waitlist-pause:245 › S13c-15 · Pause for some days: the sum shows first; Fees and the … |
| FP11 **!** | A child who left and still owes | /host/fees, host; left child, unpaid month | there | yes | r5-lines › R5-44 · r2b_fees.test.sql:180 › … a student who left still owes the month |
| FP12 | Parent's name before they join | /host/fees, host; parent hasn't joined | there | yes | r2a-today:259 › R2a-7 · find a student: 2 taps, 3 with the find box, by child or … |
| FP13 | Batch, parent and host in the reminder | /host/fees, host; reminder open | there | yes | fees:171 › 5 · Bina: WhatsApp reminder to her parent's number with the amount … |
| FP14 | Every paid child in the Paid list | /host/fees, host; "Paid" opened | there | yes | fees:162 › 4 · Host: Aarav is first under “Parents say paid” → confirm UPI → …; r2b-fees:300 › R2b-6 · a class page and a kitchen in one list: own chip, own UPI … |
| FP15 | Who gets a fee (not trials) | /host/fees, host; no fee in the list | there | yes | no test |
| FP16 | UPI ID: test with ₹1 | /host/fees, host; UPI ID saved | there | yes | fees:117 › 2 · UPI ID: a wrong one is refused; priya@okicici saves; the ₹1 … |
| FP17 | UPI ID: copy | /host/fees, host; UPI ID saved | there | yes | fees:119 › 2 · UPI ID: a wrong one is refused; priya@okicici saves; the ₹1 … |
| FP18 | UPI ID: empty box takes it away | /host/fees, host; box emptied and saved | there | yes | r5-lines:318 › R5-45 · a host hides the page and takes the UPI ID away; a trial by name … |
| FP19 | UPI ID: which page it belongs to | /host/fees, host with two pages; always | there | yes | r2b-fees:279 › R2b-6 · a class page and a kitchen in one list: own chip, own UPI … (partly: the group shows; not every word of the line) |
| FP20 **!** | Excel has parents' numbers, keep it private | /host/fees, host with classes; always | there | yes | r5-lines › R5-41 |
| FP21 | Payments: last 30 days | /host/fees, kitchen, service or made host; always | there | yes | r2b-fees:282 › R2b-6 · a class page and a kitchen in one list: own chip, own UPI … |
| FP22 | Payments: nothing unpaid | /host/fees, kitchen, service or made host; nothing unpaid | there | yes | no test |
| FP23 | Payments: kitchen and date in the request | /host/fees, kitchen host; unpaid order | there | yes | r2b-fees:270 › R2b-6 · a class page and a kitchen in one list: own chip, own UPI …; s11a-food:278 › host: Food Today tiles; log 3 orders → prep list sums; '2 left'; … |
| FP24 | Payments: Copy | /host/fees, kitchen host; unpaid order opened | there | yes | no test |
| FP25 **!** | Payments: tiffin money of this month and the last | /host/fees, kitchen host, tool Tiffin list; tiffin months due | there | yes | r2b-fees:285 › R2b-6 · a class page and a kitchen in one list: own chip, own UPI …; s11a-f-extras:298 › dues: one row per subscriber this month in Payments; mark paid by … |

#### 19b Students

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| ST1 **!** | A parent removed a child's details | /host/students, host; parent took the details back | there | by its test | s12a-privacy:154 › 3 · Take back a child's details: gone from the parent's list; the … |
| ST2 **!** | Excel has parents' numbers | /host/students, host; students exist | there | yes | r2a-today:373 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an … |
| ST3 **!** | Neighbours see only seats, never names or numbers | /host/students, host; a batch exists | there | yes | r2a-today:375 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an … |
| ST4 | Add another batch | /host/students, host; always | there | yes | r2a-today:376 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an … |
| ST5 | Fee by days a week | /host/students, /host/batches/{batch}, host; batch with fee plans | there | yes | fees:203 › 7 · Fee by days a week: 7 days ₹1,400 → the batch shows it; Bina's … |
| ST6 | Fee per class, one-time | /host/students, /host/batches/{batch}, host; batch paid so | there | yes | no test |
| ST7 | Fee: free | /host/students, /host/batches/{batch}, host; fee 0 | there | elsewhere | no test |
| ST8 | Different times on some days | /host/students, /host/batches/{batch}, host; batch with day times | there | by eye | class-times:95 › 1 · Edit batch → a later time on tomorrow's weekday → batch, Your … |
| ST9 | The next class date | /host/students, /host/batches/{batch}, host; batch with a coming day | there | yes | no test |
| ST10 | Coming changes, with Remove | /host/batches/{batch}, host; time change or extra class ahead | there | elsewhere | r2a-today:378 › R2a-11 · nothing got lost: cancelled, moved, extra, leave, an …; class-times:118 › 2 · Change time for one day (day after tomorrow) → the message has …; |
| ST11 | Seats and fees don't change when a class is cancelled | /host/message?say=no, host; "No class" picked | there | yes | no test |
| ST12 | Parent's number and name | student card on /host/students, host; card open | there | yes | r2b-card:88 › R2b-20 · one card, the same from Students, the batch, Fees and Today |
| ST13 | Trial, and "make Active" | student card, host; child on trial | there | yes | r2b-card:173 › R2b-22 · left the class: 3 taps, with Undo; a trial child who … (partly: starting on trial; "Make Active" is not) |
| ST14 | Left, with date | /host/students, host; child left | there | yes | no test |
| ST15 **!** | "This isn't us" | /host/students, student card, host; parent said "Not us" | there | yes | s8-alerts:224 › 6 · another number answers “Not us” → the card goes; the host sees … |
| ST16 | Comes only on some days | /host/students, student card, host; child with own days | there | yes | attendance:238 › 9–10 · Days → Mon only: “Applies from today”, roster “Mon only”; … |
| ST17 **!** | Discounted fee and why | student card, host; child with a discount | there | yes | roster:199 › 6 · 10% sibling: ₹1,500 → ₹1,350, host only, one Save with the …; r2b-card:284 › R2b-25 · Edit: every typed word is saved, also after “no … |
| ST18 | Make-ups this month | student card, host; child had a make-up | there | yes | parent-attendance:351 › 10b · make-up for the parent's own child on a day the child … |
| ST19 | Joining date | student card, host; card open | there | yes | no test |
| ST20 **!** | Parent confirmed | student card, host; parent said yes | there | yes | r2b-card:90 › R2b-20 · one card, the same from Students, the batch, Fees and Today |
| ST21 **!** | What parents see before signing in | student card, host; parent hasn't joined | there | yes | r2b-card:121 › R2b-21 · the card's fee: UPI or Cash, Undo while the card is open, … |
| ST22 | The state of the link | student card, host; link sent | there | in the code | no test |
| ST23 **!** | Stop the link | student card, host; link sent | there | yes | r5-lines › R5-41 |
| ST24 | Copy the invite | student card, host; parent hasn't joined | there | yes | no test |
| ST25 **!** | "Remove from list" deletes the number | student card, host; "Remove from list" tapped | there | yes | r5-lines › R5-41 |
| ST26 **!** | Add only parents who agreed | /host/batches/{batch}/add, host; always | there | yes | roster:120 › 2 · paste 6 valid + 1 invalid + 1 duplicate → 6 / 1 / 1 → 6 saved; … |
| ST27 **!** | First name only | /host/batches/{batch}/add, host; "One by one" | there | yes | r2b-card:298 › R2b-26 · Copy beside WhatsApp for an absent child's parent; the … |
| ST28 | Batch full: the page will show Full | /host/batches/{batch}/add, host; more children than seats | there | yes | roster:290 › 9 · over capacity asks first, then the public page says “Full” … (partly: the question "This batch is full" is read; the line under it about "Full" on the page is not) |
| ST29 **!** | Phone contacts: what is used | /host/batches/{batch}/add, host; "From contacts" (phones that have it) | there | yes | r5-lines › R5-41 |
| ST30 | Waitlist: name, date | /host/batches/{batch}/waitlist, host, tool Waitlist On; somebody waits | there | yes | s13c-waitlist-pause:175 › S13c-13 · the host sees first names and the age group, never the … |
| ST31 **!** | Waitlist: offering a seat shows the number | /host/batches/{batch}/waitlist, host, tool Waitlist On; somebody waits | there | yes | r5-lines › R5-44 · s13c-waitlist-pause:180 › S13c-13 · the host sees first names and the age group, never the … |
| ST32 | An adult student without a "parent" | student card, host; batch for adults | there | yes | no test |
| ST33 | Search also finds a child who left | /host/students, host; name typed | there | by its test | find.test.ts:17 › moved to another batch: one line in the whole list, both in their … |

#### 19b Message

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| M1 | The new-time message after a time change | /host/batches/{batch}/time, host; new time picked | there | yes | class-times:111 › 2 · Change time for one day (day after tomorrow) → the message has …; ready.test.ts:15 › say the day, the new and the usual time, and the page |
| M2 | Same message to parents who aren't on Aangan | /host/message/sent, host; a parent isn't on Aangan | there | yes | s8-message:110 › S8-6 · 1 · Today: the Message tile is live → own words → Whole … |
| M3 | To some parents, or to one | /host/message, host; always | there | yes | s8-message:158 › 3 · One child (Bina) → only her parent; the app parent gets … |
| M4 | Holiday: how many class days | /host/message?say=hol, host; dates picked | there | yes | r2b-message:356 › R2b2-8 · Holiday: 3 taps and the dates; only this page's classes …; s8-message:229 › S8-7 · 8 · Holiday → dates → saved and told in one tap |
| M5 | Holiday: which batch | /host/message?say=hol, host; always | there | yes | r2b-message:104 › R2b2-1 · a message goes only to the parents of the page and the … |
| M6 | Holiday: extra classes removed too | /host/message/sent, host; extra class inside the holiday | there | yes | s13c-scheduling:256 › S13c-10 · cancelling the usual class keeps the 2nd one on and says … |
| M7 **!** | Holiday: seats and fees don't change | /host/message?say=hol, host; always | there | yes | r5-lines › R5-41 |
| M8 | Cancelled, but the second class is still on | /host/message/sent, host; day with a second class cancelled | there | yes | s13c-scheduling:249 › S13c-10 · cancelling the usual class keeps the 2nd one on and says … |
| M9 | Someone has a trial in that class | /host/message/sent, host; trial on that day | there | by its test | s13g1-cancelled-trials:79 › 134 · Undo inside the delay sends nothing; a new time sends one … |
| M10 | 500 letters and how many are left | /host/message, host; own words | there | yes | no test |
| M11 | "Parents see it exactly like this" | /host/message, host; empty box | there | yes | no test |
| M12 | No class yet: Add a class | /host/message, host; no batch | there | elsewhere | no test |
| M13 | Menu: portions left | /host/food/message, kitchen host; dish with a number a day | there | yes | no test |
| M14 | Menu: "Order on WhatsApp" | /host/food/message, kitchen host; dish on | there | yes | no test |
| M15 | Menu: turn on an item first | /host/food/message, kitchen host; no dish on | there | in the code | no test |

#### 19b A host's page, more lines

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| H1 **!** | Fee per class, one-time or free on each batch | /p/{code}, anyone; live class page | there | yes | r5-lines › R5-40 · r3a-trial:622 › R3a2-15 · a stranger's first screen, 320 px: who, ages, days, … |
| H2 | Full | /p/{code}, anyone; batch full | there | yes | roster:293 › 9 · over capacity asks first, then the public page says “Full” … |
| H3 | Join the waitlist | /p/{code}, anyone, host's tool Waitlist On; batch full | there | yes | s13c-waitlist-pause:82 › S13c-11 · Waitlist Off: no waitlist for parents; the host gets one …; s13c-waitlist-pause:123 › S13c-12 · a parent joins: the consent box is needed and names the … |
| H4 **!** | Services and items with price and unit | /p/{code}, anyone; live service or made page | there | yes | s11b-services:125 › gate: no item on → Publish blocked (screen and server); 2 services … |
| H5 | Days only for things made at home | /p/{code}, anyone; made page | there | yes | s11b-services:271 › made: 3 in stock + made to order; log an order for 3 → Sold out; a … |
| H6 | The request typed out: items, date, your flat, total | /p/{code}, order sheet, signed in; items picked | there | by its test | s11a-food:196 › resident: Order on WhatsApp opens WhatsApp with items, total, …; s11b-services:221 › resident: Request on WhatsApp has the items, date, place, their … |
| H7 **!** | ... nothing is saved | /p/{code}, order sheet, signed in; sheet open | there | yes | r5-lines › R5-40 |
| H8 | Where | /p/{code}, anyone; service or class page | there | by its test | s11b-services:127 › gate: no item on → Publish blocked (screen and server); 2 services … |
| H9 | When | /p/{code}, anyone; page without batches | there | yes | no test |
| H10 | For whom | /p/{code}, anyone; page without batches | there | yes | no test |
| H11 | Away until a date | /p/{code}, anyone; Away on | there | yes | s11b-services:240 › Away until tomorrow: date shown, button off; it clears itself … |
| H12 | Follow | /p/{code}, signed in; live kitchen | there | yes | s11a-f-extras:77 › follow: a signed-in resident follows in one tap; logged out … |
| H13 **!** | ... nobody sees who follows | /p/{code}, signed in; live kitchen | there | yes | r5-lines › R5-40 · s11a-f-extras:97 › the seller sees a number only, never who; s11a_f_food_extras.test.sql:102 › the seller can't read who follows |
| H14 | Made fresh, or how long it keeps | /p/{code}, anyone; dish with it | there | elsewhere | no test |
| H15 **!** | Egg mark with the words "Contains egg" | /p/{code}, anyone; dish with egg | there | yes | s11a-food:177 › resident: Order on WhatsApp opens WhatsApp with items, total, … |
| H16 | Left today, sold out today | /p/{code}, anyone; dish with a number a day | there | yes | s11a-food:259 › host: Food Today tiles; log 3 orders → prep list sums; '2 left'; … (partly: "left" only; "sold out" for food is not) |
| H17 | Special menu, until when | /p/{code}, anyone; special menu published | there | yes | s11a-f-extras:138 › festive menu: saved as a draft its items stay hidden; Publish … |
| H18 | ... and which items belong to it | /p/{code}, anyone; special menu published | there | by eye | s11a-f-extras:141 › festive menu: saved as a draft its items stay hidden; Publish … |
| H19 **!** | Only neighbours who sign in see the host's number | /p/{code}, visitor; live page | there | yes | r3a-trial:120 › R3a2-1 · a link, 5 screens, one request: nothing about the child …; r3a-trial:630 › R3a2-15 · a stranger's first screen, 320 px: who, ages, days, … |
| H20 **!** | In the order: nothing is saved, tower and flat, total | /p/{code}, order sheet, signed in; sheet open | there | elsewhere | r5-lines › R5-40 · s11a-food:189,196 › resident: Order on WhatsApp opens WhatsApp with items, total, … |
| H21 **!** | Host Agreement link | /p/{code}, anyone; live page | there | yes | r3a-trial:647 › R3a2-15 · a stranger's first screen, 320 px: who, ages, days, … |

#### 19b My page

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| Y1 **!** | Paused by Aangan: why | /host, host; page paused | there | yes | host-page:399 › admin pauses with a reason → public page paused, host sees the … |
| Y2 **!** | Paused for a report: what happens, whom to write to | /host, host; page on hold after a report | there | yes | s12c-reports · s12a-privacy:186 › 4 · Report this page: sign in first; child safety pauses at once; …; s12c-reports:86 › 3 · the host: paused while we check, never who (screen and my data) |
| Y3 **!** | Taken down: why, what to do | /host, host; page taken down | there | yes | r5-lines › R5-41 |
| Y4 **!** | Closed: when it is deleted, open again | /host, host; page closed | there | yes | close-page:120 › 4 · Your page on the closed page: the closed state → Open again |
| Y5 **!** | No page can be published: why, what to do | /host, host; another page stopped for child safety, or account being deleted | there | by its test | r4a-live:492 › R4a-29 · a safety report on one page stops “Go live” on the host's …; s-audit-2a:138 › @critical Publish says when a page can't go live yet, and why |
| Y6 | Who to ask | /host, host; paused or taken down | there | yes | host-page:403 › admin pauses with a reason → public page paused, host sees the … |
| Y7 | Draft: only you can see it | /host, host; draft | there | yes | no test |
| Y8 | Draft: the checklist | /host, host; draft, something missing | there | yes | host-page:114 › host: what's left → photos being checked, About you, When, Host … |
| Y9 **!** | Draft: the flat check | /host, host; page sent, flat waits | there | yes | r4a-live:162 › R4a-20 · a neighbour, never signed in: “I teach dance at home” → … |
| Y10 **!** | Draft: the FSSAI check | /host, kitchen host; page sent, number waits | there | yes | r4a-live:271 › R4a-22 · food: page, photos and flat are through, the FSSAI number … |
| Y11 | Photos being checked or not accepted | /host, /host/photos, host; a photo waits or was refused | there | yes | host-page:198 › host: what's left → photos being checked, About you, When, Host …; host-page:277 › host sends the page → one yes from the admin → Go live → share …; |
| Y12 | Host states and days for a food page | /host, kitchen host; page filled in | there | yes | host-page:184 › host: what's left → photos being checked, About you, When, Host …; host-page:280 › host sends the page → one yes from the admin → Go live → share … |
| Y13 **!** | The FSSAI number itself | /host, kitchen host; number entered | there | yes | journey-kitchen:84 › J4 · a food host: menu, FSSAI number and declaration, not live … |
| Y14 | Openings by poster QR | /host, host; live page, opened from the QR | there | yes | poster:268 › the host's own scan doesn't count; Your page shows the numbers |
| Y15 | Openings by shared links | /host, host; live page, opened from a link | there | yes | poster:269 › the host's own scan doesn't count; Your page shows the numbers |
| Y16 **!** | "Only you see these numbers" | /host, host; live page | there | yes | r5-lines › R5-41 |
| Y17 | The whole month in numbers | /host/insights, host; live page | there | elsewhere | r2b-fees:331 › R2b-7 · the sums agree: Fees, Today and My page |
| Y18 | Last month's summary | /host/insights, host; 1st to 7th of the month | there | elsewhere | cards.test.ts:117 › summary shows on days 1–7 only; last month rolls over the year (partly: the rule only) |
| Y19 | Hide my page, with its question | /host, host; live page | there | yes | r5-lines:318 › R5-45 · a host hides the page and takes the UPI ID away; a trial by name … |
| Y20 **!** | Close this page, with its question | /host and /host/pages, host; always | there | yes | close-page:81 › 2 · the confirm states the counts, offers the Excel and a parents' …; phone-pages:206 › X2 · Close this page → the phone jumps to the box: counts, the … |
| Y21 | Up to 3 pages, each with its own link | /host, host; fewer than 3 pages | there | yes | s9c-profile:73 › S9c-5 · Profile order (R3b, eight rows): switch (hosts) · you and … |
| Y22 **!** | Page tower differs from the confirmed flat | /host, host; towers differ | there | yes | s10c-fixes:86 › S10c-2 · Your page: “Your page says Tower A3. Your flat is in … |
| Y23 | UPI ID in full | /host, host; UPI ID saved | there | yes | s-ia-more:144 › 3 · My page has the month, the ratings and the settings (partly: the row shows; its value is not read) |
| Y24 | The page's address in letters | /host, host; live page | there | yes | host-page:263 › host sends the page → one yes from the admin → Go live → share … |
| Y25 **!** | Allergens on each menu line | /host/food/menu, kitchen host; a dish | there | yes | s11a-food:166 › menu: allergens required; chicken refused; an egg cake is saved … |
| Y26 **!** | Egg mark on each menu line | /host/food/menu, kitchen host; a dish | there | yes | s11a-food:165 › menu: allergens required; chicken refused; an egg cake is saved … |
| Y27 | How many left, on each menu line | /host/food/menu, kitchen host; dish with a number a day | there | yes | s11a-food:257 › host: Food Today tiles; log 3 orders → prep list sums; '2 left'; … |
| Y28 | Clubhouse as the place | /host, host; class runs at the clubhouse | there | elsewhere | s10c-fixes:105 › S10c-1 · new page, flat confirmed: “At my home (Tower B2)” or … (partly: in set-up only) |
| Y29 **!** | Which number neighbours can WhatsApp | /onboarding/setup?s=send, /host/publish, host; sending or publishing again | other words | yes | host-page:238 › host sends the page → one yes from the admin → Go live → share … (partly: on the last set-up step) |
| Y30 **!** | Food Seller Declaration, with its date | /host, kitchen host; agreed | there | yes | journey-kitchen › J4 · journey-kitchen:85 › J4 · a food host: menu, FSSAI number and declaration, not live … |
| Y31 **!** | Child-safety stop, word for word, also on the host's other pages | /host, host; another page of the host stopped | there | yes | r4a-live:492 › R4a-29 · a safety report on one page stops “Go live” on the host's … |

#### 19b Set-up

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| U1 **!** | Veg or egg, with the first food item | /onboarding/host (first item), new kitchen host; step First | there | yes | setup.test.ts:46 › food: what, price, veg or egg, allergens, and egg stands in both |
| U2 **!** | Allergens, with the first food item | /onboarding/host (first item), new kitchen host; step First | there | yes | setup.test.ts:46 › food: what, price, veg or egg, allergens, and egg stands in both |
| U3 **!** | FSSAI number | /onboarding/setup?s=food, new kitchen host; step Food | there | yes | r4a-setup:332 › R4a-8 · food: the FSSAI number and the six lines, none ticked … |
| U4 **!** | The six ticks of the declaration | /onboarding/setup?s=food, new kitchen host; step Food | there | yes | r4a-setup:330 › R4a-8 · food: the FSSAI number and the six lines, none ticked … |
| U5 **!** | The Host Agreement in short above its tick | /onboarding/setup?s=send, new host; last step | there | yes | host-page:231 › host sends the page → one yes from the admin → Go live → share …; r4a-live:119 › R4a-20 · a neighbour, never signed in: “I teach dance at home” → … |
| U6 | Photos before sending | /onboarding/host (photos), new host; step Photos | there | yes | r4a-setup:112 › R4a-3 · what is missing is named: at the box when it is left, and …; r4a-live:146 › R4a-20 · a neighbour, never signed in: “I teach dance at home” → … |
| U7 | "About you" before sending | /onboarding/setup?s=send, new host; last step | there | yes | r4a-live:126 › R4a-20 · a neighbour, never signed in: “I teach dance at home” → … |
| U8 | For food, services and made at home also when you work | /onboarding/host (basics), new host, not a class; step basics | there | elsewhere | no test |

#### 19b Sign-in

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| G1 **!** | Why we ask for the name, and who sees it | /signin/name, new account; after the code | there | yes | r3a-signup · r3a-signup:244 › R3a-7 · the tower is optional, says why, and nobody sees it who … |
| G2 **!** | Complaints and contact | /signin/name, new account; consent on the same screen | there | yes | r3a-signup:208 › R3a-6 · stopped halfway: a name but no yes gets the choices alone; …; legal:154 › consent screen links to the new pages; a new sign-up is stored as … |
| G3 | Alerts can be turned on or off anytime | /signin/name, new account; consent on the same screen | there | yes | no test |
| G4 | For a host: why we ask for the mobile number | /signin?as=host, /signin/mobile, new host; mobile step | there | yes | no test |

#### 19b Profile

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| PR1 **!** | "Your account will be deleted on ..." | /profile, signed in; deletion asked for | there | yes | s12a-privacy:225 › 5 · Delete my account: pages close at once; Keep cancels; after 7 … |
| PR2 **!** | ... with "Keep my account" | /profile, signed in; deletion asked for | there | yes | s12a-privacy:227 › 5 · Delete my account: pages close at once; Keep cancels; after 7 … |
| PR3 **!** | Flat confirmed or not | /profile, signed in; always | there | yes | s9c-profile:45,49 › S9c-4 · not confirmed: the Confirm your flat card shows; … |
| PR4 | Kitchens you follow | /profile, signed in, resident side; follows a kitchen | there | yes | s11a-f-extras:181 › unfollow from Profile in one tap; the list is only on the … |
| PR5 | ... with Unfollow | /profile, signed in, resident side; follows a kitchen | there | yes | s11a-f-extras:183 › unfollow from Profile in one tap; the list is only on the … |

#### 19b Alerts

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| AL1 **!** | What an alert shows on a locked phone | /profile/settings, /profile/alerts, signed in; always | there | yes | r5-lines › R5-43 |
| AL2 **!** | The fee after the discount | /updates, / and the class page, parent; child with a discount | there | yes | r3b_my_day.test.sql:103 › the discount is in it at once |

#### 19b Parent Home

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| HO1 | Sign in for a visitor | /, visitor; always | there | yes | onboarding:19 › 1 · a brand-new phone opens Home at once, 0 taps: greeting, …; signin-shortcuts:23 › guest Home has Sign in in the top bar; it opens the sign-in screen |
| HO2 | Read in Hindi | /, anyone; English, never chosen | there | yes | onboarding:34 › “हिंदी में देखें”: one tap, the same screen in Hindi, and the … |
| HO3 | Host's first name on each card | /, /search, /saved, anyone; live page | there | by eye | no test |
| HO4 | Next class day and time on each card | /, /search, anyone; class page with batches | there | by eye | s9-discovery:145 › S9-2 · search “dance” finds the page; the Hindi word नृत्य and the …; r3a-true-times:60 › R3a-20 · Home: the card names tonight's class at the old time and … |
| HO5 | Seats left or none on each card | /, /search, anyone; class page with batches | there | yes | s9-discovery:146 › S9-2 · search “dance” finds the page; the Hindi word नृत्य and the … |
| HO6 | Children from your tower on each card | /, signed in with a tower; 3 or more children | there | yes | s9-discovery:304 › S9-8 · “3 children from your tower” for Neha (B2); nothing for a … |
| HO7 | Save on each card | /, anyone; always | there | yes | s9-discovery:330 › S9-9 · Save as a guest → sign in → saved; /saved lists it; paused … |
| HO8 | Pages from your own tower first | /, signed in with a tower; always | there | yes | s9-discovery:255 › S9-6 · feed order: own tower first, then the clubhouse, then other …; s9c-home:88 › S9c-2 · “Showing …” is the first thing under search and follows … |
| HO9 | A saved page that takes no more students | /saved, signed in; saved page closed or paused | there | yes | s9-discovery:343 › S9-9 · Save as a guest → sign in → saved; /saved lists it; paused … |
| HO10 | Recent searches | /search, anyone; searched before on this phone | there | yes | s9-discovery:497,500 › S9-14 · recent searches stay on this phone: never in a request … |
| HO11 | What neighbours ask for | /search, anyone; 3 or more asked | there | yes | s9-discovery:211 › S9-4 · one person asking isn't shown; a second neighbour asks …; s13f-week:189 › S13f-4 · a tower shows from 3 people of it, to signed-in people … |
| HO12 **!** | No children's names or flats in an ask | /search?q=..., signed in; nothing found | there | yes | s9b-speed:202 › S9b-9 · the privacy hint at “Didn't find it?” fits at 320 px, …; s9c-home:76 › S9c-1 · one search box on Home (keyboard Search key submits); no … |
| HO13 | Face ID or fingerprint, on Profile | /profile/settings, signed in; phone can do it | there | yes | s9c-profile:182,189 › S9c-12 · Add this device hides once this phone is registered, … |

#### 19b My classes

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| C1 **!** | "Is that you?", word for word | /activities, /, /updates, parent; host added this number | there | yes | s8-alerts:107 › S8-8 · 1 · My classes: “Priya added Aarav to the class. Is that … |
| C2 **!** | ... with the consent box | /activities, /, /updates, parent; "Yes" tapped | there | yes | s10-trials:334,337 › S10-9 · “Yes, that's us” needs the consent box; the one-time card … |
| C3 **!** | "Please confirm what we keep about your child", word for word | /activities, parent; child added before the box existed | there | yes | s10-trials:353 › S10-9 · “Yes, that's us” needs the consent box; the one-time card … |
| C4 | Trial: which page and host | /activities, parent; a trial | there | yes | s10-trials:149 › S10-1 S10-2 · a guest taps Book free trial → the sheet → no tick, … |
| C5 **!** | Trial: the address after yes | /activities, parent; trial accepted | there | yes | s10-trials:187 › S10-3 · 2 · Today shows Trial requests (1) → Accept → the parent … |
| C6 | Trial: what to bring | /activities, parent; trial accepted, host wrote a note | there | yes | s10-trials:188 › S10-3 · 2 · Today shows Trial requests (1) → Accept → the parent … |
| C7 | Trial: WhatsApp | /activities, parent; trial accepted | there | yes | s10c-fixes:297 › S10c-9 · the parent's accepted trial shows “WhatsApp Aditya” (the … |
| C8 | Trial: cancel | /activities, parent; trial waits or accepted | there | yes | no test |
| C9 | Trial: class cancelled | /activities, parent; class of the trial is off | there | yes | s13g1-cancelled-trials:121 › 134 · the host cancels: one alert without a child's name or flat; …; s13f-week:128 › 130, 131, 132 · two children: own days, a new time, extra, 2nd … |
| C10 | Place on a waitlist | /activities, parent; on a waitlist | there | yes | s13c-waitlist-pause:127 › S13c-12 · a parent joins: the consent box is needed and names the … |
| C11 | ... and leaving it | /activities, parent; on a waitlist | there | yes | s13c-waitlist-pause:225,226 › S13c-14 · taking back the choice and Leave both close the entry … |
| C12 **!** | Tiffin: plan, price | /activities, tiffin customer; joined by the link | there | by its test | s11a-f-extras · s11a-f-extras:258 › invite: the resident opens the link once, sees only their own plan … |
| C13 | Tiffin: pauses | /activities, tiffin customer; joined by the link | there | yes | s11a-f-extras:273 › invite: the resident opens the link once, sees only their own plan … |
| C14 | The next 7 days, day by day | /activities, parent; two or more different things in the week | there | yes | s13f-week:106 › 130, 131, 132 · two children: own days, a new time, extra, 2nd … |
| C15 | Cancelled on a coming class | /activities, parent; class cancelled | there | yes | s13f-week:123 › 130, 131, 132 · two children: own days, a new time, extra, 2nd … |
| C16 | Extra on a coming class | /activities, parent; extra class | there | yes | s13f-week:115 › 130, 131, 132 · two children: own days, a new time, extra, 2nd … |
| C17 | Away on a coming class | /activities, parent; leave sent | there | yes | s13f-week:124 › 130, 131, 132 · two children: own days, a new time, extra, 2nd … |
| C18 | Second class on a coming class | /activities, parent; second class | there | yes | s13f-week:114 › 130, 131, 132 · two children: own days, a new time, extra, 2nd … |
| C19 | "... offered you a seat", reply on WhatsApp | /activities, parent; seat offered | there | yes | s13c-waitlist-pause:189 › S13c-13 · the host sees first names and the age group, never the … |
| C20 | Page, host, days and time on each card | /activities, parent; child in a class | there | by eye | parent-attendance:123 › 1 · My classes → the class opens; Running late, Absent today and …; phone-resident:83 › U7 · My classes: each card starts with the child's name in purple … (partly: the child's line; not every part) |
| C21 | "You left on ..." | /activities, parent; left a class | there | yes | roster:277 › 8 · parent taps “Remove us” → left, a seat opens; phone-pages:258 › X5 · the old public link is not found; the parent sees the class … |
| C22 | An empty page for a visitor | /activities, visitor; always | there | yes | no test |
| C23 | An empty page for a host | /activities, host on the neighbour side; no class, order or trial | there | yes | no test |

#### 19b Parent's class page

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| K1 | Usual days and times | /activities/{enrollment}, parent; child in a class | there | yes | class-times:142 › 4 · Parent: the class screen lists the changes with the usual … |
| K2 | Business and host name | /activities/{enrollment}, parent; child in a class | there | by eye | parent-attendance:125 › 1 · My classes → the class opens; Running late, Absent today and … (partly: the business; the host's name is not) |
| K3 | Coming changes | /activities/{enrollment}, parent; time change, cancelled or extra day ahead | there | yes | class-times:144 › 4 · Parent: the class screen lists the changes with the usual …; s8-message:186 › S8-5 · 5 · parent: “Cancelled · date” on the class screen; no …; |
| K4 | Today cancelled: no absent or late buttons | /activities/{enrollment}, parent; today's class off | there | elsewhere | r3b-day:288 › R3b-8 · today's card tells the truth: a new time, a cancelled …; s10e-resident:85 › S10e-1 · My classes: Absent today for today's class (never for the … |
| K5 | "Seen" | /activities/{enrollment}, /, parent; host saw the note | there | yes | parent-attendance:182 › 4 · parent sees “Seen ✓”; “I'm coming after all” → gone from host … |
| K6 | Each child has their own note and leave | /activities/{enrollment}, /, parent of two; two children in a class | there | yes | r3b-day:117 › R3b-3 · brother and sister in one class: her note and her fee … |
| K7 | Reason | /activities/{enrollment}, /, parent; note sent | there | yes | parent-attendance:137 › 2 · Absent today + Sick → “Sent to Priya”; WhatsApp link has … |
| K8 | Also on WhatsApp | /activities/{enrollment}, /, parent; note sent | there | yes | parent-attendance:146 › 2 · Absent today + Sick → “Sent to Priya”; WhatsApp link has … |
| K9 | Leave: any dates | /activities/{enrollment}, /, parent; On leave | there | yes | parent-attendance:202 › 5 · Diya on leave today → +2: “Covers 3 classes”; host sees it … |
| K10 | Leave: how many classes | /activities/{enrollment}, /, parent; On leave | there | yes | parent-attendance:198 › 5 · Diya on leave today → +2: “Covers 3 classes”; host sees it … |
| K11 | Leave: at most 60 days | /activities/{enrollment}, /, parent; On leave | there | yes | notices.test.ts:82 › To ≤ From + 60 days; From today or later (partly: the rule only) |
| K12 **!** | Why the fee is different | /activities/{enrollment}, parent; discount | there | yes | fees:126 › 3 · Parent: Pay ₹1,350 to Priya by UPI (her ID, amount, note) → … |
| K13 **!** | Earlier unpaid months | /activities/{enrollment}, /, parent; older month due | there | yes | r3b-day:205 › R3b-6 · two unpaid months: each is paid and taken back on its own … |
| K14 **!** | How it was paid | /activities/{enrollment}, parent; host marked it paid | there | yes | fees:191 › 6 · Parent sees Paid · UPI; journey-class-host:175 › J1 · a new class host: set-up, a closed app, the check, live, … |
| K15 **!** | No fee this month | /activities/{enrollment}, parent; fee waived | there | yes | fees:239 › 9 · Parent: a waived month shows ₹0, the usual fee in the small … |
| K16 **!** | Take back "I've paid" | /activities/{enrollment}, parent; said paid | there | yes | r3b-day:170 › R3b-4 · pay by UPI in two taps: who gets it and how much; “I've … |
| K17 **!** | The UPI ID in letters | /activities/{enrollment}, Pay sheet, parent; host has a UPI ID | there | yes | fees:133 › 3 · Parent: Pay ₹1,350 to Priya by UPI (her ID, amount, note) → … |
| K18 **!** | The wrong app opened | /activities/{enrollment}, Pay sheet, parent; host has a UPI ID | there | yes | fees:134 › 3 · Parent: Pay ₹1,350 to Priya by UPI (her ID, amount, note) → … |
| K19 **!** | Paid in cash | /activities/{enrollment}, Pay sheet, parent; fee due | there | yes | r5-lines › R5-43 · r3b-day:158 › R3b-4 · pay by UPI in two taps: who gets it and how much; “I've … |
| K20 **!** | No UPI ID yet | /activities/{enrollment}, Pay sheet, parent; host has none | there | yes | r5-lines › R5-43 |
| K21 | 90 days by date, in words | /activities/{enrollment}, parent; classes marked | there | yes | parent-attendance:263 › 8 · 90 days newest first in < 1 s; parent reason on a host …; r3b-day:248 › R3b-7 · what the host marks is what the parent sees, in one tap … |
| K22 | ... with reason and who wrote it | /activities/{enrollment}, parent; absent with a reason | there | yes | parent-attendance:270 › 8 · 90 days newest first in < 1 s; parent reason on a host … |
| K23 **!** | Only your own child's days | /activities/{enrollment}, parent; no class day yet | there | yes | r5-lines › R5-43 |
| K24 | What "Remove us from this class" does | /activities/{enrollment}, parent; tapped | there | yes | no test |

#### 19d A host's page

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DP1 | Paused | /p/{code}, anyone; page paused | there | yes | host-page:394 › admin pauses with a reason → public page paused, host sees the … |
| DP2 | Taken down | /p/{code}, anyone; page taken down, closed or a draft | there | elsewhere | no test |
| DP3 | "Menu coming soon" | /p/{code}, anyone; live kitchen, no dish on | there | yes | s11a-food:138 › after the check: Publish works; the page shows 'FSSAI reg. no. on … |
| DP4 | No photo yet | /p/{code}, cards, anyone; page without a photo | there | yes | no test |
| DP5 | Orders closed | /p/{code}, anyone; special menu after its order-by time | there | yes | s11a-f-extras:165 › after 'order by': residents see Orders closed; after 'drop ends' … |
| DP6 | Order from yesterday, once more ("Order again") | /p/{code}, order sheet, signed in, same phone; ordered here before | there | yes | s11a-food:214 › resident: Order again refills from this phone; custom order goes … |
| DP7 | Request from yesterday, once more (service, made at home) | /p/{code}, request sheet, signed in; asked before | missing |  | – |
| DP8 | In a request: at her place or yours | /p/{code}, request sheet, signed in; service that offers both | there | by its test | s11b-services:225 › resident: Request on WhatsApp has the items, date, place, their … |
| DP9 | A custom order (cakes, bulk) | /p/{code}, signed in; home bakery or home food | there | yes | s11a-food:220 › resident: Order again refills from this phone; custom order goes … |
| DP10 | Refusal: own page | /p/{code}, trial sheet, host of the page; asks for a trial | there | yes | r5-lines:318 › R5-45 · a host hides the page and takes the UPI ID away; a trial by name … |
| DP11 | Refusal: already asked | /p/{code}, trial sheet, parent; this child has a trial | there | yes | s10-trials:293 › S10-7 · limits: the same child can't book this page again; 3 open … |
| DP12 | Refusal: no more today | /p/{code}, signed in; 10 requests, or 20 WhatsApp taps today | there | in the code | no test |

#### 19d Orders

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DO1 | Ready | /host/food/orders, kitchen host; order opened | there | yes | s11a-food:267 › host: Food Today tiles; log 3 orders → prep list sums; '2 left'; … |
| DO2 | Share the prep list | /host/food/orders, kitchen host; orders that day | there | yes | no test |
| DO3 | Any other day | /host/food/orders, kitchen host; always | there | yes | no test |
| DO4 | Edit an order | /host/food/orders, kitchen host; an order | missing |  | – |

#### 19d Tiffin list

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DT1 | Add a plan | /host/food/tiffin, kitchen host, tool On; always | there | yes | s11a-f-extras:228 › seller: a plan and two subscribers (first name + tower, flat only … |
| DT2 | Add a subscriber | /host/food/tiffin, kitchen host, tool On; a plan exists | there | yes | s11a-f-extras:238 › seller: a plan and two subscribers (first name + tower, flat only … |
| DT3 **!** | Their flat: only you see it | /host/food/tiffin, kitchen host, tool On; a plan exists | there | yes | s11a-f-extras:240 › seller: a plan and two subscribers (first name + tower, flat only …; s11a-f-extras:259 › invite: the resident opens the link once, sees only their own plan … (partly: the flat shows; |
| DT4 | The invite link (works once, 30 days) | /host/food/tiffin, kitchen host, tool On; link made | there | yes | s11a-f-extras:248 › invite: the resident opens the link once, sees only their own plan … |
| DT5 | Last tiffin date | /host/food/tiffin, kitchen host, tool On; a subscriber | there | yes | no test |
| DT6 | Cancel a notice | /host/food/tiffin, kitchen host, tool On; a skip or pause ahead | there | yes | no test |

#### 19d Jobs and items

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DJ1 | Filter by day | /host/catalog/jobs, service or made host; jobs | missing |  | – |
| DJ2 | Ready, collected | /host/catalog/jobs, /host/today, service or made host; a job | other words | yes | s11b-services:340 › service Today: Add job · Payments · Share; log → Done → Paid (UPI) … |
| DJ3 | Edit or remove an item | /host/catalog/item, service or made host; an item | there | in the code | no test |
| DJ4 | Limits | /host/catalog/item, /host/catalog/jobs/new, service or made host; a wrong number, 60 items | there | by its test | s11b-services:281 › made: 3 in stock + made to order; log an order for 3 → Sold out; a … |

#### 19d Host Today

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DH1 | "Add Thursday every week instead" | /host/today, /host/today/extra, host; a batch without this weekday | there | yes | s10b-extra-class:111 › S10b-3 · “Add {day} every week instead” still opens Edit batch … |
| DH2 | "Get a phone alert when a parent sends a note?" | /host/today, host; a parent's note stands there | there | yes | no test |
| DH3 | Help for iPhone | /host/today, host on iPhone, not on the home screen; question shown | there | by its test | s8-alerts:128,130 › S8-1 S8-2 · 2 · Updates: empty to start; iPhone in the browser → … (partly: on Updates (the same card as on Today)) |
| DH4 | Help for blocked alerts | /host/today, host; alerts blocked in the phone | there | in the code | no test |
| DH5 | Day limits and refusals for an extra class | /host/today/extra, host; taken, overlaps, already 2, nobody ticked | there | by its test | s10b-extra-class:247 › S10b-6 · a day the batch already has is refused; another host, …; s13c-scheduling:100 › S13c-2 · a 2nd class today: an overlapping time is refused, a … |

#### 19d Mark attendance

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DA1 | Pick a reason | /host/attendance/{batch}/{date}, host; a child marked absent | there | yes | parent-attendance:171 › 3 · host Today: “From parents” → tap → Mark attendance row → All … (partly: one of the two states) |
| DA2 | Clear a mark | /host/attendance/{batch}/{date}, host; a mark | there | yes | s10c-fixes:178 › S10c-5 · Mark attendance: Absent → “Not marked” clears; Present → … |
| DA3 | "Not saved · Retry" on the name | /host/attendance/{batch}/{date}, host; no internet | there | yes | attendance:328 › 14 · a failed save shows “Not saved · Retry” and Retry saves it |
| DA4 | Extra classes of the last days to mark | /host/attendance/{batch}/{date}, host; unmarked extra class | there | yes | no test |
| DA5 | "Nobody comes on this day" | /host/attendance/{batch}/{date}, host; day without students | there | yes | r5-lines:318 › R5-45 · a host hides the page and takes the UPI ID away; a trial by name … |
| DA6 | Change batch at the top | /host/attendance/{batch}/{date}, host; two or more batches | there | by its test | attendance:129 › 3–4 · Mark attendance opens on the running batch, today, 9 … |
| DA7 | Choose a batch when no class runs | /host/attendance, host; no class today | there | yes | r5-lines:318 › R5-45 · a host hides the page and takes the UPI ID away; a trial by name … |
| DA8 | Tell absent parents before all are marked | /host/attendance/{batch}/{date}, host; one absent, others unmarked | there | yes | attendance:286 › 12 · Tell absent parents (1) → one WhatsApp chat, right number and … (partly: the button shows; that others may still be unmarked is not set up) |

#### 19d Students

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DS1 | Archive a batch | /host/batches/{batch}, host; always | there | yes | roster:346 › 11 · archiving marks everyone left and takes the batch off the page |
| DS2 | Change days, ages, seats, fee | /host/batches/{batch}/edit, host; always | there | yes | class-times:95 › 1 · Edit batch → a later time on tomorrow's weekday → batch, Your …; fees:203 › 7 · Fee by days a week: 7 days ₹1,400 → the batch shows it; Bina's … (partly: days with their time, and the fee; |
| DS3 | "Not now" on the waitlist question | /host/students, /host/batches/{batch}, host, tool Off; batch just got full | there | yes | s13c-waitlist-pause:88 › S13c-11 · Waitlist Off: no waitlist for parents; the host gets one … |
| DS4 | Change a child's days | student card, Edit, host; batch with two or more days | there | yes | attendance:234 › 9–10 · Days → Mon only: “Applies from today”, roster “Mon only”; … |
| DS5 | Language of the invite | student card, host; parent hasn't joined | there | yes | no test |
| DS6 | Edit names and age group | student card, Edit, host; always | there | yes | r2b-card:272 › R2b-25 · Edit: every typed word is saved, also after “no … |
| DS7 | Parent's name box | /host/batches/{batch}/add, host; "One by one" | there | yes | r2b-card:307 › R2b-26 · Copy beside WhatsApp for an absent child's parent; the … |
| DS8 | Age group | /host/batches/{batch}/add, host; "One by one" | there | yes | pages:187 › 6 · joining date a week back → that day's list has the child; … (partly: the group is chosen on the way; what was saved is not read) |
| DS9 | Joined up to 60 days back | /host/batches/{batch}/add, host; adding | there | yes | pages:189 › 6 · joining date a week back → that day's list has the child; …; r1-clothes:189 › R1-4 · dates in letters: a near day in 2 taps; the phone's … |
| DS10 | Check pasted numbers | /host/batches/{batch}/add, host; numbers pasted | there | yes | roster:129 › 2 · paste 6 valid + 1 invalid + 1 duplicate → 6 / 1 / 1 → 6 saved; … |
| DS11 | A trial for an adult | /host/trials, host; adult asked | there | yes | r5-lines:318 › R5-45 · a host hides the page and takes the UPI ID away; a trial by name … |
| DS12 | A trial without a parent's name | /host/trials, host; account without a name | there | elsewhere | no test |
| DS13 | Why a fee can't be paused (seven short reasons) | /host/fees/pause, host, tool Pause a fee; not possible | there | by its test | s13c-waitlist-pause:261 › S13c-15 · Pause for some days: the sum shows first; Fees and the …; s13c_waitlist_pause.test.sql:262 › every class day: use No fee this month (partly: one reason only) |
| DS14 | Limits and errors | /host/batches/{batch}/add, host; 300 students, too many a day | there | in the code | no test |
| DS15 | Remove from the waitlist | /host/batches/{batch}/waitlist, host, tool Waitlist On; somebody waits | there | elsewhere | no test |
| DS16 | What comes after offering a seat | /host/batches/{batch}/waitlist, host, tool Waitlist On; seat offered | there | yes | s13c-waitlist-pause:183 › S13c-13 · the host sees first names and the age group, never the … |

#### 19d Fees and Payments

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DF1 | Use the same UPI ID as my other page | /host/fees, host with two pages; this page has none | there | yes | s13a-helpers:96 › same UPI ID: the empty food page offers Asha's own class UPI; tap … |
| DF2 | UPI ID checked, saved, removed | /host/fees, host; UPI box saved | there | by its test | fees:112 › 2 · UPI ID: a wrong one is refused; priya@okicici saves; the ₹1 … (partly: adding; removing is not) |
| DF3 | Months before the last one | /host/fees?m=..., host with classes; always | there | yes | fees:226,227 › 8 · Excel download; audit keeps the count only; the month switcher … |
| DF4 | "{child} is away 9 days. Pause the fee?" | /host/fees, host, tool Off; leave of a week or more | there | yes | s13c-waitlist-pause:274 › S13c-16 · a leave of 7+ days: one card above Fees, with the leave … |
| DF5 **!** | A row whose details were taken back | /host/fees, host; parent took the details back | there | yes | r5-lines › R5-41 · s12a_privacy.test.sql:140 › host's Fees still lists the row with no name or phone ("Removed … |
| DF6 | "Couldn't save, check your internet" | /host/fees, host; no internet | there | yes | r2b-fees:180 › R2b-3 · a double tap, UPI and Cash together, a lost connection, a … |

#### 19d Message

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DM1 | All classes at once | /host/message, host with two batches; always | there | yes | r2b-message:104 › R2b2-1 · a message goes only to the parents of the page and the … |
| DM2 | A holiday of one day | /host/message?say=hol, host; From = To | there | yes | no test |
| DM3 | Holiday limits (30 days long, 60 ahead) | /host/message?say=hol, host; too long or too far | there | by its test | compose.test.ts:14 › holiday dates: in order, from today, ≤ 30 days, within 60 (partly: the rule only; the words are not read) |
| DM4 | Any other date up to 60 days ahead | /host/message?say=no, /host/batches/{batch}/time, host; "Another day" | there | elsewhere | class-times:163 › 5 · Remove today's change → back-to-usual message; a date past 60 … (partly: the limit; choosing a far date is s10d-host-home:114 (extra class)) |
| DM5 | Class is on after all | /host/batches/{batch}/time, host; class cancelled before | there | yes | s8-message:206 › S8-7 · 6 · Remove under “Coming up” → the ready message first, …; r2b-message:237 › R2b2-4 · No class: 3 taps from Today; the next class is chosen, … |
| DM6 | 20 messages a day | /host/message, host; 21st message | there | yes | r2b-message:402,410 › R2b2-10 · 20 messages today: the class is saved all the same, and … (partly: the class is saved and the red line shows; its words are not read) |
| DM7 | Couldn't send | /host/message, host; no internet | there | yes | r2b-message:158 › R2b2-2 · a double tap, a lost connection, a lost answer: one … (partly: the red line shows after a lost connection; its words are not read) |
| DM8 | Couldn't copy | /host/message/sent, host; phone refuses the clipboard | there | in the code | no test |
| DM9 | Link no longer works | /host/message/sent, host; the parent's number is gone | there | in the code | no test |

#### 19d My page

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DY1 **!** | Flat not accepted, or expired, with the reason | /profile/flat (row on /host), host; flat refused or expired | there | by its test | admin:182 › reject with a note → resident sees the reason and Try again; Hindi …; admin:247 › the cron route needs the secret; a request pending > 30 days loses … |
| DY2 **!** | FSSAI number not accepted, or expired, with the reason | /host, /host/food/fssai, kitchen host; number refused | there | by its test | journey-kitchen › J4 · r4a-live:277 › R4a-22 · food: page, photos and flat are through, the FSSAI number …; journey-kitchen:66 › J4 · a food host: menu, FSSAI number and declaration, not live … |
| DY3 **!** | Closed while paused | /host, /host/pages, host; paused page closed | there | by its test | s-audit-2a:126 › @critical a page keeps its status when it is closed and opened again; close-page:67 › 1 · Close only on the live page; paused says write to us; the … |
| DY4 **!** | "Leaving": account being deleted, no page can be opened | /host/pages, /host, host; deletion asked for | there | by its test | s-audit-2a:120 › @critical a page keeps its status when it is closed and opened again |
| DY5 | Add your mobile number | /onboarding/setup, host who signed in by email or Google; no mobile yet | there | elsewhere | no test |
| DY6 | Numbers hidden while they are samples | /host/insights, host; fewer than 5 to count from | there | elsewhere | cards.test.ts:32 › small-numbers rule: no % under a base of 5; cards.test.ts:53 › trials → joined (no % under 5) |
| DY7 | My page of a service or made-at-home host | /host, service or made host; always | there | yes | no test |
| DY8 | Milestones | /host/ratings, host; always | there | yes | s13e-trust:339 › S13e-11 · ratings Off again: the row goes; the parent still finds … (partly: the heading only) |
| DY9 **!** | Before closing: fees in Excel | /host/pages, host; "Close this page" tapped | there | yes | close-page:83 › 2 · the confirm states the counts, offers the Excel and a parents' …; phone-pages:210 › X2 · Close this page → the phone jumps to the box: counts, the … |
| DY10 | After closing: a note to parents | /host/pages, host; page closed | there | yes | close-page:84 › 2 · the confirm states the counts, offers the Excel and a parents' …; phone-pages:224 › X3 · Excel downloads; Share to WhatsApp carries the exact note … |
| DY11 | What happened after open again, close or delete | /host/pages, host; after the tap | there | by its test | phone-pages:243 › X4 · Keep it changes nothing; Close page → “Page closed…”, the …; close-page:93 › 2 · the confirm states the counts, offers the Excel and a parents' …; |
| DY12 | Delete this draft | /host, /host/pages, host; draft never live, no students | there | yes | pages:163,165 › 5 · a draft with a pending photo can be deleted from Your page … |
| DY13 | Ask for the clubhouse (own row on More) | /host/more, class or event host; page live | there | yes | s13d2-competitions:140 › S13d2-1 · 143: every switch Off: More → Ask for the clubhouse; … |
| DY14 | The phone's own Share button | /host, host; live page, phone that has it | there | yes | no test |
| DY15 | Write in the app, or email | /host/more (Need help?), host; always | there | elsewhere | s9c-home:165 › S9c-11 · “Need help?” opens a sheet with WhatsApp Aditya + Email …; signin:45 › 3 · host: Class → Dance → set-up → mobile code → consent → the … |
| DY16 | Empty parts ("Not added", "Off") | /host, host; a part is empty | there | yes | no test |
| DY17 | Face ID offer (in the queue) | /host, host; phone can do it, not set up | there | elsewhere | passkeys:61 › offer → turn on → sign out → one-touch sign-in → remove → falls … (partly: that it is offered after a sign-in; its place in the row of questions on My page is not) |
| DY18 | Tell followers, once a day | /host/food/menu, /host/food/drop, kitchen host; live kitchen with followers | there | yes | s11a-f-extras:143 › festive menu: saved as a draft its items stay hidden; Publish … |

#### 19d Parent Home

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DN1 | What the list is showing, with "Show everything" | /, anyone; a filter or chip set | there | yes | s9c-home:88,103 › S9c-2 · “Showing …” is the first thing under search and follows … |
| DN2 | Kinds of class under Learn & Play | /?b=learn, anyone; the chip open | there | yes | s9-discovery:230,231 › S9-5 · Learn & Play shows only class and event pages; bucket chips … (partly: only what the list holds and that an empty kind is not offered) |
| DN3 | The filters | /, anyone; enough live pages | there | yes | s9-discovery:284,287 › S9-7 · with 6 live pages: 5–7 + weekdays → “Show 3 classes” → 3 … |
| DN4 | Speak to search | /search, anyone; phone can do it | there | yes | s9-discovery:415 › S9-12 · the mic is hidden where the browser can't listen; where it … |
| DN5 | Limit on asks per day | /search?q=..., signed in; 6th ask today | there | in the code | no test |
| DN6 | Invite someone who runs one | /, anyone; nothing found | there | yes | s9-discovery:397 › S9-11 · a category with nothing live: “Nobody offers this here … |
| DN7 | Install card (in the queue) | /, anyone; not installed | there | yes | r1-clothes:148 › nothing on a first visit; the home-screen card from day 3; “Not … |
| DN8 | Email us | / (Need help?), anyone; always | there | yes | s9c-home:165 › S9c-11 · “Need help?” opens a sheet with WhatsApp Aditya + Email … |

#### 19d My classes, class page

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DC1 | Other answers to a trial | /activities, parent; declined, no answer in time, cancelled, over | there | by its test | s10-trials:238 › S10-4 · Decline → the parent reads plain words; the child's name …; s13g1-cancelled-trials:146 › 135 · Ask for another day: the page's trial days open, and the … |
| DC2 | Two children on the same day | /, /activities, parent of two; both have a class today | there | yes | r3b-day:117 › R3b-3 · brother and sister in one class: her note and her fee … |
| DC3 | No child's name yet | /, /activities, parent; host left the name blank | there | yes | roster:259 › 8 · parent taps “Remove us” → left, a seat opens; phone-resident:83 › U7 · My classes: each card starts with the child's name in purple … |
| DC4 | Today's class is over | /activities/{enrollment}, /, parent; after the class ended | there | yes | parent-attendance:244 › 7 · after the class ends (seen on coming back to the app): buttons … |
| DC5 | "Paused" on a class of a page that is paused | /activities, parent; host's page paused | missing |  | – |
| DC6 | Older months open to dates | /activities/{enrollment}, parent; classes in earlier months | there | yes | s10d-host-home:195,198 › S10d-7 · parent's 90 days: by month, the newest days open, the … |
| DC7 | Notice not sent, tap to retry | /activities/{enrollment}, /, parent; no internet | there | yes | parent-attendance:218 › 6 · Running late offline → “Not sent · Retry”; back online, Retry … |
| DC8 | WhatsApp blocked or over the limit | /activities, /p/{code}, parent; 21st tap today, or host blocked | there | in the code | no test |

#### 19d Profile

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DR1 | Alerts | /profile/settings, signed in; always | there | yes | r3b-screens:120 › R3b-14 · Profile: eight rows in one order; Privacy & data opens in … |
| DR2 **!** | Privacy & data and its downloads | /profile, signed in; always | there | elsewhere | r3b-screens:124 › R3b-14 · Profile: eight rows in one order; Privacy & data opens in …; s12a-privacy:128 › 2 · Download my data: one Excel file, my rows only |

#### 19d Behind an admin switch that is Off today

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| DX1 **!** | Child's progress with its consent | /activities/progress/{enrollment}, parent, switch Off; switch On | there | yes | s13b-levels:197 › S13b-5 · the parent: one unticked box, Save (also without …; rules.test.ts:59 › @critical child-3: the agreed sentence, word for word |
| DX2 | Rate this class | /activities/{enrollment}, /activities/rate/{code}, parent, switch Off; switch On | there | yes | s13e-trust:126 › S13e-3 · 3 marks: nothing, no hint. 4 marks: Rate, save, change … |
| DX3 | Stars on a card | /, /search, anyone, switch Off; 5 or more ratings | there | yes | components.test.tsx:69 › hides the average until there are 5 ratings |
| DX4 | Events you're going to | /activities, signed in, switch Off; going to an event | there | yes | s13d1-events:231 › S13d1-4 · 126: Going in 3 taps; You're going in My classes; signed … |
| DX5 | Events | /host/events, /event/{id}, host and neighbours, switch Off; switch On | there | by eye | s13d1-events:403 › R3b-11 · ★ R1-a: an event that is over or cancelled shows no price … |
| DX6 | Ratings | /host/ratings, host, switch Off; switch On | there | yes | s13e-trust:177 › S13e-4 · below 5: nothing public; the host sees only how many, no … |
| DX7 | Recommendations | /host/ratings, /p/{code}, host and neighbours, switch Off; switch On | there | yes | s13e_trust.test.sql:255 › Recommend |
| DX8 **!** | Families card | /host/families, /host/more, host, switch Off; switch On | there | yes | s13b-families:205,210 › S13b-F4 · the list: nothing she can't already see; a number only … |

#### 19c Cut on purpose

| # | Line | Where, and for whom | In the app | Seen on a screen | Test |
|---|---|---|---|---|---|
| X1 | Host Today: "Your classes", every batch a second time | /host/today, host | cut on purpose |  | – |
| X2 | Host Today: what a batch is; three big tiles without a batch | /host/today, new host | cut on purpose |  | – |
| X3 | Host Today: save an extra class without telling the parents | /host/today/extra, host | cut on purpose |  | – |
| X4 | Mark attendance: hint "tap again for present" | /host/attendance/{batch}/{date}, host | cut on purpose |  | – |
| X5 | Mark attendance: WhatsApp button for a child whose parent wrote themselves | /host/attendance/{batch}/{date}/tell, host | cut on purpose |  | – |
| X6 | Students: "Active" on every row | /host/students, host | cut on purpose |  | – |
| X7 | Students: "Parent confirmed" on every row | /host/students, host | cut on purpose |  | – |
| X8 | Students: "Only you see the discount" | student card, host | cut on purpose |  | – |
| X9 | Students: what a batch is, and how to add | /host/students, new host | cut on purpose |  | – |
| X10 | Fees: page name under the month | /host/fees, host with one page | cut on purpose |  | – |
| X11 | Message (food): "Share today's menu on your WhatsApp groups" | /host/food/message, kitchen host | cut on purpose |  | – |
| X12 | My page: "Add your first batch, optional" | /host, class host without a batch; no batch, page live or not | cut on purpose |  | – |
| X13 | My page: "Want to start something new?" | /host, host with a live page | cut on purpose |  | – |
| X14 | My page: poster always there for food, service and made at home | /host, host | cut on purpose |  | – |
| X15 | Parent Home: Trending this week | /, anyone | cut on purpose |  | – |
| X16 | Parent Home: welcome cards with "Free for everyone" | /, visitor | cut on purpose |  | – |
