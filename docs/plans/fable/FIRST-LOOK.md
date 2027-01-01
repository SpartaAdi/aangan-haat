# F1 · First look: my own verdict, written before reading the old plan

Written by Fable on 1 Jan 2027 while going through the running app on this machine (local database, invented people),
**before** opening `docs/plans/redesign/PLAN.md`, `docs/DESIGN.md`, the `aangan-ui` skill or the doubts in `docs/handoff-R5b-2026-12-31.md`.
What I had read by then: `CLAUDE.md`, the top of `docs/STATE.md` (to start the app), `docs/plans/redesign/TRY-IT.md` (the six tasks) and the start of `docs/PRODUCT.md`.
These are raw notes in the order I looked. The sorted review is `REVIEW.md`.

## Pass 1 · 143 screens, normal data, English, 390 px (pictures by `scripts/ui-audit.mjs --data=normal`)

### Guest and first visit
- **Home (guest).** Bunting, "Your society's own haat", one search box, then THREE rows of controls before the first listing (a violet bar "Showing everything", category chips, "More filters" + age chips). First listing starts about 450 px down. Listings are white boxes with a title, a tiny icon, a first name and a tower. **No picture anywhere, no price, no "when".** One card (Kathak) suddenly has five lines (ages, times, rating, price, seats) and the rest two: the list looks uneven and like search results, not like a haat. Every card carries a bookmark. Nothing tells me which of these is open, on today, or new. It is tidy and honest, and it is dull. Nobody will show this screen to a friend.
- **Search / Filters.** Same cards. Filter sheet has 24 chips in four groups. Works; heavy for an 8-page society.
- **Class page (what a WhatsApp link opens).** Top line reads "No photo yet" in grey. Then the name, "4.6 ★ from 6 parents", one meta line, the batches as a clean price list (this part is good: name, days, time, fee, seats left), Coming up, About, then "Host states" facts, Share, Copy link. Sticky bar: "Book free trial · Fri, 1 Jan · 5 PM" + green WhatsApp. Function is right and the order is right. It looks like a text document: no face, no picture, no colour of its own, the app header is the plain words "Aangan Haat". "No photo yet" as the first words of the most-shared page is the worst first impression in the app.
- **Trial sheet.** Four chip questions (class, day, child, age) then a consent box that starts below the fold. Logical. Long for a sheet.
- **Food page.** FSSAI chip, menu with veg/egg marks and "Host states: contains…" lines: trustworthy. Guest button says "Sign in to order", although the order happens on WhatsApp. A neighbour from a WhatsApp link must make an account before she can send a WhatsApp message. Biggest friction on the food side.
- **Services / made page.** Same skeleton. "Sign in to request on WhatsApp".
- **Event page.** Small and clear. Good.
- **Request on WhatsApp sheet.** Steppers, flat, note, green "Open WhatsApp", "Copy request". Good pattern.

### Sign-in
- Mobile first, Google, email. Clean. One good screen.
- **Name + consent** is one 1,400 px screen: two names, tower, two ticks with small print, an alerts switch, more small print, then the button. The wording is fixed by law; the layout is a wall.

### Neighbour and parent, signed in
- **Home (parent).** "Namaste, Neha" and a violet card "Today 5–6 PM · Riya · Beginners · Absent today · Sick · Sent to Meera · I'm coming after all". This card is the best thing on the neighbour side: it answers "what about my child today" at once. Under it a yellow strip "One question about a class · Answer" (vague), and then the entire discovery feed with its three rows of controls again.
- **My classes** shows the same violet card a second time, a big consent box first, then Classes, This week. Home and My classes overlap a lot.
- **Class (parent).** Can't come? → reasons; fees with "You told Meera you've paid"; WhatsApp; progress; rating; attendance per month. Complete and understandable, long.
- **Updates.** A list of "Riya marked present". Fine.
- **Profile.** A normal settings list. Alerts is two levels deep (Profile → Alerts → Phone alerts). "What you agreed to", "Download my data", "Delete my account" are plain and honest. Keep.

