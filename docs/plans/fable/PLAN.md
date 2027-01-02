# F1 · The design: "Signboard" (नाम-पट्टी)

Fable, 1 Jan 2027. Answers `REVIEW.md`. Hold it in the hand: `prototype.html` (built from `source/`). Feature ideas are apart, in `FEATURES.md`; nothing here needs them.
**Status: answered on 1 Jan 2027 (`DECISIONS.md`); building in four runs, F2 to F5.** No app code, no migration, no message file was changed in the F1 run itself.

## Aditya's answers

1 Jan 2027: 'So I think that means we are good with the Fable recommendations.' Then 'Sure', to the reading in DECISIONS.md.

The reading, in two lists (ADOPT in four build runs, NOT ADOPT), with his corrections to the sign and the poster: `DECISIONS.md`. Where this plan and that file differ, that file wins.

## 1. The idea, in one paragraph

A haat is a row of stalls, and every stall has its own painted sign. Today's app has the stalls and no signs: every home business is the same white box on cream. In the new design **each home business gets a signboard, painted by the app from the words the host already typed**: the colour of its kind (class, food, service, made at home, event), a drawn emblem, its name in large letters, "by Priya · Tower A3", and a scalloped lower edge like a shop awning. The sign is the top of the page a WhatsApp link opens, the picture WhatsApp shows, the small square on Home, the poster, the certificate and the first thing a new host sees in set-up. It needs no photo, so "No photo yet" is gone and no empty box comes back. Everything under the sign stays as calm as it is today: cream, lines instead of boxes, violet only for what can be pressed. The structure that works (four host tabs, three neighbour tabs, three big actions on Today) stays.

![The page a WhatsApp link opens](shots/page.jpg) ![Home](shots/home.jpg)

**Why this and not more.** The review found the daily jobs already short and right. What is missing is something to look at, order when there is a lot, and a clear "done". One bold thing (the sign), used everywhere, gives the app a face without disturbing the hands.

## 2. Directions I explored

Four, really different from each other. I drew all four before choosing.

![Thread, Register, One door](shots/directions.jpg)

| Direction | The idea | For it | Against it | Score for the 65-year-old / for "lovely" / for risk |
|---|---|---|---|---|
| **Signboard** (chosen) | A painted sign per business; the rest stays calm | Gives the front door a face with no photo · tells the four kinds apart for someone who reads slowly · keeps every job and address · can be built in layers | Five more colours to keep in AA contrast · the emblem set must not look like clip-art | 4 / 5 / 4 of 5 |
| **Thread** | The whole app is a chat with quick replies | Nothing to learn for a WhatsApp-only person | A register and a fee list are tables, not talk · finding last month's fee means scrolling a chat · it imitates WhatsApp and will always be the worse WhatsApp · every test changes | 4 / 2 / 1 |
| **Register** | The host's paper diary: ruled lines, ink, columns | Hosts know it · dense | Dull for a neighbour, nothing to show a friend · December already rejected "Diary" as a whole look (its lines were kept, rightly) | 3 / 2 / 3 |
| **One door** | No tabs, no host or resident switch: one Today with everything about you | Simplest structure · solves the host who is a parent | Finding anything else depends on one long sheet · December's scoring chose tabs and the six tasks prove them · 300+ tests and every tab address move, for an app nobody has used | 3 / 3 / 1 |

**What I took from the others:** from Register, lists on lines with one total per group (already in the app; I extend it to Fees and Students) · from One door, one Today for the host who is also a parent (size L only) · from Thread, nothing in the layout, but its lesson: say what happened in a sentence, then offer the next tap.

## 3. Structure and navigation

**Stays exactly as it is**
- Host bar: Today · Students (Orders, Jobs, People) · My page · More. Neighbour bar: Home · My classes · Profile. Tabs never change from screen to screen.
- Three big actions on Today: Mark attendance, Fees, Message.
- The Host / Resident pill, the **हिं A+** button, one question per visit.
- Every address in `docs/OLD-ADDRESSES.md`. In S and M no address moves at all. In L two screens are merged (Search into Home, Payments into Orders); their old addresses land on the merged screen, with a line in that file and in its test.

