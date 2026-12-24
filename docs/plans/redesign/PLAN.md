# Aangan Haat · Redesign plan (R0)

**Status: waiting for Aditya's yes.** Nothing here is built. 24 Dec 2026.
Try it: `prototype.html` (link in the pull request) · Test it on neighbours: `TRY-IT.md` · Before and after: `shots/`

## In plain English

**What is wrong today.** The app can do almost everything, but it shows the answer one screen too late, keeps the same thing in two places, and asks questions before it gives anything. Each part was built well; nobody had drawn the whole.

**The new app in one breath.** Today shows your next class and what waits for you, for all your pages at once. Students have their own place. Doors say what is behind them. Parents see their child's day on Home. Neighbours see the listings first. The app asks for one thing at a time.

**The five biggest changes**
1. **Today is for you, not for your page.** Next class on top with Mark attendance, then Fees and Message with their numbers, then what waits. Class and food in one list.
2. **Four places for a host:** Today · Students (or Orders, or Jobs) · My page · More. Tap any child's name and you have the fee, the attendance and the parent.
3. **Parents see their child on Home,** with one button: "Can't come?"
4. **The page that opens from WhatsApp answers everything on its first screen,** and a new parent books a trial in 11 taps instead of 16.
5. **A new host needs 8 screens instead of 21,** and never has to come back to publish.

**What stays exactly as it is:** the three big actions, "Mark other 11 present", Undo, WhatsApp and Copy everywhere, no money through Aangan, every consent word, every badge rule, every old link.

**How sure I am.** The faults are measured in the running app: 9/10. That the new structure is easier: 7/10, because nobody outside has tried it. Five neighbours for 15 minutes would close that gap.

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
| Mark a later class today | D | 1 / 2 | 1.6 | 0 | 1 / 2 | **0.2** | 0 |
| Correct a mark | W | 1 / 2 | 0 to 1 | 0 | 1 / 2 | 0 | 0 |
| Tell the parent of an absent child | W | 2 / 3, no Copy | 0 | 0 | 2 / 3, **Copy added** | 0 | 0 |
| Read a parent's note | D | 0 / 0 | 0.5 | 0 | 0 / 0 | **0** | 0 |
| Accept a trial | W | 1 / 2 | 0 | 0 | 1 / 2 | 0 | 0 |
| Enrol after the trial | W | 1 / 2 | 0 | 0 | 1 / 2 (d) | 0 | 0 |
| Message a batch in your own words | W | 1 / 6 | 0 | as typed | 1 / **3** | 0 | as typed, or 0 with "Last time" |
| Cancel a class and tell parents | M | 1 / 7 | 0 | 0 | 1 / **3** | 0 | 0 |
| Move one class to another time and tell | M | 3 / 8 | 0 | 0 | 2 / **4** | 0 | 0 |
| Change the weekly time | R | 1 / 3, and **parents are not told** | 1.2 | 0 | 2 / 4, **message ready** | 0 | 0 |
| Extra class and tell parents | M | 1 / 4 | 1.4 | 0 | 2 / **3** | 0 | 0 |
| Holiday and tell parents | M | 2 / 8 | 0 | 0 | 2 / 5 (d) | 0 | 0 |
| Mark one fee paid | W | 1 / 3 | 1.1 | 0 | 1 / 3 | **0** | 0 |
| Mark six fees paid in one sitting | M | 1 / 13 | 2 to 3 | 0 | 1 / 13 | **0.5** | 0 |
| Confirm "I've paid" from a parent | W | 1 / 3 | 0.8 | 0 | 1 / **2** | 0 | 0 |
| Remind one parent about a fee | M | 1 / 3, no Copy | 0.5 | 0 | 1 / 3, **Copy added** | 0 | 0 |
| Remind all six | M | 1 / 13 | 3 | 0 | 1 / **8** | 0 | 0 |
| Find a student | W | 2, only if you know the batch | 1.5 | 0 | **1** / 2 | 0 to 0.4 | 0 or 1 |
| Add a student | M | 2 / 5 | 4.0 | 1 | 2 / 5 (d) | **0** | 1 |
| A student left | M | 2 / 3 | 1.5 | 0 | 2 / 3 | **0** | 0 |
| Share my page | W | 1 / 2 | 1.2 | 0 | 1 / 2 | **0** | 0 |
| Change a photo, words, or price | M | 2 / 4 | 0.5 | 0 | 2 / 4 (d) | 0.2 | 0 |
| See this month's numbers | M | 2 | 0.9 | 0 | **1** (on My page) | 0.5 | 0 |
| Turn on an extra tool | R | 2 / 3, then find where it went | 0.6 | 0 | 2 / 3, **its first step opens** | 0 | 0 |
| Download the fees in Excel | M | 1 / 2 | 6.5 | 0 | 1 / 2 | **0** | 0 |
| Look at the neighbour side | W | 1 / 2 | 0.7 | 0 | **0 / 1** | 0 | 0 |