### Class host
- **Today.** The best screen in the app. "Next up · 5–6 PM · Beginners · 12 students · Not marked", the parent's note inside the card, one white button "Mark attendance". Then Fees (27 not paid yet) and Message, "Waiting for you: Neha says paid → Yes, received", Later today. Everything on it is true and about today. Under the first card it becomes a stack of unrelated boxes (yellow, white, text link, alert offer, help) in five different styles.
- **Mark attendance.** "Tap who is absent." Big rows, "Mark other 11 present" at the thumb. Right idea, right size. The dashed circles look unfinished, and a row does not say what a tap will do.
- **Fees.** Good top: month, a bar, "₹12,000 received · ₹49,875 to come". Then one flat list of 27 rows, each with its own "Mark paid" box, 3,450 px long, not grouped by batch, no find. "Advik's parent" repeated on every row.
- **Message.** Who (page, batch) → what (Write my own, No class, New time, Extra class, Holiday) → one button that says what will happen "Cancel class and tell 12 parents · 1 on Aangan · 11 on WhatsApp". This pattern (one screen, one honest button, a preview "Parents get this") repeats on Change time and Extra class. Keep it; it is the app's best idea after Today.
- **Students.** 36 rows, every one says "parent hasn't joined" and "Not paid yet". When every row carries the same two warnings they say nothing, and on launch day every row will. The screen reads as a list of failures.
- **Batch card.** Seven actions as chips (Mark attendance, Change time, No class, Extra class, Message, Edit batch, Levels & badges).
- **New / Edit batch.** Long, but nearly every answer is one tap on a chip with sensible examples. Good for one hand.
- **Add students.** "Paste a list" of WhatsApp numbers. Clever and real.
- **My page.** Page switch, a violet "Your page is live" card with Share / See it / Copy link, "This month" counts, "What neighbours see", page settings. Sensible.
- **More.** Extra tools, Offer text, Families list, Your events, Learn for hosts, Ask for the clubhouse, Add another page, then You, then Help and your data. A drawer of leftovers; nothing tells a new host which of the seven she needs.
- **Extra tools.** One line per tool; some rows have a "Turn on" pill, others a switch: two controls for one thing. "Families and offers · In More", "Events · In More" point back to where I came from.
- **Families list** (6,360 px) is the Students list again, with a green Message button per family and tags. **Offer text** ends in one Share button per family. **Levels & badges**, **Ratings and milestones**, **Ask for the clubhouse**, **Your events**: each is a finished little product. Together they are a second app inside More.
- **Host states.** Yes / No pairs, big, clear. Keep.
- **Poster.** The nicest object in the app: bunting, a violet name plate, QR. (It shows the app can be pretty.) The screen under it carries long how-to text and a "Create with AI" prompt block.
- **Set-up, step 1 "What do you run?"** Four rows with tinted icons and an example of the page. The only place where the four kinds have their own colour. Good start.
- **Your pages / Language sheet / Class invite / "Your page is waiting".** Small, clear.

### Kitchen, services, made at home
- Same skeleton as the class host, and it fits: **Today** leads with "To make · 16 × Eggless … plum cake" and "Add order". That sentence is exactly what a cook needs at 7 in the morning. Keep.
- **Orders / Jobs.** One line per order with a "Collected" / "Done" box and a "Not paid yet" chip; paying is marked on another screen (Payments). Handing over and getting paid usually happen in the same second at the door: two screens for one moment.
- **Add order.** "Regulars, as last time" is a real shortcut. The host types the customer's flat; it then shows in the list as "B14-1203" (only to her). Fine.
- **Menu item.** Veg / egg, allergen ticks, "Made fresh / Keeps for…". Careful and short.
- **FSSAI, Food Seller Declaration.** Fixed wording; plain layout; fine.
- **This month.** Four boxes with a number each and a "December summary" to share. Honest, a bit dry.
- **Tiffin list.** Plans, subscribers, "last tiffin on". A second register inside the kitchen.

