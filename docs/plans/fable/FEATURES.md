# F1 · What the app should do better, or newly

Fable, 1 Jan 2027. Kept apart from the design on purpose: **S, M and L in `PLAN.md` work without any of these.** Each idea can be refused alone.

The app has 158 features and nobody has used it yet. So almost nothing here is "before launch", and an idea that takes something out counts as much as one that adds. Confidence is mine, from doing the jobs by tapping; no neighbour has been asked.

**If I could have only five** (marked ★): B5 take the six switched-off features out of the launch app · N1 receipt on WhatsApp · N3 "Cooking today" · B3 share cards made from the sign · N2 "Tap to add" in WhatsApp orders.

**In the prototype behind "With new ideas":** N1, N3 (with B6), B3, N4.

---

## Better: features of today that should work differently, be joined, or go

### B1 · "Cancel" at the sign-up asks first *(a repair, before launch)*
- **Whose problem, where seen:** Aditya himself, 31 Dec: "I pressed Cancel after the code without realising it deletes the account" (★ R5b-a). Cancel stands where the back arrow stood one screen earlier.
- **What the person does:** taps Cancel → one question "Stop signing up? Your account will be removed." → Yes or Go back.
- **When:** before launch. It is the first screen every real person meets after the code.
- **Cost in simplicity:** one question, only for someone who taps Cancel.
- **Effort:** small, inside S1. Database: none. KB: under 0.5 on an on-tap part. Money: none.
- **Privacy, law:** none; deleting stays possible.
- **Advice:** yes. 9/10.

### B2 · The button says "Order on WhatsApp", not "Sign in to order"
- **Whose problem, where seen:** a guest from a link on a food or service page. The button names the obstacle, not the goal.
- **What the person does:** taps "Order on WhatsApp" → a sheet: "One step first, so that Sunita knows you live in Tulip Violet" with the three sign-in ways → comes back to the order sheet, not to Home.
- **The other way, which I don't advise:** no sign-in at all. Then anyone with the link gets the host's phone number.
- **When:** first update. Whether the return to the order sheet already works I did not check.
- **Cost in simplicity:** none; one line more in the sign-in sheet.
- **Effort:** small. Database: none. KB: about 0. Money: none.
- **Privacy:** keeps the host's number behind sign-in, as today.
- **Advice:** yes. 7/10. Would rise with one look at how many guests leave at that button.