### Hosts with food, services or things made at home

| Job | How often | Today: reach / finish | Scroll | Words | After: reach / finish | Scroll | Words |
|---|---|---|---|---|---|---|---|
| See how many to make, by when | D | 0 to 1 | 0.4 | 0 | 0 | **0** | 0 |
| Write down an order, new person | D | 2 / 6 | 0.4 | 1 | **1** / 5 | 0 | 1 |
| Write down an order, a regular | D | 2 / 6 | 0.4 | 1 | **1 / 4** ★ | 0 | **0** |
| Mark an order paid | D | 1 / 2 | 0.3 | 0 | 1 / 2 | 0 | 0 |
| Mark an order collected | D | 2 / 3 | 0.5 | 0 | 0 / **1** | 0.2 | 0 |
| Send today's menu | D | 1 / 2 | 0 | 0 | 1 / 2 | 0 | 0 |
| Switch an item off for today | W | 2 / 3 | 0.1 | 0 | 1 / **2** | 0.2 | 0 |
| Ask someone to pay | W | 1 / 3 | 0.3 | 0 | 1 / 3 (d) | 0 | 0 |
| Host with two pages: see the other page's work | D | 3 / 4 | 0.7 | 0 | **0 / 0** ★ | 0 | 0 |
| Services: note a job, mark it done, mark it paid | W | same screens as food, counted there | | | same as food (d) | | |
| Away until a date (services) | R | 2 / 4 | 0.5 | 0 | 2 / 4 (d) | 0 | 0 |

### Parents and residents

| Job | How often | Today: reach / finish | Scroll | Words | After: reach / finish | Scroll | Words |
|---|---|---|---|---|---|---|---|
| Is there a class today? Is my child there? | D | 1 | 0 to 1 | 0 | **0** | 0 | 0 |
| Say "absent today" | W | 1 / 2 | 0 to 2.3 | 0 | 1 / 2 | **0** | 0 |
| Say "running late" | W | 2 / 3 | 0 to 2.3 | 0 | 1 / **2** | 0 | 0 |
| On leave for some days | R | 3 / 5 | 0.1 | 0 | 2 / 4 (d) | 0 | 0 |
| Pay the host by UPI | M | 2 / 3 | 0 to 2.2 | 0 | 1 / **2** | 0 | 0 |
| See this month's attendance | M | 2 | 1.3 | 0 | **1** | 0.6 | 0 |
| Book a trial, signed in | R | 1 / 3 | 0.5 | 0 | 1 / 3 | **0** | 0 |
| Book a trial from a WhatsApp link, new person | once | 1 / 16 | 0.5 | 3 + 16 digits | 1 / **11** | 0 | 3 + 16 digits |
| First visit to Home, until the first listing | once | 10, over 7 screens | 0 | 0 | **0, over 1 screen** ★ | 0 | 0 |
| Find tiffin | W | 1 | 0.3 | 0 | 1 | **0** | 0 |
| Search | W | 2 | 0 | 1 | 2 | 0 | 1 |
| Order food (opens WhatsApp) | W | 1 / 4 | 0 | 0 | 1 / 4 (d) | 0 | 0 |
| Save a page, see saved pages | W | 1, then 1 | 0 | 0 | 1, then 1 | 0 | 0 |
| Make the text bigger | once | 1 / 2 | 0.4 | 0 | 1 / 2, **from any screen** | 0 | 0 |
| Change the language | once | 0 / 1 | 0 | 0 | 1 / 2 (see §7, a small loss) | 0 | 0 |
| Get help | R | 1 / 2 | 0.9 | 0 | 1 / 2 | 0.2 | 0 |
| Start hosting | R | 1 / 2 | 0.1 | 0 | **0 / 1** | 0.8 | 0 |