### Everything else
- **Ideas and kits / Business idea.** A small library; sits in the neighbour's Profile ("Run something from home?").
- **Report this page / Complaints & contact / Help.** Plain, serious, right tone.
- **Not here / No internet.** Round icon, one line, one button. Fine, generic.
- **Privacy (29,000 px) / Terms.** "In short" box first, then contents. Good.
- **Certificate.** Bunting, name, place. Simple, a little bare.
- **Rating.** Five rows of stars with words ("Very good" … "Poor"), then three optional sub-ratings. Clear.

### What I think after pass 1 (before tapping through the jobs)
1. **It works like a careful office form and looks like one.** Cream page, one violet, white boxes with a hairline, the same 16 px text everywhere. Nothing is wrong; nothing is lovely. There is not one picture, face, illustration or colour of a category on any screen a neighbour sees, except the bunting.
2. **The two best ideas are already here:** a Today that answers "what now?" with one button, and "one screen, one honest button that says what will happen and to how many".
3. **The neighbour side is the weak side.** Home is a filter bar on top of a list of look-alike boxes. A page opened from WhatsApp starts with "No photo yet".
4. **Lists shout the same thing on every row** ("parent hasn't joined", "Not paid yet", "Mark paid" × 27).
5. **There is too much app for day one.** More → seven tools; Extra tools → ten more; four kinds of host; events, competitions, levels, ratings, tiffin lists, clubhouse letters. Each is tidy. A host who only wants the register has to walk past all of it.
6. **Controls are inconsistent in small ways:** chips that are filters, chips that are answers, chips that are actions (batch card) all look the same; "Turn on" pill vs switch; underlined links vs buttons for actions of the same weight ("I'm coming after all", "Mark another day", "Change").

## Pass 2 · Computer width (1280 px, normal data) and brand pieces
- **Computer layout.** A rail on the left with the "आ" mark, two columns on Today and My page, three columns of cards on Home, a table for Fees. Calm and usable. Home's card grid has uneven card heights (the one card with details is three times as tall). Verdict before reading: fine as it is; it only needs the new look.
- **Logo / install icon.** A violet tile, a white "आ", a marigold line under it. Clear at every size, reads in both scripts, nobody else in the society has it. Good. Keep.
- **Share picture (what WhatsApp shows for a link).** Cream card: tower, the page's name (cut with "…" when long), "Every day", "Some classes are free", the logo. Text only. It is honest and it is the least inviting object in the app, and it is the very first thing a neighbour sees.

## Pass 3 · Hindi, Bigger text, 320 px, very full data (`scripts/ui-audit.mjs`, worst case; 141 screens)
Measured by the script: no screen is wider than the phone; 9 screens have small findings (2 small tap targets on Home and Search, 2 wide elements on Students, small print on the poster and two consent screens). So **nothing breaks**. What I saw in the pictures:
- **Home, guest:** title, subtitle, search, "दिखा रहे हैं: सब कुछ", category chips and filter chips fill the whole first screen. **Not one listing is visible before scrolling.** For the person this mode is made for, Home is a screen of controls.
- **Page from a link:** the name takes four lines, the sticky "फ़्री ट्रायल बुक करें + WhatsApp" bar covers a third of the screen, the first batch is half hidden under it.
- **Parent Home with two children:** two violet cards, together about 1,300 px, before anything else.
- **Mark attendance:** a long batch name runs to six lines in the top bar and pushes the list down by 200 px.
- **Message:** the two-page switch breaks a long page name in the middle of words, eight lines high ("Venkatalaks / hmi's / Bharatanaty / am &").
- **Students:** every row repeats the whole batch name (three lines), then "माता-पिता नहीं जुड़े". 30 students are 6,100 px.
- **Today:** "Bharatanaty / am Beginners …" breaks mid-word beside the "बदलें" button.
- **Sign-up (name and ticks):** 2,150 px on one screen.
So with Bigger text the app stays correct and loses its order: names and chrome take the first screen, the thing to do slides below it.