**Changes, by size** (details in part 6)

| Where | Today | After | Size |
|---|---|---|---|
| Page from a link | "No photo yet", plain header | The sign as a full-width top; batches right under it; photos lower, when there are any | S (a simpler band), M (the sign) |
| Share picture | Text on cream | The sign | S |
| Home | Three rows of controls, flat list | Search, one row of kind chips, then **shelves**: Classes, Food, Services and made at home, three rows each and "See all"; every row shows price and time; filters behind one "Filters" chip | S (compact header, price and time on rows), L (shelves) |
| Fees | One flat list | Grouped by batch, one "3 not paid yet" per group, "Remind all 3", paid folded under "Paid · 9" | S |
| Students | Every row warns | One amber line per group ("3 parents haven't joined · Send the link"), rows carry only what is special | S |
| Message | Opens on an empty box | Opens on the five choices; after sending, "Share to the class group" first, single parents second | S |
| Done states | Thin line | A stamp: a green tick that lands, one sentence, the next step as a button ("Tell 2 parents they were absent", "Back to Today") | S |
| Attendance | Dashed circles, Undo bars | Initial in a circle, a red cross when absent, tap again to undo, no bar over the names | S |
| Extra tools | Pill or switch | Always a switch, with where the tool will appear | S |
| Set-up | 8 screens, page visible at the end | 3 screens (what · name and tower, with the sign painting itself as you type · first batch), sign-in, then the page saved privately and a "what's left" list: Host states, About you and Host Agreement, flat, photos. Same legal items, same words, same checking | L |
| My page | A list of forms | The page itself, with a pencil on each part | L |
| Today, host who is a parent | A grey line | A card for the child with "Can't come?" on it | L |
| Orders | Collected here, paid elsewhere | One row: "Got it" asks UPI or Cash | L |
| More | Second copy of Profile | Tools, help, you: three groups | M |

## 4. The look