**The two-taps rule holds.** Every weekly host job is reached in ≤ 2 taps from Today, every monthly one in ≤ 3.
**No daily or weekly job takes more taps to finish than today.** Two rare ones do, on purpose: changing the *weekly* time is 4 taps where it was 3, because the parents' message now comes with it (before, telling them was another 6 taps, and nothing reminded the host). Changing the language is 2 where it was 1, because the same small button now also holds Bigger text (§7).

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
| Make-up child from another batch | Host with a visitor | Monthly | Attendance | Same | Add a child from another day – | – | KEEP |
| Parent notes (late, absent, leave) | Host knows before class | Daily | Card on Today | Inside the class they belong to | From parents → on the class itself | No own card any more | MERGE |
| Fees, who has paid | Host stops chasing | Weekly | Today tile | Today tile, with the number | Fees – / फ़ीस | "Fees · 6 not paid" | IMPROVE |
| Mark paid (UPI, Cash, Other) | Host | Weekly | Sheet behind the row | The row itself | Mark paid → **Paid** / पेमेंट मिला | Row turns into UPI / Cash, then Undo. "Other" stays in the row's details | IMPROVE |
| "I've paid" from a parent | Host confirms | Weekly | A line on the row | First in the list, and one line on Today | – | One tap: "Yes, received" | IMPROVE |
| Fee reminder | Host | Monthly | Row → sheet | Row → Remind, and "Remind all" | Remind – / याद दिलाएं | Copy added (C.3); all, one after another ★ | IMPROVE |
| Part payment, change this month's fee, not due | Host, for one child | Monthly | Sheet behind the row | Student card and row details | – | – | KEEP |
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
| FSSAI number, expiry reminders | Buyer, law | Once a year | Your page | My page | FSSAI number – | Shown big until it is accepted, then one line | KEEP |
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
| Tower and flat | Parent, after accepting | Once | More → Profile | More → You | Confirm your flat – | – | KEEP |
| How it's going (month in numbers) | Host | Monthly | Your page **and** More | My page only | How it's going → **This month** / इस महीने | One home | MERGE |
| Summary of last month (1st to 7th) | Host | Monthly | How it's going | Same | – | – | KEEP |
| Milestones | Host, a small smile | Rarely | Your page **and** More | Inside This month | Milestones – / अब तक | One home | MERGE |
| Page views, saves | Host | Monthly | Insights | This month | – | – | KEEP |
| Tips for your page | New host | Rarely | More | More → Learn | Tips for your page → **Tips** / सुझाव | – | MERGE |
| Ideas to start something new | Someone who may host | Rarely | Home, Profile, Your page | Home row "Run something from home?", and More → Learn for hosts | See ideas and start – | Not on a live host's page any more | MOVE |
| Second and third page, switching | Host with two kinds of work | Rarely | More, Pages | My page: chips at the top | Switch page → the page's name | No switching for daily work ★ | IMPROVE |
| Ratings from parents (admin Off) | Parent | Rarely | Tool-like, Off | My page → This month | Your ratings – | Not named while Off | KEEP |
| Recommendations (admin Off) | Resident | Rarely | Listing page, Off | Same | – | As above | KEEP |
| Events, going, take part, results, certificate, clubhouse letter (admin Off) | Host of a workshop | Rarely | Tool, Off | My page → Events | Your events → **Events** / इवेंट | "You're going" changes when an event is over or cancelled (G.6) | EXTRA TOOL |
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
| Free trial | Parent | Rarely | Sheet on the page | Same | Book free trial – | Remembers what you were booking through sign-in | IMPROVE |
| Ask for a seat, batch-mates | Parent | Rarely | Listing page | Same | – | – | KEEP |
| Order on WhatsApp, custom order | Buyer | Weekly | Food page | Same | – | The button is there before sign-in and says why it asks | KEEP |
| Follow a kitchen | Regular customer | Rarely | Food page | Same | – | – | KEEP |
| Request a service or a thing | Buyer | Rarely | Page | Same | – | – | KEEP |
| My orders, tiffin, jobs | Buyer | Weekly for a few | My activities | My classes, under "Orders" | My activities → **My classes** / मेरी क्लास | Title turns into "My orders" for someone with only orders | RENAME |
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
| Terms, Privacy, Host Agreement, contact | Your right | Rarely | Profile, foot of pages | Same | – | – | KEEP |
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
| `/p/[code]/[[...slug]]` | WEAKER | The front door: who, when, how much, where, seats on the first screen |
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
| `/host/insights` | EXISTS | This month |
| `/host/bio`, `/host/photos`, `/host/states`, `/host/when` | EXISTS | Opened from My page |
| `/host/poster` | EXISTS | Tool |
| `/host/tips` | EXISTS | Learn for hosts |
| `/host/pages` | WEAKER, merges | Chips at the top of My page; "Add another page" stays here |
| `/host/publish` | WEAKER | "Send for checking" with the same ticks |
| `/host/agreement` | EXISTS | Words untouched |
| `/host/families`, `/host/campaigns`, `/host/ratings` | EXISTS | Tools, admin Off |
| `/host/events` and `/new`, `/[id]`, `/[id]/edit`, `/[id]/results`, `/clubhouse` | EXISTS | Tool, admin Off |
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
| | Ask before booking | WhatsApp beside the main button |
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
| **H1 · recommended** | **Today · Students · My page · More** | **20.5** | Students one tap away; the three Today actions stay as Aditya likes them; every place has a name | Four tabs: needs a yes for rule 4 |
| H2 · the diary | Today · Students · Fees · My page, account behind your name at the top | 20.5 | No "More" drawer to fill up again | Fees would sit twice (tab and Today action); help, privacy and settings hide behind a name in a corner, the worst place for people who aren't used to apps |
| H3 · three tabs, better Today | Today · My page · More | 23.5 | No rule changes | "Where is Riya?" still starts with "which batch is she in?" |
| H4 · one bar for everybody | Home · My classes · My work · Profile | 46.5 | No switching between host and neighbour, ever | One extra tap on every host job, every day |
| H5 · Appendix A's first idea | Today · Students · Fees · More, My page as the first card in More | 22.5 | Fees always one tap away | Fees sits twice (tab and Today action), and Share and My page move one tap further |