## Pass 4 · The jobs, done by tapping (signed in, invented society from `supabase/try-it.sql`, on this machine only)
I did the six tasks of `TRY-IT.md` and the set-up of a new host by tapping in a real browser at 390 px. Taps counted from the screen where the person starts.

| Job | Taps | Ended on | What I saw |
|---|---|---|---|
| 1 · Mark attendance, Kiara absent | 3 | "10 present · 2 absent · 0 not marked" | Fast and right. The parent's note ("Diya · Parent: absent · Sick") is already on the register: the best small thing in the app. But the end is quiet: a thin green line of text. Two black "Undo" bars cover four children for some seconds. The unmarked state is a dashed circle that looks unfinished. Nothing takes me back to Today. |
| 2 · Riya paid in cash | 3 | "Riya · ₹1,500 paid in cash" | "Mark paid" turns into "UPI · Cash" in the same place: good. The total and the green bar move at once: good. A large "Add your UPI ID" box sits in the middle of the work. The confirmation covers the month. |
| 3 · No class on Monday, tell everyone | 4 | "Sent in the app to 9 parents" | The strongest screen: answer chips, day chips, "Parents get this", one button that says what happens and to how many. Afterwards three parents need one "Send on WhatsApp" each. With eleven it would be eleven. "Share to WhatsApp" (once, to the class group) is there and should be the first offer. |
| 4 · Parent: Tara absent today | 2 | "Absent today · Sent to Asha" | Very good. Three plain choices in a sheet, then an optional reason. To get here as a host I first had to find the small "Resident" pill. |
| 5 · Book a free first class from a link | 3 | "Request sent" | Day, child and age were already chosen, so three taps. The page itself opens with the grey words "No photo yet". The consent box is cut by the bottom edge of the sheet. |
| 6 · Find home-cooked food | 2 | Sunita's Kitchen | Works. The kitchen's page is a price list with allergy lines: honest, and not appetising. No picture of food anywhere. |
| Set-up of a new class host | 19 taps, 3 things typed | "Check and send" | Step 1 (four coloured choices) is the friendliest screen in the app. Then it becomes a form: 12 kinds, a grid of 24 tower numbers, 7 Yes/No answers that must all be given before "Next" wakes up (nothing says which one is missing), a flat document, at least 20 typed characters about yourself, a tick. The counter says "of 8", then "of 7". In the middle the app asks for a mobile number. At the end the page goes "for checking", so the host waits for the admin before anything is live. |

So the daily jobs are already short. **My design may not make them longer, and it does not need to make them shorter.** What is missing is not speed. It is (a) a clear, warm "done", (b) order when there is a lot, (c) something to look at.

## My own verdict (written 1 Jan 2027, before opening the old plan, `DESIGN.md`, the R5b doubts or the `aangan-ui` rules)

**In three sentences.** Today's app is honest, careful and fast at its daily jobs, and it nearly never breaks, even in Hindi with Bigger text on the smallest phone. It is also plain to the point of being anonymous: every screen is the same cream page of outlined boxes, and a neighbour never sees a face, a picture or a colour that tells dance from dal. And it is too big for its first day: a host who only wants a register and a fee list has to walk past four kinds of business, seven tools under More and ten more under Extra tools.

**What I would keep, almost untouched**
1. Host **Today**: one card that says what is next, one button.
2. The **one screen, one honest button** pattern of Message, Change time, Extra class, Cancel ("… and tell 12 parents · 9 on Aangan · 3 on WhatsApp", with "Parents get this").
3. **Mark attendance** as a tap-the-absent grid with the parent's note already on it.
4. **Mark paid → UPI · Cash** in place.
5. The parent's **Can't come?** sheet.
6. The logo, the poster, the "Host states: Yes/No" idea, "Paste a list", "Regulars, as last time", the sign-in first screen, legal and help screens, the computer layout.