### B3 ★ · Share cards made from the sign, in place of "Create with AI"
- **Whose problem, where seen:** a host on the Poster screen. Today it offers a block of text to paste into an AI tool to make a picture. A host who only knows WhatsApp will not do that.
- **What the person does:** My page → "Cards to share" → picks one of three ready cards (Admissions open · First class free · This week's menu) → Share on WhatsApp. 3 taps. Every card is her sign with one true line from her page.
- **When:** with M1 (it needs the sign). Otherwise first update.
- **In the prototype:** one card of the three, under Extra tools once "Poster and QR" is on, with "With new ideas" switched on.
- **Cost in simplicity:** three cards on a screen that exists. **In exchange the "Create with AI" block and its how-to text go.**
- **Effort:** medium; the share picture is already drawn on the server, this is two more layouts. Database: none. KB: 0 on first load (pictures come from the server). Money: none.
- **Privacy:** cards show only what the public page shows: name, first name, tower, prices, times. No child, no flat.
- **Advice:** yes. 8/10.

### B4 · Change a page's name later
- **Whose problem, where seen:** ★ R4a-a. A typing mistake in the name needs a message to Aditya. Once the name is painted large on a sign, a mistake shows more.
- **What the person does:** My page → pencil on the sign → new name → Save. Old links keep working (they already do, by code).
- **When:** with M1.
- **Cost in simplicity:** one pencil. Nothing to give up.
- **Effort:** small to medium; the name goes through the same word check and, if Aditya wants, a fresh look by the admin. Database: none. Money: none.
- **Privacy, law:** the page-content rules apply to the new name.
- **Advice:** yes. 8/10.

### B5 ★ · Take the six switched-off features out of the launch app
- **Whose problem, where seen:** the builder's and, later, every host's. Events, Competitions, Levels and badges, Ratings with "Recommend", Families, Offer text are Off for everyone by admin switch, yet each is a finished little product with screens, rules and tests. I saw them only by forcing them on.
- **What I propose, one by one:**
  - **Ratings and "Recommend": delete.** Stars sit closest to "no ranking of hosts", need 5 raters to show anything, and in one society everybody knows whose rating it is.
  - **Families and Offer text: join into Students** as one tag on a student ("sibling") and the discount that exists. Keep Off until a host asks.
  - **Events, Competitions, Levels and badges: keep the code, keep Off,** and move their tests out of the set that blocks a merge.
- **When:** before launch, because every one of them must otherwise be checked again in the final audit (run 3) and carried in 1,612 tests.
- **Cost in simplicity:** negative: fewer screens, fewer rows in Extra tools, fewer words in Privacy to keep true.
- **Effort:** deleting Ratings is one run with care (its table stays, unused; migrations are additive only). The others are a change of test tags. Database: nothing dropped. Money: none.
- **Privacy, law:** Privacy and Terms name ratings; their wording stays until a new legal version, so the deletion must say "not offered" rather than change the text. One reading by the lawyer.
- **Advice:** yes to parking all six; yes to deleting Ratings. 7/10. Would rise if two hosts say they don't miss them.

### B6 · Search finds dishes
- **Whose problem, where seen:** a neighbour types "rajma" and finds nothing, although a kitchen has it (★ R5b-c).
- **What the person does:** types a dish → the kitchen appears with that dish under its name.
- **When:** first update.
- **Cost in simplicity:** none.
- **Effort:** small (search already reads pages). Database: the search function gets one more field to read; additive. KB: 0.
- **Advice:** yes. 8/10.

## New

### N1 ★ · A receipt on WhatsApp after "Paid"
- **Whose problem, where seen:** a host after marking a cash fee. Parents who pay cash want proof; hosts write "received 1500 thanks" by hand, a second WhatsApp message for every payment.
- **What the person does:** Mark paid → Cash → a line appears: "Send Pooja a receipt on WhatsApp" → 1 tap opens WhatsApp with the text ready: "Received ₹1,500 in cash for Kabir, January. Meera's Kathak." → Send.
- **When:** first update. (If S2 is built before launch it fits there: it is one link.)
- **Cost in simplicity:** one link that shows only after a payment, and goes when the next one is marked.
- **Effort:** small. Database: none. KB: under 0.3. Money: none.
- **Privacy, children:** the text holds the child's first name and goes only to that child's own parent, on WhatsApp, sent by the host herself. No flat, no schedule.
- **Money rule:** Aangan still touches no money; the receipt is the host's own message.
- **Advice:** yes. 8/10.

### N2 ★ · "Tap to add" in a WhatsApp order
- **Whose problem, where seen:** a cook. The order arrives on WhatsApp (as the rules demand), then she types it again into Orders: about 6 taps and some typing, so many won't.
- **What the person does:** the order message a neighbour sends ends with a short link. The cook taps it → Aangan opens on "Add this order? Dal, sabzi and 4 rotis × 2 · Kapil" → Add. 2 taps.
- **When:** first update, once a real kitchen takes orders.
- **Cost in simplicity:** nothing new on any screen; one line more in the WhatsApp message.
- **Effort:** medium. Database: none (the order is saved by the function that exists). KB: on an on-tap part.
- **Privacy:** the link must open only for the host of that page; for anyone else it shows the public page. It carries the items and a first name, which are in the WhatsApp message anyway. No flat in the link.
- **Food rule:** the order is still placed on WhatsApp.
- **Advice:** yes. 7/10. Would rise after watching one cook handle five orders.

### N3 ★ · "Cooking today · order by 6 PM"
- **Whose problem, where seen:** a neighbour on a food page never learns whether the kitchen cooks tonight, only its days (★ R5b-c). A cook who takes a day off gets orders she must refuse.
- **What the person does:** cook: one switch on Today, "Cooking today", on by default on her cooking days. Neighbour: sees "Cooking today · Order by 6 PM" on the page and on Home, or "Not cooking today".
- **When:** first update.
- **Cost in simplicity:** one switch on the kitchen's Today. **In exchange the extra tool "Special menu" could go** if hosts use the switch and the menu's on/off marks instead.
- **Effort:** small to medium. Database: one nullable date on the page (additive). KB: under 0.5. Money: none.
- **Rules:** a stated fact from the host, shown as such. No "open now" claim that Aangan can't know.
- **Advice:** yes. 8/10.

### N4 · A reason for an absence, in one tap
- **Whose problem, where seen:** a host marks a child absent and knows why; today only the parent can say so.
- **What the person does:** taps a child absent → "Why? Sick · Travel · Other" appear in the same row → 1 optional tap.
- **When:** later, if at all.
- **Cost in simplicity:** three chips in the fastest screen of the app.
- **Effort:** small. Database: perhaps none (the parent's note has a reason); to be checked.
- **Privacy, children:** this is the weak point. "Sick" written by a host about someone else's child is a note on a child's health that the parent never gave. The parent's own note has their consent; this would not.
- **Advice:** **no** as drawn. If hosts ask, offer only "Parent told me" and "Not told". 4/10 for the idea; what would raise it is a lawyer's word on the consent sentence. It is in the prototype so that the choice can be seen.

## Weaker ideas, one line each

- **Class note after attendance** ("Today: tatkar, first four counts"), sent with the absent notes. Later; one more box after the fastest job.
- **Absent three times in a row:** a quiet line on Today, "Kiara has missed 3 classes · Message her parent". Later; needs real data to tune.
- **Printed register:** a month's attendance as one printable sheet. Later; Excel export covers it.
- **Marks without internet,** sent when the phone is back online. Later; large effort, and the lift has no signal only for a minute.
- **A second guardian** per child (grandparent who brings the child). Later; needs its own consent sentence.
- **Add a class to the phone's calendar.** Later; small, but parents use WhatsApp, not calendars.
- **"4 neighbours asked for yoga"** on "Run something from home?". First update; hosts already see a topic once 2 people ask, this only moves it to where would-be hosts look.
- **Collected and paid on one row** and **one Today for a host who is a parent** are not ideas here: they are parts of size L in `PLAN.md`.