**I recommend H1.** It ties with H2 on taps, so findability decides: a door marked "More" is something anyone can find, and a name in a corner isn't. If the neighbours' test shows that nobody opens More, H2 is the next candidate.

**The second tab carries the word for what you run**, and never changes while you use the app:

| You run | Second tab (EN / HI) | Behind it |
|---|---|---|
| Classes | Students / स्टूडेंट | Everyone, with a find box and one chip per batch |
| Food, or things made at home | Orders / ऑर्डर | All orders by day, and the tiffin list if it is on |
| Services | Jobs / काम | All jobs by day |
| Two kinds of page | People / लोग | The same lists under two chips: Students · Orders |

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
- Pure residents never see the pill. Home has one row for them: **"Run something from home? Start here."**

### Three kinds of top
- **On a tab:** the title, the pill (hosts only), and one small button **हिं A+** that opens a two-line sheet: language and text size. On the resident side also the bell.
- **On any other screen:** back, the title, and the same small button.
- **On a page opened from WhatsApp:** the same small button and nothing else. The page is the message.

*Why language moves into a two-line sheet:* today's switch takes a third of the bar on every screen for something people set once, while Bigger text, which an older neighbour needs first, is hidden in Profile. The cost is one extra tap, once.

### Desktop, above 1024 px
The same tabs, the same words, in a rail on the left. Lists use the width: Today in two columns (classes left, waiting and fees right), Students as a list with the open student beside it, Fees as a table, Home as a three-column grid. Nothing exists only on desktop.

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

Counted by driving the app today; "after" was counted in the prototype for the trial and the host set-up, and in the drawing for the rest.