**What I would change, worst first**
1. **The first thing a neighbour meets** (the share picture in WhatsApp, then the host's page) is text on cream and begins with "No photo yet". This is the front door for most people and it is the plainest room.
2. **Home is controls, then look-alike cards.** With Bigger text no listing fits on the first screen. It should open on things to choose, grouped by what they are, with the filters behind one button.
3. **No visual language for the four kinds.** Classes, food, services and made-at-home need their own colour and sign, used everywhere, so that a person who reads slowly can still tell them apart.
4. **Long lists have no order.** Fees and Students should be grouped by batch with a one-line summary, say a thing once per group and not once per row, and have "find" at the top.
5. **The app shows all of itself at once.** One home for tools, fewer of them, and the rest reachable but out of the way. Families, Offers, Levels, Ratings, Events, Competitions, the Clubhouse letter and the Tiffin list are candidates to merge, hide or wait.
6. **"Done" is too quiet.** Every finished job should end on one clear state that can be read from arm's length, with the next sensible step beside it.
7. **Host and neighbour are two apps joined by a small pill.** A person who teaches and is also a parent should have one Today that shows both.
8. **One kind of control per meaning.** Filters, answers and actions must not look the same; money, WhatsApp and danger each get one colour and keep it.
9. **Set-up asks too much before the host sees any benefit.** Name, what, when, fee, then a live private page at once; the rest ("Host states", photos, flat, about you) as a short list on Today.
10. **Names and chrome eat the first screen under Bigger text.** Headers must shorten (one line, then "…"), never break inside a word, and the action must stay in view.

**How sure I am (before reading the reasons behind today's design):** 7/10 on the ten points above; 9/10 on points 1, 2 and 4, which I measured in pixels. What would raise it: watching three real neighbours do the six tasks.

---

## After reading the old plan, `DESIGN.md`, the R5b doubts and the `aangan-ui` rules (same day, after commit `6eb0423`)

**Where I changed my mind**
1. **"Too much app for day one" was overstated.** My pictures came from `scripts/ui-audit.mjs`, which turns every tool on. At launch settings (six admin switches Off) a class host's More has four rows and her own details, and Extra tools has six entries. I looked again as the invented host of `try-it.sql` to be sure. What remains true: More is mostly a second copy of Profile, and the six switched-off features are still in the app and in the tests.
2. **"No visual language for the four kinds" was half wrong.** Five category colours exist in `DESIGN.md`. They are used as a 16 px icon. And "violet only where you can press, marigold only for what waits" was a decision, not an accident: it is what made the app calm. So my proposal has to add colour without bringing back the noise.
3. **"No photo yet" replaced something worse** (a 180 px empty violet box, cut in R3a). A fix must not bring the empty box back. The answer is not a placeholder for a photo. It is something that is the page's own, with or without photos.
4. **The set-up was 21 screens before December and is 8 now,** and most of what is left is there for the law (Host states, flat, Host Agreement, checking). So: change the order, not the content. "Goes live by itself" waits for the lawyer.
5. **The quiet line "Your child: Tara · Art" on a host's Today was chosen on purpose** (idea ★10) and making it tappable is already waiting (★ R5b-b). I go one step further than both.
6. **Lists on lines instead of cards came from a rejected look ("Diary")** and did more for calm than any colour. I keep them.

**Where my own look and the earlier doubts agree, without my having read them:** the black Undo bars over the names in Mark attendance · the paid child who leaves the list with only a short line to say so · Message starting with an empty box · the WhatsApp work that comes after the "done" feeling · names that break inside a word under Bigger text · the first kitchen at the lower edge. Two people seeing the same six things separately makes them more likely to be real: 8/10.

**Where I did not change my mind:** the front door (share picture and page from a link), Home under Bigger text, the order of long lists, the quiet "done".

**What the old plan settles that I will not reopen:** four host tabs and three neighbour tabs (the December scores hold, and all six tasks worked in the fewest taps), the three big actions, UPI or Cash on every payment, one question per visit, the tools that start Off, logo 1.