**Colour.** Cream page `#FFF9F1`, ink `#1E1A2B`, violet `#5B2EE0` for what can be pressed and for the one lead card, marigold `#FFB020` for what waits: all as today. New: five **sign colours**, each dark enough for white letters at AA (checked by eye and by the prototype's own contrast in screenshots, not yet by a contrast tool in the app): class `#4A22C4` · food `#A8480A` · service `#0B6B5C` · made at home `#A61E57` · event `#1D5FA8`. A sign colour is a surface, never a button. Green stays for WhatsApp and for "done", red for "absent" and danger.

**Type.** Baloo 2 for names and numbers, Mukta for everything else: both already in the app, both with Devanagari. New is only how large the name on a sign may be, and that it shrinks with the phone's width so that it never breaks inside a word.

**The sign.** Kind in small letters · name, up to three lines · a short gold rule · "by Priya · Tower A3" · a line-drawn emblem at the right, pale, as if painted on the board · scalloped lower edge. Never a flat number, never a child, never a photo of a person.

**Shape.** One radius scale as today. Lists on lines, not cards. Boxes only for the lead card, a done stamp and a sheet.

**Motion.** Three moments only, each answering a tap: the sign hangs in when a page opens from a link (0.4 s, once) · the stamp lands when a job is done · a sheet slides. Transform and opacity only; with "reduce motion" everything fades.

**Words.** As today: short, a sentence says what will happen and to how many. No new name for anything a legal text names.

## 5. Every screen, and where each feature lives

**EXISTS** = in today's app, same job · **WEAKER** = the prototype shows less than the app has; the build keeps all of it · **NEW** = not in today's app.
The prototype is a sample; the build's check list stays part 19 of `docs/plans/redesign/PLAN.md` (every fact, price, safety, privacy, consent and legal line).

| Screen in the prototype | Tag | Where today's features live |
|---|---|---|
| Sign (top of page, share picture, Home square, poster, certificate) | **NEW** | Replaces "No photo yet" and the text share picture. Photos of the space stay, lower on the page |
| Page from a link: class, food, service, made | **EXISTS**, shown **WEAKER** | All lines of today's page stay: rating fact from 5 ratings (when Ratings is on), "On Aangan since", "Coming up", Terms · Privacy · Complaints, Report, Share, Copy link, WhatsApp beside the trial button |
| Trial sheet and "Request sent" | **EXISTS** | Consent sentence word for word; the sheet is taller so the tick is in view |
| Home with shelves | **EXISTS**, rearranged | Search, kind chips, Saved chip, all filters (one sheet), "Tell us what you need", "Run something from home?" below the listings |
| My classes, Can't come?, Updates, Profile | **EXISTS** | Unchanged jobs; one card per child |
| Today (class host) | **EXISTS** | Lead card, three actions, waiting strip, next days, "Mark another day", help |
| Mark attendance | **EXISTS** | Other day, parent's note, "Mark other N present", change a mark |
| Fees | **EXISTS** | Month switch, totals, UPI · Cash, Undo, UPI ID, Excel, reminders |
| Message | **EXISTS**, shown **WEAKER** | Five kinds, "Parents get this", WhatsApp and Copy on every message; the prototype plays "No class" to the end |
| Students and student sheet | **EXISTS**, shown **WEAKER** | Batch actions (change time, extra class, edit, levels) sit under "More" on the batch; the prototype shows the list, find and one student |
| Trial requests | **EXISTS** | Yes · Another day · No |
| My page | **EXISTS** | Live banner, Share, Copy, photos, batches, About, Host states, counts only you see, poster, UPI ID, hide or close |
| More and Extra tools | **EXISTS** | Every tool of `src/lib/host/tools.ts`, each a switch; tips, clubhouse letter, add a page, you, help, data |
| Kitchen: Today, Orders, order sheet, My page, tools | **EXISTS**, shown **WEAKER** | Menu editing, FSSAI and declaration screens, tiffin list, "This month" keep their screens; the prototype shows Today, Orders and the page |
| Services and made at home | **EXISTS**, shown **WEAKER** | Same skeleton as the kitchen; the prototype shows their public pages |
| Set-up in three screens and "what's left" | **EXISTS**, reordered | Every item of today's eight screens: kind, name, tower, first batch, sign-in, Host states (all seven), About you, Host Agreement tick, flat check, photos, food: FSSAI and declaration, "Sent for checking" |
| Stills: sign-in, name and ticks, empty, loading, error, offline, alerts, share picture, poster, certificate, icon, help | **EXISTS** | New look only |
| Events, competitions, levels, ratings, families, offers | Not in the prototype | Off today. Stay Off and untouched in S, M and L. What should happen to them is idea B5 in `FEATURES.md` |
| Admin | Not in the prototype | Inherits colours and type |

## 6. Taps for the ten main jobs

Counted by hand in today's app and in the prototype, from the screen where the person starts.

| Job | Today | After | Note |
|---|---|---|---|
| Mark attendance, one absent | 3 | 3 | Ends on a stamp with "Tell the parent" |
| A fee paid in cash | 3 | 3 | |
| No class on Monday, tell everyone | 4 | 4 | Then 1 tap for the class group, not 1 per parent |
| Parent: child absent today | 2 | 2 | Host who is a parent: 3 → 2 in L (no pill first) |
| Free first class from a link | 3 | 3 | |
| Find home-cooked food | 2 | 1 to 2 | 1 when the kitchen is on the first shelf |
| Find one student | 2 | 2 | |
| Set up a class page | 19 + 3 typed | about 19 + 3 typed | Same content; she sees her sign after the second screen and has a saved page after the third |
| Add an order | about 6 | about 6 | |
| Share my page | 2 | 2 | What arrives is the sign |

No daily job gets longer.

## 7. Three sizes

Each is complete and can be launched alone. Numbers of tests are estimates from counting the test files that name the changed screens (117 files, 1,612 tests); page sizes are estimates until built.

### S · The best improvements inside today's design
- **What people gain:** a front door with a face (a coloured name band and a new share picture, in today's tokens) · Home that shows listings first, with price and time · Fees and Students in groups · Message that opens on choices and ends on the group share · clear done states · attendance without Undo bars · switches in Extra tools.
- **Risks:** small. The look stays, so nothing feels "new"; neighbours won't show it to each other.
- **Build runs (app whole after each):** **S1 Front door and Home** (share picture, page top, Home header and rows) → **S2 Order and done** (Fees, Students, Message, done states, attendance, Extra tools).
- **Database:** none. **Legal text:** none.
- **Page sizes:** Home must lose before it gains: the quick-filter row moves into the on-tap filter sheet (est. −1 to −2 KB), price and time on rows est. +0.5 KB. Mark attendance: the Undo bar goes, est. −0.3 KB. Nothing over 170.
- **Tests that change:** about 60 to 90 of 1,612 (Home, page top, fees, roster, message, attendance).

### M · The new look on today's structure (my advice)
- **S, plus:** the sign everywhere (page, share picture, Home squares, My page, poster, certificate, set-up preview) · five sign colours · the stamp and the three motion moments · More in three groups.
- **What people gain:** the app has a face. A host's link looks like her own shop. The four kinds can be told apart at a glance.
- **Risks:** five colours more to keep in contrast in both themes · emblems must be drawn well (about 12, one per common kind, with a fallback per colour) · "lovely" is a matter of taste: show three neighbours before building all of it.
- **Build runs:** S1 → S2 → **M1 Signboard** (tokens, the sign part, emblems, all places it appears).
- **Database:** none. The sign is painted from the page's kind, name, host's first name and tower, which are all stored.
- **Page sizes:** the sign is CSS and about 12 small drawings, est. +0.8 KB on pages that show one; Mark attendance and Fees show none.
- **Tests that change:** about 120 to 160 (S, plus every test that reads the top of a page, the share picture, the poster).

### L · The whole new design
- **M, plus:** Home as shelves · set-up in three screens and a "what's left" list · My page edited in place · one Today for the host who is a parent · collected and paid on one row in Orders · Search merged into Home, Payments into Orders.
- **What people gain:** a new host sees her sign in the first minute · a host-parent has one Today · a cook marks handing over and money in one place.
- **Risks:** the largest. Set-up touches the legal order of things (nothing removed, but "saved privately before Host states" needs one reading by the lawyer) · two addresses merge · every onboarding and discovery test changes · all of it for an app nobody has used yet.
- **Build runs:** S1 → S2 → M1 → **L1 Home shelves** → **L2 Set-up and My page** → **L3 One Today, Orders**.
- **Database:** additive only: one nullable column to remember a set-up that is saved but not sent (or reuse today's draft status: to be checked in L2's plan).
- **Page sizes:** Home est. −1 KB (filters on tap); set-up screens est. −2 KB each (less per screen).
- **Tests that change:** about 300 to 400.

### My advice
**Build S first, all of it. Then M1. Decide on L's parts one by one, after neighbours have used the app.** 7/10. What would raise it: three neighbours doing the six tasks in the prototype and in today's app, and telling which one they would show a friend.

## 8. Earlier decisions: kept, and challenged

**Kept, with my reasons:** four host tabs and three neighbour tabs (all six tasks in the fewest taps; December's scoring holds) · three big actions on Today · Paid always asks UPI or Cash (a wrong tap on money costs more than one tap) · extra tools start Off, one suggestion every 15 days, never "locked", "unlock", "upgrade" · logo 1 · violet, marigold and cream as the base · "Run something from home?" as one strip below the listings.

**Challenged. For each: both ways are in the prototype or in a picture; Aditya chooses.**

| # | Earlier decision | What I propose | Why | The case for leaving it |
|---|---|---|---|---|
| a | Category colours only as a small icon; violet and marigold carry everything | Five sign colours as surfaces (never as buttons) | A face for each kind; a slow reader tells dance from dal | Calm was won by removing colour; five more can become noise |
| b | A photo band at the top of a page; "No photo yet" when empty | The sign at the top, always; photos lower | The first words of the most-shared page must not be an apology | A real photo of the room is more trustworthy than a drawing |
| c | "Your child: Tara · Art" on a host's Today is plain text (★ 10) | A card with "Can't come?" on it (L) | The host-parent answers without the pill | Today stays about the class only |
| d | Set-up asks everything, then shows the page | Sign after screen 2, saved privately after screen 3, legal items as a list (L) | Reward before form | Eight screens were already cut from 21; a half-made page can be forgotten |
| e | Home: search, "Showing…", category chips, quick filters, feed | Search, one chip row, shelves; filters behind one chip | Listings on the first screen, also with Bigger text | With ten pages a flat list is enough; shelves can look empty |
| f | Message opens on "Write my own" | Opens on the five choices; group share first afterwards | The common messages are one tap; one share instead of eleven | A blank box is the most flexible |
| g | Extra tools: "Turn on" pill or switch | Always a switch | One control per meaning | None that I can see |

## 9. Older ideas still waiting, and what this design does with them

| Idea | This design |
|---|---|
| ★ R5b-a Cancel at sign-up asks first | Not a design matter. **Do before launch**, in S1 (FEATURES, B1) |
| ★ R5b-b Child line on a host's Today can be tapped | Settled by decision c: S makes the line a link, L makes it a card |
| ★ R5b-c Search finds dishes; a kitchen says when it cooks | FEATURES: B6 (dishes in search) and N3 ("Cooking today") |
| ★ R5b-d A page whose script got lost loads itself again | Not a design matter; keep on the list |
| ★ R5a-a Four small things of part 19d | Unchanged; none is needed for S, M or L |
| ★ R5a-b Send a page's words back with a reason | Fits L2 (the "what's left" list can show the reason); else later |
| ★ R4a-a Change a page's name later | Needed more once the name is on a sign: FEATURES, B4, with M1 |
| ★ R4a-b Alert when a page is sent and when it is ready | Fits L2; else first update |
| ★ R4b-a Send only the words a screen needs | Would free the page-size room that S and M need. Worth doing before M1 if Home has no room |
| ★ R3a-a Host sees the tower of who asks for a trial | Not in this design. Small; first update |
| ★ R3b-a Many old fees answered at once | Unchanged; first update |
| ★ R2a-a Tabs for a host with only events | Only with Events on; see B5 |
| ★ 5 A page goes live by itself | Waits for the lawyer, as before. L's set-up keeps "Sent for checking" |
| TEST-MAP decisions 1 to 4 | Not touched by this plan |

## 10. The strongest case against this plan

**Launch today's app as it is.** Nobody outside has used it. Every hour spent on signs is an hour not spent getting the first five hosts. The six tasks work in 2 to 4 taps. "Plain" has never stopped a tutor from using a fee register, and a neighbour taps a link because the aunty she knows sent it, not because the picture is pretty. A new look before the first user is a guess about taste; after fifty users it would be a decision from evidence. And 1,612 tests mean every change has a price.

**How much of that is right.** Most of it. That is why my advice is S first and L only on evidence. But two things can't wait for users, because they decide whether there are users: what arrives in WhatsApp when a host shares her link, and what the link opens. A host shares her page once or twice. If it looks like a form, she doesn't share it again. So: **S1 before launch, whatever else is decided.** And one thing outside design must be done before any real person signs in: the three test phone numbers with a fixed code are still on (`docs/PRE-LAUNCH-AUDIT.md`, D.11; not checked by me in this run).

**The cheapest test.** Send the prototype link and today's test app to three neighbours who have seen neither. Ask each to do task 5 (free class from a link) in both, then ask one question: "Which link would you forward to your sister?" Thirty minutes, no code.

**The call: change, then go.** Build S1 and S2, launch to the first hosts, build M1 while they use it. 7/10.

## 11. Decisions I took in this run without asking

1. The prototype is a second, separate file; the December prototype in `docs/plans/redesign/` and `TRY-IT.md` are untouched.
2. The six switched-off features are not in the prototype. They stay in the app as they are in S, M and L.
3. A guest still signs in before ordering on WhatsApp. I did not find the reason written down; the likely one is that the button carries the host's phone number. Changing it is idea B2, not part of the design.
4. Four ideas are behind "With new ideas" in the prototype, not three: receipt (N1), Cooking today with dishes in search (N3, B6), share cards (B3), and the reason for an absence (N4), which I first drew into the design and then moved behind the switch because it is a feature.
5. Hindi in the prototype: fixed sentences are copied by key from `messages/hi.json`; the rest is my own wording and needs a native reader before it is built.
6. Invented people only. The founder's first name appears in the help line ("Need help? WhatsApp Aditya") and nowhere else.

## 12. Run 1 (F2, 1 Jan 2027): built, and what waits for a yes
Built: A1 (page, share picture, My page, poster, the set-up's name step), A2, A3, A5, A21, A22. How each is built: `docs/handoff-F2.md`.

| Idea | Why | Advice |
|---|---|---|
| ★ F2-a The event page and the event's share picture get the sign in the event blue | Run 1 left the event picture as it is (no fact lost). The colour `#1D5FA8` and the drawings are there | With run 4 (share cards and certificate), only while Events is On |
| ★ F2-b A changed name appears in Aditya's alert of run 4 (A28) | A rename passes the same word check as a first name, and is in the audit log, but nobody is told. A host could name a live page something the check doesn't know | Small; build with A28 |
| ★ F2-c "Print in black and white" as a second, paler poster | The sign prints as white on dark grey, which reads well but uses much toner on a home printer | Ask the first hosts who print; not before |
| ★ F2-d The same sentence "why sign in" before a trial request | The order's sign-in now says why (a host's number shows only after sign-in). The trial's card says where the request goes, not why | With run 2's sign-up screens (A7) |


## 13. Run 2 (F3, 2 Jan 2027): built, and what waits for a yes
Built: A27 (words per screen), A4 (Home: listings before controls, rows, Filters button, the small sign in its own commit), A23 (search finds dishes), A7 (joining in two short screens), A20 (Cancel asks first), A6 (the trial's tick in view), A9 (lighter empty screens), A29 (a page repairs itself once). How each is built: `docs/handoff-F3.md`.

| Idea | Why | Advice |
|---|---|---|
| ★ F2-d The sentence "why sign in" before a trial request | Still open: no "yes to F2-d" in run 2, so it was not built | Small; any run |
| ★ F3-a Cancel on the very first sign-in screen asks too when a trial request waits | Today only the name screen asks. On the first screen (mobile number or Google) Cancel forgets the waiting request at one tap; no account exists yet, so nothing else is lost | Small; build with run 3 or 4 |
| ★ F3-b The question "Stop signing in?" also works before the page's scripts arrive | Today a tap on Cancel does nothing in those first seconds (and deletes nothing). The browser's own pop-up could open without scripts on new phones | Small; only if a neighbour says "Cancel doesn't react" |
| ★ F3-c A price on a kitchen's row ("from ₹80") | Rows show a price only for classes, where the feed carries a fee. For food it needs a new database function that gives the lowest price of the dishes that are on | Small to medium, one additive migration; with run 4 ("Cooking today") |
| ★ F3-d Send only the sentences a screen reads, not its whole groups | A27 sends a screen its message groups (Home: 30.8 KB of page text, was 82.3). Picking single sentences would save roughly another third, but needs every screen's keys known at build time | Medium; only if the first opening on a slow phone is still felt |
| ★ F3-e Five blocking test parts on GitHub in place of four | The four parts are balanced at about 10 minutes each (limit 14). Runs 3 and 4 add tests, and the only room left is a fifth part | Ask before run 3: it changes the number of checks a pull request shows |
| ★ F3-f Home shows the first 60 listings, then "Show more" | Home draws every live listing at once. With 300 invented ones it still opened in 0.7 s here, but the page text was 2.3 MB before compression. Tulip Violet has 30 to 60 home businesses, so nobody meets this today | Only when the list passes about 100. A new button on Home, so it needs a yes |

## 14. Run 3 (F4, 2 Jan 2027): built, and what waits for a yes
Built: A13 and A14 (attendance rows with an initial; the stamp; one Undo that stays, in the button bar), A10 (Fees in groups by batch, "Remind 3" per batch beside "Remind all"), A11 (Students in groups, "3 parents haven't joined" once per group), A12 (Message opens on five choices; a whole batch gets "Share to the class group" first), A24 (the payment note, never called a receipt), A17 ("Collected" and "Paid" on one row), A15 (Extra tools: always a switch, she stays on the list), A16 (the child line on Today is a link), A18 (three actions on the batch card, the rest under "More"), ★ F3-e (five blocking test parts). How each is built: `docs/handoff-F4.md` and `docs/DESIGN.md` › The host's daily work. No database change.

**Taps for the ten jobs (part 6), counted again in the built app:** all ten are as in the "After" column. Two counts beside the ten moved on purpose, both said in the brief: "Turn on" an extra tool and reach its first step is 4 taps from Today (was 3), because the switch no longer jumps to another screen; the first step is the next tap ("Open it now"). A message in her own words is 3 taps as before ("Write my own" puts the cursor in the box), and "Last time" stands on the first screen of Message.

Aditya's answers of 2 Jan 2027 on the older rows (`DECISIONS.md`): ★ F2-d yes, run 4 · ★ F3-a yes, run 4 · ★ F3-c yes, run 4, with "Cooking today" · ★ F3-b later · ★ F3-f later, near 100 listings · ★ F2-a, F2-b, F2-c, F3-d no answer yet · ★ F3-e yes, built in this run.

| Idea | Why | Advice |
|---|---|---|
| ★ F4-a The payment note also for an order or a job | Today only a class fee gets "Send a note on WhatsApp". An order's buyer and a job's customer have a phone number on file too, and the amount and the way are saved the same way | Small, no database change; with run 4 ("quick orders") |
| ★ F4-b "Remind 3" also on the batch's own screen | The per-batch button stands on Fees. A host who opens one batch from Students sees who hasn't paid there, but reminds from Fees | Small; only if a host asks |
| ★ F4-c The class group's link, saved once per batch | "Share to the class group" opens WhatsApp's own chooser, and she picks the group each time. WhatsApp can't be told which group; a saved invite link would only open the group, not fill the text | Leave. Said here so nobody builds it twice |
| ★ F4-d One "Send the link" for all parents of a group who haven't joined | Today each parent gets their own link with one tap each (the link is personal: it names the child). A host with 12 such parents taps 12 times, once | Medium: needs a sheet that walks through them, like "Remind all". Build when a host starts with a full class |
| ★ F4-e The stamp on the parent's side ("Told the teacher") | The host's finished jobs end on the stamp now. "Can't come?" and "I've paid" on the parent's side still end on a plain sentence | Small; with run 4 ("My classes") |
| ★ F4-f Count a child once on Students | A child in two batches counts twice in "63 students" (so before this run too). Either count children once, or say "62 children · 63 places" | Small; a number on screen should be the number she means |
| ★ F4-g The class page's times late in the evening | `r3a-trial` R3a2-15 fails after about 11 PM in India on the Android engine: "11–11:45 PM" is longer and stands 10 px under the button bar at 320 px (run 2's screen) | Small; repair with run 4 |