| Journey | Today | After |
|---|---|---|
| First visit to Home, until the first listing | 7 screens · 10 taps · 0 words | **1 screen · 0 taps** |
| WhatsApp link, new person, trial sent | 10 screens · 16 taps · 3 words · 16 digits | **5 screens · 11 taps** · 3 words · 16 digits |
| Host, from "I want to host" to a draft | 13 screens · 22 taps · 2 words · 16 digits | part of the next line |
| Host, until the page is sent for checking | 21 screens · 52 taps · 2 words · 19 digits, **then come back later**, tick, publish (about 6 more) | **8 screens · about 36 taps** · 2 words · 19 digits, then nothing more to do ★ |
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
1. **The page.** Who, ages, days, price, tower, seats on the first screen. One button: "Book free trial · Mon 5 PM".
2. **The trial.** Batch and day are already chosen (change with one tap); child's first name, age group, the consent tick.
3. **Your mobile.** Above it: "Trial at Meera's Kathak, Mon 28 Dec, 5 PM", so nobody wonders where it went.
4. **The code.** Fills itself from the SMS where the phone allows it.
5. **Your name**, the two ticks, the alerts choice. Then "Request sent", with the answer to "what happens now?".

The child's name stays on the phone until step 5 is done. Nothing about a child is saved before the parent has agreed.

### "I want to host" to "Sent for checking" (8 screens)
1. **What do you run?** Class · Food · Service · Made at home · Event.
2. **Its name**, and what it is (picked from a list). A small copy of the page grows on top from here on.
3. **Your first batch:** days, time, ages, seats, price. *(Food: first item. Service or made: first service or item.)*
4. **Photos of the space.** "Later" is allowed; without photos the page can't be sent (as today).
5. **Host states:** seven lines, word for word, each answered by hand.
6. **Sign in** (mobile and code), then name and ticks. It comes here so that people see their page before we ask for anything.
7. **Your flat:** tower, flat, one paper to show it is yours.
8. **Check and send.** The page as neighbours will see it, the Host Agreement tick word for word (and the food declaration for food), and one button: **Send for checking**.

Then Today says: "Sent for checking. You'll get a message here. Nothing more to do." ★ When Aditya approves the page, its photos and the flat, it goes live by itself. Today the host must come back, tick and publish; the app also tells them that photos and flat are "still to do" when both are already sent.

**One legal line to settle first:** the Host Agreement says "nothing goes live until you publish it yourself" (line 8). See §9. If the answer is no, the host gets one last button, "Go live", in the message that says the page is approved: still far shorter than today.

**What this needs:** one new nullable column (when the host asked to go live), and the host's tick stored at sending time, with its version. The admin's checks stay the same, and food still needs an accepted FSSAI number. If the Host Agreement changes in between, the page waits for a new tick.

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
| Mark paid | **Paid** | पेमेंट मिला | Fees row |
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
| Publish my page (first time) | **Send for checking** | जाँच के लिए भेजें | Set-up |
| Tell neighbours what you need | **Ask for it** | बताएं क्या चाहिए | Empty search |
| Enrol | **Add to the class** | क्लास में जोड़ें | After a trial |
| Tips for your page · Ideas (on More) | **Learn for hosts** | होस्ट के लिए सुझाव | More |
| Campaign text (admin Off) | **Offer** | ऑफ़र | Message |
| Active (chip) | *gone* | | Student row |
| Settings (Profile) | **Alerts** | अलर्ट | Profile |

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
| **Host Agreement, line 8** | "**nothing goes live until you publish it yourself**, signed in to your own account" | **This is the one real question.** With the ★ idea "Send for checking goes live by itself", the host's last act is Send, not Publish. I would read Send as publishing, but that is the lawyer's call. Until answered, R4a can ship the short set-up and keep one last button, "Go live" |
| Privacy | "Stop levels and badges" | No |

New row for the lawyer list: **77**, "The host ticks the Host Agreement and taps Send for checking; the page goes live when the admin approves, without a second tap. Does that fit 'nothing goes live until you publish it yourself' (Host Agreement, line 8), and may that line say 'until you send it for checking yourself' inside `launch-1`?" It is added to `LAWYER-CHECKS.md` in R4a, only if Aditya says yes to that ★ idea.

