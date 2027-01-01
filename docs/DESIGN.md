# Aangan Haat — Design spec (V1)

Source rules: `aangan-ui` skill (wins all conflicts) + `marketplace-ux-architect` toolkit (adopted where compatible, see §9).
**The look is Courtyard, logo 1, "आ" in a violet tile on a marigold line (Aditya, 24 Dec 2026; built in R1).** Pictures and reasons: `docs/plans/redesign/PLAN.md` §10 and `docs/plans/redesign/shots/`. Logo files: `docs/brand/BRAND.md`. Where an older line in this file disagrees with §2 and §3, §2 and §3 win.
Older reference: Aangan Haat Design canvas, https://claude.ai/artifact/1g7ELATA2kcPNGmsRQGeRV (S-01…S-09; layout examples, not data, not the look).

## The sign (F2, 1 Jan 2027; Aditya's decisions: `docs/plans/fable/DECISIONS.md`)
Every page has one painted signboard, and it is the same board wherever the page stands: on top of the page behind a link, in the picture WhatsApp shows, on My page, on the poster and on the set-up's name step. One part, `src/components/aangan/sign/` (`Sign`, `SignSquare` for Home's rows in run 2, `SignQuiet`); its looks in `src/lib/sign/look.ts`, its drawings in `art.ts`, its outline for pictures and paper in `paint.ts`.
- **Painted only from what the host typed:** the kind of work, the page's name, "by Priya" (first name), tower or clubhouse, one drawing. Never a flat, a surname, a number, a child, a photo of a person or a claim.
- **Five colours, one per kind, as the whole surface** (newer than the pale tints of section 2 wherever a sign stands): class `#4A22C4` · food `#A8480A` · service `#0B6B5C` · made at home `#A61E57` · event `#1D5FA8`. **Letters are white on all five** (contrast 9.1 · 5.8 · 6.4 · 7.1 · 6.5, AA for normal text). **Marigold `#FFB020` is only for lines and drawings** (3.2 to 5.0 on the five, enough for a drawing, not for text), never for a letter. A unit test holds both (`look.test.ts`).
- **A board, not a button.** Square lower corners, a cut lower edge like a shop's awning, a painted line inside the edge, no shadow, no press or hover, nothing on it can be tapped or focused. (The class violet is close to the button violet `#5B2EE0`; the shape is what tells them apart.)
- **Two pages of one kind differ:** the line inside the edge (solid, double, dashed, dotted) and the small rule under the name (four shapes) come from the page's id, 16 looks per colour. The id is known from the first screen of the set-up and never changes, so a rename keeps the board.
- **Drawings:** 24 brush drawings, one per category, with a fallback for every kind (`emblemFor`). Never a person.
- **The name never breaks inside a word** (A5): its size follows the longest word and the board's width (`signFit`), down to a floor; 60 characters stand on three or four lines.
- **A page that is paused, closed or not there** keeps a board without a kind's colour (`SignQuiet`, ink-2, no drawing).
- **Motion:** opened from outside, the board hangs in once (0.38 s, transform only); with reduced motion it stands still. It never waits for a script.
- **Styles load with the screen, never with a part that loads on tap:** a stylesheet inside an on-tap part adds a loader of 0.5 KB to the script every page carries (`HostJourney.tsx` imports `sign.css` for that reason).

## 1. Personality
**"A festive courtyard market, run by neighbours."** Vibrant and warm, never childish or loud.
- Colour lives in content: category tiles, illustrations, CTAs, progress. **Chrome stays neutral** (top bar, bottom nav = white/cream).
- Kids will look over a parent's shoulder, so it should delight them — but **accounts are 18+ only**. No kid-facing flows, no gamified screens aimed at children.
- Benchmark for hosts: WhatsApp, PhonePe, Meesho. Not Dribbble.

## 2. Tokens

### Colour (light; dark tokens defined but dark mode ships V1.1)
Only these exist (`src/app/globals.css`, mirrored in `src/design/tokens.ts`; a unit test keeps them the same).
| Token | Hex | Use |
|---|---|---|
| `bg` | `#FFF9F1` | The page, and sheets (warm cream) |
| `surface` | `#FFFFFF` | Cards, boxes you type in, second buttons |
| `ink` | `#1E1A2B` | Names, values, titles |
| `ink-2` (= `ink-3`) | `#55506A` | Quiet text. One grey for all of it |
| `line` | `#EADFD3` | The edge of a card; the line between rows |
| `field` | `#8D86A0` | The edge of anything you type in or tick (3.5:1: darker than a card on purpose) |
| `brand` | `#5B2EE0` | Only where you can press: main button, link, the tab you are on (Tulip **Violet**) |
| `brand-press` · `brand-tint` | `#4A22C4` · `#F0EBFF` | Pressed · a pale violet area |
| `lead` · `lead-sub` · `lead-ink` | `#43209F` · `#DDD3FF` · `#3A1A9E` | The one lead card of a screen, its second line, violet words on a tint |
| `marigold` · `wait` · `warn-ink` | `#FFB020` · `#FFF0D2` · `#7A3B00` | Only "waits for you" (and the line in the logo, the bunting) |
| `success` · `success-tint` | `#0F6E3C` · `#E1F4E8` | Paid, present, done |
| `danger` · `danger-tint` | `#A81F27` · `#FDE8E8` | Absent, overdue, delete |
| `whatsapp` · `whatsapp-tint` | `#13804A` · `#E3F4EA` | Only what opens WhatsApp |
| `chip-neutral` · `sand` | `#EADFD3` · `#F5EEE6` | A plain tag · a larger quiet area, loading shapes |

A state is never only a colour: it always has a word or an icon too.

**Category colours** (tile tint / ink on tint — all ink ≥ 4.5:1 on tint):
| Category | Tint | Ink | Icon |
|---|---|---|---|
| Learn & Play | `#F0EBFF` | `#4A22C4` | `palette` |
| Food | `#FFF0D4` | `#9A4A00` | `cooking-pot` |
| Services | `#DDF5EE` | `#0B6B5C` | `scissors` |
| Made at home | `#FFE3EC` | `#A61E57` | `gift` |
| Events | `#E1F0FF` | `#1D5FA8` | `party-popper` |

**A card is a drawn edge, not a shadow** (`shadow-card` = a 1.5 px line inside). The one soft warm shadow (`shadow-lead`, `shadow-sheet`) is for the lead card and for sheets.

### Type
- UI: **Mukta** (Latin + Devanagari, one family, self-hosted, subset). Display: **Baloo 2** for H1, hero and big numbers only (also has Devanagari). *Deliberate exception to "one family" — a rounded display face carries the festive feel; body stays plain.*
- Scale (px / line-height / weight): Display 26/31/700 (the lead line, one hero number) · H1 21/26/700 (screen title; H2 beside a back arrow) · H2 18/23/700 · Body 17/24/400 · Body-strong 17/24/600 · Small 15/21 · Micro 13/17 (**only** the names in the bottom bar). Nothing smaller than 15 anywhere else. No uppercase labels.
- Value > label: `₹1,500` in Display/H2, `per month` in Small `ink-3`. Never "Price:".

### Space, shape, touch
- 4-pt grid. Screen margin 16. Card padding 16. Section gap 24.
- Radius: **8** tags/inputs · **14** cards and buttons · **24** sheets · 999 pills and chips. Nothing else.
- Tap targets ≥ 44×44; chips 46; boxes you type in 52; main buttons 52, full width, sentence case. Bottom safe-area padding `env(safe-area-inset-bottom)`.
- **One lead card per screen**, for the thing to do now. Everything else is quieter.
- **A list stands on the page, on lines** (`.lines`), its words aligned with the page's edge. A card is for one thing that belongs together, not for every row.
- **An arrow stands only where a tap opens a screen.** A button that marks something shows an empty box first and a tick after (`MarkBox`): "Collected" alone reads as if it had happened.
- **A title is said once:** in the top bar on a screen with a back arrow, else on the page. It is the page's one `h1`.

### Motion (CSS only, `globals.css`; no motion library on any production screen)
| What | How | Time |
|---|---|---|
| Press, anything you can tap (`.pressable`) | Down to 97%, at the touch, not at the release | 120 ms |
| Sheet | Up from the bottom and back, on the drawer curve | 300 in, 220 out |
| Another tab | A fade | 120 ms |
| A card or a row → its page | The name travels from the row to the title (View Transitions, where the browser has them). Not on Back | 220 ms |
| A tick after something is done (`.tick-in`) | Grows in once, with a ring | 400 ms, once |
| First cards of a feed (`.stagger-in`) | Fade and 8 px, 30 ms apart, the first 6 | 220 ms |
| A screen with a button bar pinned to the bottom edge (`.step-fade`) | Fade only, no rise: while a parent moves, the bar would be pinned to the parent and stand in the wrong place (R5a, test R5-46) | 220 ms |
| Two states in one place (`.swap-in`), a check in a chip (`.chip-pop`) | A fade | 160 ms |
| **Mark attendance** | **Only the press.** It is used every day, often with one hand | – |

Only `transform` and `opacity`. Nothing starts slowly (no ease-in): `--ease-out`, `--ease-in-out`, `--ease-drawer`. Hover only behind `(hover: hover) and (pointer: fine)`. **Reduce motion = fades only**, no travel, no scale. Loading shapes stand still then.
**Value > label:** `.num-value` = Baloo 2 + tabular figures; its label is Small. A category tint never stands in for a status. Unread dot = brand. EmptyState in a category: `className="empty-cat-<key>"`. Every `text-*` class in `src/` has a rule behind it.

### Performance budget
**Performance budget (adopted by Aditya, 13 Dec 2026, S9d Q1):** measured the S7/S9 way (Pixel 5 profile, gzip). (1) **First load** (until idle, before any tap) **≤ 170 KB gz per route.** (2) **Each on-tap chunk ≤ 30 KB gz**, and what it opens is **usable in < 300 ms** on throttled 4G (Pixel 5, Fast 4G + 4× CPU). (3) **Soft target ≤ 155 KB first load for Mark attendance and host Today**, so the daily host screens keep room. Check with `node scripts/perf/bundle-report.mjs` (flags all three) and `S9d-4` (the < 300 ms open). On 13 Dec: Mark attendance 160.4 KB, host Today 156.0 KB (both above the soft target, under the hard rule); Mark attendance after first tap 170.4 KB is now read as 160.4 first load + ~10 KB on tap, inside the rule. **After R2a (25 Dec 2026):** Mark attendance 161.0, host Today 159.8, Students 158.3 (each has a limit of its own in PLAN.md §15). **After R2b part 1:** Fees 160.5, host Today 159.9, Students 158.6, batch screen 158.9, Mark attendance 161.0. **One exception, recorded in R5a (31 Dec 2026, Aditya's answer Q4):** "Turn on" in Extra tools takes about 0.5 s to the tool's first step instead of 0.3 (middle of 11: 0.49 for the waitlist, 0.54 for a second class). It saves, then opens: two trips to the server, which alone cost 0.3 s on this network. Everything in one trip took 0.41 s and could lose "Undo". The switch itself moves with the tap, and a host turns a tool on once. **How a sheet opens fast:** `onTap()` in `src/lib/on-tap.tsx`, not `next/dynamic`, whose placeholder makes React wait 0.3 s before it shows the sheet; the code loads when the finger goes down.

**How speed is measured (S10e, Aditya, 16 Dec 2026, Q3).**
- **Hard rule = the KB budget.** `node scripts/perf/bundle-report.mjs` decides: first load ≤ 170 KB gz per route, each on-tap chunk ≤ 30 KB gz, Mark attendance must not grow. A route over it does not merge.
- **CI millisecond checks are warnings only, forever** (S9d-2, S9d-4 and the like). CI machines are too noisy to fail a merge on a few ms; they flag a trend, nothing more.
- **Real speed = Vercel Speed Insights, p75, on Production.** Read once at the pre-launch audit (and when Aditya asks), not per segment.
- **Touched on-tap screens are timed locally** (Pixel 5, Fast 4G + 4× CPU) and the numbers go in the end-of-segment report.
- **No endless waits (S10e Part C1).** After 8 s with no answer, a page shows "Taking longer than usual." + **Try again** (re-opens the page), and a resident action shows the same line as a toast whose Try again reloads the screen. It never sends the action twice. Offline keeps the screen's own offline message.

## 3. Components (shadcn/ui base, restyled with tokens)
Button (primary / secondary / ghost / whatsapp-green `#13804A` (white text 5:1; brand #25D366 fails AA with white)) · Chip (pill, 46 high; on = solid violet, white words, a check) · ChoiceCard (icon tile + title + 1-line example, for onboarding) · ListingCard · CategoryTile · StatTile (value big, label small) · ProgressSteps (starts with step 1 ticked) · BottomSheet (Vaul) · Toast (Sonner) · EmptyState (icon + headline + 2–3 tips + 1 CTA) · FactChip (neutral grey, factual text only) · LangToggle (one small button, top right: "हिं A+" in English, "En A+" in Hindi. It opens one sheet with the language and the text size; the page behind changes at once, the sheet stays open until Done) · OTPInput (6 boxes, autofill `one-time-code`) · TowerPicker (block A/B, then number grid) · StickyCTA (price + specific action + reassurance line).

**New in R1:** `DateField` (a date in letters, "Thu, 24 Dec", on top of the phone's own date picker: never dd/mm or mm/dd, with limits; the picker opens on one tap) · `MarkBox` · `PlainScreen` (one shape for "No internet", "This didn't open", "This page isn't here": icon, one sentence, one button) · `ModePill` (one tap to the other side; it names the side it takes you to) · `PageSkeleton` · `Toran` (the bunting, only on Home and Welcome).

**New in R2a (a host's screens):**
- **Lead card** (`today/Lead.tsx`): one violet card per screen, with the one thing to do now and one white button. Words on it are white or `lead-sub`; a heading needs `text-white`, because h1 to h3 are ink by default.
- **Lists on lines, not in cards** (`ListRow`, `EditList`): an icon, a name, one fact, a thin line below. An arrow stands only where a tap opens another screen. `whole` keeps a fact from being cut (times, prices).
- **`DoorSwitch`**: two or three screens side by side ("Parents · Today's menu" on Message). Plain links, so it costs no script. Fees has page chips instead since R2b.
- **`QuickSheet`**: a sheet that is already in the page (the browser's own dialog), for lists of links such as the day and the batch in Mark attendance. It opens at once. Forms and drags keep `BottomSheet`.
- **Order row**: name, flat, what, one button on the right (**Collected**). A tap on the name opens the rest in place (Ready, how it was paid, Delete).
- **A dot never starts a line and a number never breaks from its word**: separators are written with a hard space before the dot; times, prices and flats don't wrap inside.
- **Two columns of names** in Mark attendance up to 12 children; one column from 13, or when a name is longer than 9 letters.

**New in R2b (money and one student):**
- **The paying row** (`fees/FeesBoard.tsx`, `PayButtons`): name and facts on the left, one tinted button on the right. A tap turns the button into **UPI · Cash** in the same place (`pay-in`, 180 ms), so nothing jumps. The amount is the one dark word in the facts line.
- **Undo toast**: 6 seconds, at the top, above every sheet. A tap on it never closes the sheet below.
- **Page chips** on Fees: "All" first, then the pages in the order of the list. The page's name stands in a heading only when more than one page is shown.
- **`StudentCard`**: one sheet for one student, on tap. White boxes in this order: fee, other open months, this month's attendance, parent, actions on lines. Only one violet button. Edit, Move and Remove open in its place, never on top of it.
- **WhatsApp + Copy** (`AskButtons`, `CopyIcon`): the green button with a square Copy button beside it, 52 high. Outlined while "Yes, received" is the main thing to do.
- **One after another** (`RemindSheet`): one parent, the text, "Open WhatsApp, then next", Skip, Copy. It says "opened", never "sent".
- **Money words**: "received" and "to come", in one line under the month, with one bar.

**New in R2b part 2 (a change and its message in one step):**
- **`PickChips`**: one row of choices, plain radio buttons, so it works before the code has loaded. `scroll` for names and dates (the row moves sideways, the chosen one stays in sight), wrapped for times and kinds. A last chip can open a date box.
- **The tell bar** (`message/TellForm.tsx`): one button above the host bar that says what happens and to how many ("Save and tell 12 parents"), with "3 on Aangan · 9 on WhatsApp" under it. Never "everybody gets an alert". While it works it says "Saving…" and can't be tapped twice.
- **"Parents get this"**: the ready message on a tinted card, the link **Change the words** under it. The text follows every choice above it until the host types in it.
- **Sent screen**: a green tick and one sentence, the message, WhatsApp + Copy, then one line per parent who isn't on Aangan. "Opened", never "sent on WhatsApp".
- **"From Mon, 28 Dec"**: stands in bold beside a weekly time that hasn't started, everywhere until that Monday.
- **`PageLink`**: a link that changes the page in use loads the screen anew. An in-app link to the same address changed the page but not the screen.

**The parent's side (R3b).** Parts in `src/components/aangan/day/`:
- **The child's day** (`ChildDay`): one violet card, one line per child: when, who, class · page · host, and one button, "Can't come?". A cancelled class says so once, with its icon, and has no button. More than one class: "2 more today". Nothing today: one quiet line, "Next: Art · Mon, 5:30 PM". Nobody linked: nothing at all, no empty box. Drawn on the server, so it never pushes the page down.
- **"Can't come?"** (`CantComeSheet`): Running late · Absent today · On leave, always in this order. After a tap the same sheet says what was sent, with why, WhatsApp and take back. It offers only what is still true at that minute.
- **A fee that is due** (`FeeRows`): month and amount, then child · class · page, and "Pay". Home shows two and leads to the rest, My classes keeps four open, Updates folds none.
- **The pay sheet**: "Pay ₹1,500 to Meera", the UPI button, the ID to copy, "I've paid". It never says "paid" for the host.
- **A question about a class** stands on Home as one line in the waiting colour and names nobody. The question itself is on My classes, one at a time: "1 of 2".
- **Updates**: "For you to do", then "News", then "Present" with one line per day. Only "present" is ever folded.
- **A dot never starts a line**: "₹1,500" and its "·" are kept together with a no-break space in the message.

**Becoming a host (R4a).** Parts in `src/components/aangan/onboarding/`:
- **`SetupSteps`**: "Step 3 of 8" in words above one bar per step. The total is the person's own: no step they skip is counted.
- **`PageSoFar`**: one white card on top from step 2 on: icon, page name, facts. It keeps its height, so nothing moves while someone types. A line never begins with a dot (`Dotted`).
- **The example page** (step 1): small, marked "Example", with labels in place of facts ("Your photos", "Your price"). Never a name, number or rating.
- **`SetupFoot`**: one violet button on solid white, "Later" as a link under it. While something is missing the button is grey, can still be tapped, and names the first missing thing above itself ("Add the fee"). The box itself goes red and the message leaves as soon as it is right.
- **"Host states"**: one line per question, Yes and No side by side, none chosen beforehand.
- **`PhotoSending`**: "Sending photo 1 of 2…". A photo that fails stays on the phone with **Try again**. No bar that pretends to move.
- **My page before it is live**: one violet card with the state in one sentence and one button, then "What's left" on lines, then "Being checked" with an eye, no arrow, nothing to tap.
- **Aditya's note** (`ReadyNote`): white card with a violet edge, his words, "Write to me", and **Go live** right under it. After the tap: a green-edged card, "You're live!", WhatsApp and Copy. Nothing else asks in that visit.

**One question per visit (`src/lib/prompts/queue.ts`, PLAN.md §12).** Alerts, "put Aangan on your home screen" and Face ID share one place in line. At most one asks per visit (30 minutes without a tap ends a visit). "Not now" rests it for 30 days (Face ID 60); the second "Not now" is the last. The install card waits for the third day. Consent, "Is that you?", updated terms, safety, a cancelled class and an unsent mark never stand in this line.

## 4. Navigation
- **Resident** bottom nav (3, R3b): Home · My classes · Profile. The screen's title reads "My orders" for someone who has only a tiffin plan; the tab keeps its name. **Saved** is a chip beside the greeting on Home (`chip-saved`); `/saved` lights Home.
- **Host** bottom nav (4, R2a): Today · Students (Orders, Jobs or People) · My page · More. The second word fits the host's work; `src/lib/host/work.ts` decides it.
- **Wide screens (R4b part 2), from 1024 px:** the same tabs in a rail on the left, the app's sign above them, the page beside it, together at most 82 rem and in the middle. One style file, `src/app/wide.css`; below 1024 px and on paper nothing of it applies. Only where the bar is (`nav.pb-nav`): a page from WhatsApp, sign-in and the first set-up stay one column in the middle. Two columns: Today (classes and the three actions left, waiting and fees right), My page, Students (list and open student, `?s=` in the address). Fees is a table, Home three cards in a row (two with Bigger text), Mark attendance several names in a row. Everything else is one readable column. A sheet becomes a window in the middle with a ✕. Rows answer to a mouse with a light tint. New screens: write them for the phone, look at them at 1280 px, and add to `wide.css` only if a line gets too long.
- The tab you are on: its icon in a tinted pill with a bolder stroke, its name in violet. The icon never changes shape.
- One account can be both. The **pill in the top bar** switches in one tap and names the other side ("Resident", "Host"). Profile keeps its switch. Last mode remembered.
- **Host bar always visible (S10d, replaces S7d X11).** The four-tab bar shows on every host screen, task screens included. It slides away only while the phone keyboard is open (a text field has focus or the visual viewport shrinks), and comes back 0.3 s after. Pinned Save / Mark / Add bars sit just above it with `.above-host-nav`; toasts lift by the bar height too.
- **Two-taps rule (S10d).** A host's weekly work (mark attendance, see students, edit a class, extra class, trial Enrol) is ≤ 2 taps from Today; monthly ≤ 3; dangerous actions (close page, remove student) stay deeper. Context links sit at the **top** of a screen, never as changing tabs.
- **Your classes (S10d; moved to the Students tab in R2a).** Was under the 3 tiles on host Today: one card per batch across every page, sorted by next class (ties: name), title leads with the time ("7–8:30 AM · Chess"); page name only when the host has 2+ pages. Actions: Students · Edit · Extra class. First 5 shown, the rest behind **See more**.
- **See more (S10d).** One shared `SeeMore` component (native `<details>`, chevron turns): one short line per item, detail behind it. Use it on every screen we touch instead of long copy.
- **Host / Resident pill (S10d, changed in R1).** On Today, My page and More for every host, and on Home, Saved, My classes and Profile for a resident who hosts. It names where the tap takes you, and takes you there: no stop at Profile.
- Top bar: back, title, the small language button. A line appears under it only once something has scrolled beneath. No logo in nav bars. Guests on Home also get a small **Sign in** button just before LangToggle (S3c).
- Profile shows an **Admin console** row only to accounts with the admin role (server-checked; `/admin` stays a 404 for everyone else and still asks for the authenticator code).

## 5. Onboarding — the flows

### 5.0 Entry rules (R3a, 26 Dec 2026)
- **No questions before the first page.** Any address opens at once, in English on a first visit. `/language`, `/welcome`, `/onboarding` and `/onboarding/resident` open Home; the answers people gave there before stay in their account.
- **"हिंदी में देखें"** (`HindiOffer`) stands under the title of Home on a first visit, and on sign-in and the links a host sends (join, claim, tiffin, waitlist). One tap, the same screen in Hindi. It goes away as soon as a language is chosen, English too.
- Arrived from a **claim link** (concierge-built page) → "Priya, we drafted your page from your flyer — check it" → straight to host review. No role question.
- Sign-in is asked only when an action needs it (join, pay, order, save, publish). The host set-up keeps **Skip** (top right) → Home.
- **An iPhone draws a page before its code has arrived** only when the page holds a picture larger than 32 px. The root layout therefore holds one invisible 40 px drawing. Don't remove it: without it, sign-in and every host's page stay white on a slow connection (test R3a-12).

### 5.1 to 5.3 Gone with R3a
Welcome cards (S-01), "What brings you here?" (S-02) and the resident's three questions (S-03). What replaced them: the listings themselves, "Run something from home?" (`HostRow`; since 31 Dec 2026 one full-width strip on light violet, `brand-tint`, below the last listing and above "Need help?", on phone and laptop, never between the cards), the chips and filters, and the optional tower on the name screen.

### 5.4 Becoming a host (R4a, 27 Dec 2026): build first, sign in to save
One question per screen, "Step X of Y", the page growing on top. 8 steps, food 9. Taps for a class host, counted by test R4a-20: 27.
1. **What do you run?** Class or coaching · Home food · Service · Made at home (Event only while Events are On), one example line each, and under them a small example page. A tap opens the sorts for that kind, with "Other":
   - Class: Dance, Art & craft, Music, Tuition, Phonics, Abacus, Chess, Yoga & fitness, Coding, Languages, Public speaking
   - Food: Tiffin, Cakes & bakes, Snacks, Festive sweets, Pickles & preserves, Healthy meals
   - Service: Tailoring & alterations, Mehendi, Beauty & grooming, Pet sitting, 1:1 tutoring
   - Made at home: Candles, Jewellery, Crafts & decor, Plants, Gifts
   - Event: Playdate, Workshop, Birthday activity, Competition, Movie or story time
2. **Name and place**: the name is filled in ("Dance class"; with the host's first name once they are signed in). "You can change it later" (F2: My page → the pencil on the sign). **Her sign paints itself above the name box while she types** (F2), in her kind's colour with her tower. Tower or clubhouse; a confirmed flat shows only "At my home (Tower B2)" and the clubhouse. Who it's for, only where no batch says it.
3. **Your first batch / item / service**: the few things a neighbour asks first. One is enough; the rest is in Students, Menu or My page.
4. **Photos of the space**: 2 to 6. "No children in photos. Not even from the back." They stay on the phone until sign-in. "Later" is allowed.
5. **Host states**: seven lines, four for food, services and made at home. Answered by hand.
6. **Sign in to save** (5.5): mobile, code, then name and ticks on one screen. The page is saved in the same step.
7. **Confirm your flat**: the tower from step 2 is filled in. "Later" is allowed.
   *Food only, then:* **Food safety**: the FSSAI number (guide one tap away) and the six lines of the Food Seller Declaration.
8. **Check and send**: the page as neighbours will see it, a few lines about you, the Host Agreement in short with its tick, **Send for checking**. Then "Sent for checking", what happens next, and one useful thing to do meanwhile.

**What stays on the phone** (`src/lib/onboarding/`): before sign-in the kind, name, tower, first batch or item and answers (`draft.ts`), until the account has them; the photos (`photos.ts`) and what was typed on the last screens (`words.ts`: about you, when, FSSAI number) until they are sent, 7 days at most, and gone at sign-out. Never the flat number or the paper.

### 5.5 Sign-in + consent (shared)
One screen (R3a), in this order:
1. **Mobile number**, the box itself, +91 fixed → **Send code by SMS** → 6-digit code on the same screen (6 boxes, `autocomplete="one-time-code"` so Android/iPhone fill it from the SMS) → "Resend in 30 s". First, because a host needs the number to reach the parent.
2. **Continue with Google**
3. **Continue with email** → 6-digit code by email (code, not a link)

**What this phone used last comes first:** Face ID on a phone that has it, Google on a phone that signed in with Google (cookie `ah_go`, 400 days, one fixed value; any other way in ends it). Two groups are parted by a thin "or".
No passwords anywhere.
Then **one screen** (R3a): "What should neighbours call you?" (first + last name) · **Your tower · optional**, "So pages from your tower come first." · **Before you start**, the consent part — account-level only: "I am 18 or older" (required) + "I accept the Terms of Use and Privacy Notice" (required, links to both) + "Send me alerts about my classes and orders" (optional, default **off**). Each decision logged with timestamp, purpose and wording version. "Read in Hindi" link. *Class photos and batch-mate visibility are **not** asked at sign-up: per the Legal Pack they belong on the add-a-child screens (Screens D and E, built in S10), default off.* (Corrected 25 Nov 2026.)
After the first successful sign-in on a phone that supports it: **"Use fingerprint or face next time?"** [Yes, turn on] [Not now] → passkey. Next visit shows "Sign in with fingerprint" first.
Stay signed in for 12 months on that phone.
Google users are then asked for a mobile number (hosts: required and verified by SMS, because parents contact them on WhatsApp; residents: optional).

### 5.6 Accessibility switches (Profile)
- **Bigger text** toggle: scales the whole type ramp by 1.2 (body 16 → 19 px). Layouts must hold at both sizes and in Hindi. A pair with a slash ("सकता/सकती", "का/की") stays on one line: in a child's consent sentence, draw the text with `<KeepPairs>` (S-AUDIT clean-up, 24 Dec 2026). Never add an invisible character to the message file for this.
- **Need help? WhatsApp Aditya** button on every home screen (resident Home and host Today) and in Profile: opens WhatsApp to the Aangan number with "Hi Aditya, I need help with: " pre-filled.

## 6. Key screens
| ID | Screen | Must have |
|---|---|---|
| S-07 | **Host Today** (R2a) | One line "Namaste, Priya · Fri, 25 Dec" → **lead card**: the class now or next, its parents' notes, **Mark attendance** → two tiles, **Fees** (how many not paid) and **Message** → **Waiting for you** (warm cards: trials, "Neha says paid", photos) → **Later today** on lines, each class with its own Mark → not marked yesterday, another day → next days → one question per visit → help. Still exactly three big actions. A new host sees one next step instead. |
| S-08 | **Resident Home** | (S9c) Greeting line → **one** search ("Search dance, tiffin, tuition, tailoring…", mic button where supported, keyboard Search key submits) → "Showing …" line naming what the feed shows → one row of compact chips (≥ 44 px) Learn & Play · Food · Services & Made at home, which moves sideways on a phone (R3a: wrapped, it pushed the first page off the first screen) → feed of compact ListingCards. No results → "Didn't find it? Tell neighbours who host what you're looking for" + one send button (the demand box, with "Please don't add children's names or flat numbers."). |
| S-09 | **Listing page** | **F2: the page's sign on top (kind, name as the one heading, "by Meera · Tower B2", drawing), her photos directly under it, its cut edge hanging over them; no photo, no band and no "No photo yet". Save and Share stand in the top bar row; stars, "On Aangan since", batches and everything below are unchanged.** (R3a) The first screen of a 320 px phone answers who, ages, days, price with its unit, tower and seats. Photos as a band of about a fifth of the screen with a "1 / 6" pill; a tap opens them full size (`PhotoViewer`, Back closes it) → name + Save → "4.6 ★ from 12 parents" (nothing below 5) → sign, kind, "by Meera", **tower**, society → facts ("On Aangan since … · … classes held") → batches as rows on hairlines: name and ages, price; days and time, seats left or Full. From five batches on: three, then "2 more batches" → events, menu or services → About → "Host states: …" → Share → Terms, Privacy, Complaints, Host Agreement, Report. The bar at the bottom, on solid white: **Book free trial** with day and time under it, and **WhatsApp** beside it, sign and word. Under them one line: "Free trial · no payment now", or "You pay the host directly". A visitor also reads "Only neighbours who sign in can see the host's number." |
| S-09a | **Trial sheet** (S10) | (R3a) Opens for everybody, before any sign-in, in under 0.3 s on the slow test phone (`onTap`). Bottom sheet from the listing CTA: class chips → day chips (next 3 open days in 14; the first is chosen) → "For you" (adult class) or a saved child / "Another child" + first name + age band (warning, not a block, if outside the class's band) → consent box (`child-1`, names the child and the host) → **Request trial**. A visitor signs in after **Request trial**; the violet box on every sign-in screen says "Trial at {page}", day, time and batch, never the child's name, and **Cancel** erases it. With a request waiting the last button is "Agree and send request", and it goes out without another tap for 30 minutes; later the sheet is filled in and the tick is empty. Sent → "Request sent", what was asked for, one alerts card with an example, "What happens now?". The day is gone → it says so and names the next free day, and nothing is sent by itself. Offline → "Not sent" + Retry. |
| S-09b | **Trial requests** `/host/trials` (S10) | Reached from Today › Waiting for you, "Trial requests (N)" (right below the three big actions since R2a, only while something waits; never a 4th tile). Rows: "Riya · 5–7 yrs", "Parent: Neha", class · day · time; Accept / Decline; after the class: "Enrol Riya?" Enrol / Not this time (Enrol anyway when full). Never the parent's phone, flat or surname. |
| S-07f | **Food Today** (S11a, R2a) | Lead card **To make**: count and dish, tiffins and how many are off, **Add order**. Tiles **Payments** and **Message**. Today's orders below, each with **Collected**. "Your food page isn't live yet" stands when true. With classes too: both on one Today. |
| S-07h | **Food extras** (S11a Part F) | Public food page: under "Menu", Follow (outlined, bell) / "Following · Unfollow" + one line on what an alert is; a tinted banner "Christmas menu · order by 22 Dec, 6 PM" (or "Orders closed" in red); drop items carry the drop name. Empty menu on a live page: "Menu coming soon". Seller: Your page rows "Special menu" (live pages) and "Tiffin list"; drop screen = name, order-by date + time, end date, item checkboxes, Save → Publish and tell followers → End it now, then the follower count card + "Tell followers". Tiffin roster = Plans · Subscribers (Invite link, Last tiffin on) · Coming up (skips / pauses, Cancel) · Add a skip or pause; forms in `<details>`. Prep list (Today and the day screen) adds "Tiffin · Lunch tiffin  N" with "1 off" underneath. Payments adds "Tiffin payments" rows like unpaid orders. Resident: My classes › Your tiffin card (plan, upcoming notices, skip/pause form, then "Also tell on WhatsApp"); Profile › Kitchens you follow. Server-rendered forms, no new client JS. |
| S-07g | **Menu card** (S11a) | Resident: one row per item — name, **₹250 · 500 g** (value big, unit small), Veg (green square) / Contains egg (amber) mark, allergens in plain words always visible ("Contains: Milk, Egg"), "Keeps: …" or "Made fresh", "8 left today" / "Sold out". Above the menu: chip "FSSAI reg. no. on file · 12345678901234" (fact only). Sticky CTA "Order on WhatsApp" → bottom sheet: steppers, pickup, your flat, total, Send / Copy; "Custom order" and "Order again" are links in the sheet. Seller: same row + On/Off switch + Edit. |
| S-07k | **Service / made Today** (S11b, R2a) | Lead card with today's jobs or orders and **Add job** / **Add order**. Tiles **Payments** and **Share my page**. Then today and the next ones, with dates. Payments (R2b: in Fees and payments) = unpaid of 30 days; Mark paid → UPI / Cash; behind the name: WhatsApp, Copy, Paid another way. Share my page = one ready line, Copy or WhatsApp. |
| S-07l | **Catalogue** (S11b) | Host list: one card per item (name, **₹450 · per blouse**, note, "3 in stock" / "Sold out" / "Made to order · ready in 5 days", On/Off, Edit); Where card (services: At my home (Tower A3) / I come to your home); Away row. Item form: name, price, per-what, note; made adds Stock (N in stock **or** Made to order + days) and one optional page photo. Public: same row read-only, Where chips (tower only), "Away until 2 Jan" banner, or "Ask {host} on WhatsApp" when there are no items. |
| S-07m | **Families list** (in Extra tools "Families and offers") `/host/families` (S13b run 2) | Jump chips with real counts, then four groups; one card per family: child · class, parent, number, **Message** (WhatsApp green) with "Add a tag" beside it. Tags open in place as four 44 px pills; closed, the set ones show as neutral chips. A line under Asked and Waiting says when the number will show. No tower, levels, attendance or fees. |
| S-07s | **Extra tools** `/host/more/tools` (R4b) | One quiet sentence, "Free, like everything here. Turn on only what you need." Then one row per tool: icon in a tinted circle, name, one line of at most eight words, and on the right a small tinted **Turn on**; once On, a switch, and the line becomes a link to where the tool lives ("On the batch"). **New** (tinted pill, `NewTag`) beside the name and at the tool's own place until it was opened once. Off says "Off. Nothing is deleted." with Undo. Never a padlock, never "unlock", "upgrade", "advanced" |
| S-07t | **Offer of a tool** `ToolCard` (R4b) | The slim question card (`AskCard`) at the place of the job: the reason as the title, from the host's own records ("Beginners is full. Keep a waitlist?"), one line what it does, then **Turn on · Not now · Don't remind me** in one row that starts under the icon. Its code (4 KB, with the sheet) loads only when there is a reason |
| S-07u | **Regular reminder** `ReminderSheet` (R4b) | A small sheet on Today: icon, the reason, one line, **Turn on** over the full width, then Not now · Don't remind me, and "See all extra tools". Only after a finished job. Closing it is no answer: it rests 15 days all the same |
| S-07n | **Offer text** `/host/campaigns` (S13b run 2) | Who (two pills with counts) → message → discount line → "What they get" preview → **Copy message** → the rule line → one row per family with **Share**. "Opened" on a shared family lives only on that screen. |
| S-07o | **Your events** `/host/events`, `/new`, `/[id]`, `/[id]/edit` (S13d1) | List: one card per event, date first, people coming big. Form: kind chips → name → what to expect → date → times → who → place → seats and price → photo; "Last day" shows only for a camp, ages only when children can come (CSS only). One event: three facts, message box with Copy, then one row per family with a green **WhatsApp**. Cancel is a folded red row with a question. |
| S-09e | **Event** `/event/[id]` (S13d1) | Photo if any, kind chip, name, when, where, who, price, seats. Two selects (Adults, Children) → the line on what the host will see → **Going**; **Interested** below as an outline button. After Going: a green "You're going" card with Change and Cancel. |
| S-07p | **Ask for the clubhouse** `/host/events/clubhouse` (S13d2) | Five plain fields (what for, date, from / until side by side, about how many) → Message with an English / हिंदी pair and one editable box → amber line when a "___" is left → the fixed "This is a request, not a booking" on a warm card → **Share to WhatsApp** and **Copy message**. A changed field changes only its own line, so what she typed in the box stays. |
| S-07q | **Results** `/host/events/[id]/results` (S13d2) | One white card, a row per child: name bold, "Neha · Tower A4" small, a plain phone picker beside it (under it at 320 px). Then **Everyone took part** (outline, greyed when nothing is empty) and one full-width **Save**. After saving: one row per family with a green WhatsApp button. No colours, medals or order by place. |
| S-09i | **Enter your child** on `/event/[id]` (S13d2) | A white card under "You're going". Saved children as chips, "Another child" opens the name field (CSS only) → the `child-4` box, unticked → **Enter**. An error stands on top of the form it is about. Each entry: name, result, "See the certificate", then Take back as a red text link with one question. |
| S-09j | **Certificate** `/event/certificate/[entry]` (S13d2) | One white card with Home's bunting on top (R4b part 2), everything centred: "Certificate" in brand, the child's name largest, result, event, date, "Recorded by…", Tulip Violet. No seal, medal, signature or photo. Hindi puts the event before the result. The saved picture is 1600 × 1200, drawn with the poster's fonts and code; long names wrap and the gaps close up, nothing is cut. |
| S-09f | **This week** on `/activities` (S13f) | One white card, h2. Day names small and grey (Today, Tomorrow, then "Fri, 25 Dec"); one line per fact: start time bold on the left, "Class · Child" on the right, then a chip: Extra / 2nd class (tint), Cancelled / On leave / Absent (warm). Cancelled is crossed out, never hidden. 5 lines, then a plain "See all (7)". Each line opens where it comes from. No browser code. Hidden when it would only repeat one card. |
| S-09h | **Cancelled trial** (S13g1) | Same trial card: warm crossed-calendar icon, "The class that day is cancelled", no address or note, then one text link "Ask for another day" (only while the page is live and offers trials). Closed later: grey icon, "This trial was cancelled", no child's name. Host Message: one grey line above the step, never a button. |
| S-ADM-H | **Hosts** `/admin/hosts` (S13g1) | Table, flagged pages first, then by name. "Why call" holds neutral grey chips, all the same colour: a fact, not a mark. One WhatsApp button per row. At 320 px each row becomes a card with labels. |
| S-ADM-G | **Complaints** `/admin/grievances` (S13g2) | Four links with counts above the table (To do is the default), one plain picker for the kind. Each complaint is its row (with the reply the person sees) and, under it, a **separate tinted row with a lock**: "Only you see this. The person doesn't." Newest 2 notes, older ones folded. The two boxes never share a row, a label or a button colour. |
| S-ADM-I | **Ideas and kits** `/admin/ideas` (S13g2) | "New idea or kit", folded: one grouped picker "What is it?" + a title → the editor. Publish on an unfinished one opens the editor with one line saying what is missing. Delete stands at the very bottom, asks once, and only on a draft. |
| S-ADM-F | **FSSAI guide** `/admin/guide` (S13g2) | 6 steps and 2 facts, English and Hindi side by side (one under the other at 320 px), "Checked on", one Save. A failed save keeps everything typed. |
| S-ADM-R | **RWA page** `/admin/rwa` (S13g2 run 2) | One white card that is also the printed page: month as the title, then three short lists (live pages by type, when classes usually run, classes held), number bold on the right, "Too few to show" in grey, the "Totals only…" line at the bottom. Above it one line and **Print** (the browser's own window). On paper only the card is left: one A4 page, no menu, no shadow, normal text size. Fewer than 5 hosts: one sentence instead of the lists. No chart, no comparison with another month. |
| S-09g | **Asking chips** (S13f) | "Dance · 5 neighbours asked"; a second, lighter line "3 or more from Tower B2" when there is one, and the chip then has card corners. |
| S-07m | **Request sheet** (S11b) | Sticky CTA "Request on WhatsApp" (services) / "Order on WhatsApp" (made) → bottom sheet (own chunk, loads on press): steppers per item (sold-out items left out, steppers capped at stock), preferred date (services), Where chips if she offers both, your flat, a note, total on the button → Open WhatsApp / Copy. "Aangan doesn't keep this" line. While Away: the CTA is a disabled grey button with the date. |
| S-07a | **Extra class** `/host/today/extra` (S10b, R2b) | One screen: batch chips when there are several → "Which day?" in one row, the next free day chosen, then "Or a later date" → time, two selects with the usual time → "Parents get this" → **Save and tell 12 parents** → a quiet "Add {day} every week instead". Refusals stand above the button ("Sun, 13 Dec already has this class."), and nothing is lost. Elsewhere the date reads "Extra class" (chip on Today, line on Mark attendance) and "Extra class · Sun, 13 Dec, 5–6 PM" for parents. **"Second class, or a few students" On (S13c, R4b):** "Who is it for?" (Whole batch · Chosen students, with a tick list), days with a class read "Sat, 26 Dec · 2nd class" with one line saying what that means, and the time starts right after that day's last class. |
| S-07b2 | **Change time** `/host/batches/[id]/time` (R2b) | "Now: Mon, Wed · 5–6 PM" → **Only this day · Every week** → the next 3 days as chips, the first chosen, "Another day" → start times around the usual one, "Other time" → "Parents get this" → **Save and tell** → Coming up, each with Remove. |
| S-07n | **This month** (S13a; "How it's going" until R1) | Reached from a card on My page (live pages) and a row in More; never a tile on Today. Page name, one line "{month}, from what you've logged on Aangan. Only you see these numbers." Up to **4 insight cards**: big number (or "3 of 4") on top, one plain sentence under it, one small grey compare line ("8 on 1 Dec", "Nov: 5", "of ₹4,800 due"). Under 5 → a count, never a %; no charts. No records → EmptyState "Your numbers show up after your first week." 1st–7th of a month: a tinted **summary card** first ("Your November summary", the lines, Copy · WhatsApp, Download Excel). Then one **tip card** and "See all tips". |
| S-07p | **Tip card** (S13a) | Bulb icon in a tint circle, small "A tip" label, title (semibold), body clamped to 2 lines with "More" / "Less" (native `<details>`, no JS). Facts and habits only: no numbers about other hosts, no quotes, no earnings. |
| S-07q | **Price sheet** (S13a) | Quiet link "Help me set a price" under a price field → bottom sheet: materials for one class / item (₹), your time (minutes), what an hour of your time is worth to you (₹, empty: "Your own choice. There is no right number."), other costs a month (₹) ÷ classes / items you expect a month, (monthly batch fee) classes a month. Result card: "Your cost: ₹X" and "To cover your time too: ₹Y", with the sum written out. Sticky "Use ₹Y" fills the field; she still saves. Never a market rate or anyone else's price. |
| S-07v | **Poster** `/host/poster` (S4b; F2: the sign) | A5, white, everything on one centre line, top to bottom: **her sign** (drawing, kind, name, rule, "by Priya · Tower B2") · **the code**, black on white, 5.6 to 6.8 cm · **one line that is true for that page** ("Scan to see times and fees" with a batch, "Scan to see the menu" with a dish, "Scan to see prices" with a priced item, else "Scan to see the page"; `posterScanKey`) · the address to type · **Aangan Haat with the mark** · **Tulip Violet · Sector 69**. **No ages, days, times or prices:** they go out of date, and a public notice doesn't say when children are at a home. Lines under the code are ink, so a black-and-white printer shows them; the sign prints white on dark grey. The name's size and the code's follow its length (`posterNameSize`, `posterQrSize`): 1 to 60 characters always fit. Screen, print and PDF share the measures. Off the real address "Preview — don't print" stands on both sides of the code. Never a flat, a phone number or a photo. |
| S-07w | **Tip on a quiet Today** `TipSpot` (R4b part 2) | The slim question card at the end of Today: "A tip", its title, its words in full, **OK** · See all tips. Only with nothing to mark now or within the hour, nobody waiting, nothing else asked in this visit, and at most every 15 days. |
| S-07r | **Create with AI** (S13a) | Section under the poster preview: intro "Copy a prompt and paste it into any AI app you use. Aangan doesn't send it anywhere." + "These show your tower, never your flat number." Three cards (Poster · WhatsApp status · Instagram post): the prompt text in full + one outline Copy button. In the poster's language. |
| S-07s | **Ratings and milestones** `/host/ratings` (S13e) | Row on Your page (after How it's going) and in More › Grow. Cards: **Stars** ("4.6 ★ from 12 parents" big, or "2 ratings so far. Stars show from 5."), then "Only you see these" with 3 averages; **Recommendations**; **Milestones**, a plain tick list with the real number ("3 of 5"); "Something wrong? Ask Aangan to check". No colour for good or bad, no comparison, no alert. |
| S-11r | **Rate a class** `/activities/rate/[code]` (S13e) | One column, no bottom bar. Overall: 5 rows of 48 px, stars + words ("Very good" … "Poor"); picked = filled stars + thick border + bold, not colour alone. Optional card: 3 rows of 5 cells + "No answer" (picked at first). The privacy line sits right above **Save rating**. Row "Rate this class" on the class page under Fees, only once allowed. |
| S-11p | **{child}'s progress** `/activities/progress/[enrollment]` (S13b) | One column, no bottom bar. Asking: one card with the unticked box, **Save**, "Your choice. The class goes on either way." and the Privacy link. After a yes: **Levels** and **Badges** cards, each line a green tick, the fact in bold and its date; "Only you and {host} see this."; Stop as a quiet red link that asks once. No empty slots, "3 more to go", points, streaks or animation. |
| S-07l | **Levels & badges** `/host/batches/[id]/levels` (S13b) | One card per student, in name order, current level in brand colour under the name. Tap opens the card in place (no sheet): levels as 48 px rows, picked = tint + border + tick; badges the same below. Undo toast 5 s. Editor: one card per level, "Describe the level, never a child." above. |
| S-09r | **Page facts and Recommend** (S13e) | Stars line under the page name (bold, ink; the ★ is part of the text); one small grey line of facts joined by " · "; outlined **Recommend** button above Share, picked = tick + "You recommend this". |
| — | **Same UPI chip** (S13a) | On an empty UPI ID field, when another of her pages has one: an outline pill "Use the same as {page}" under the input. Tap fills the field only; Save stays the action. |
| S-10 | **Mark attendance** (R2a) | Title = the batch, with a chevron to change it; **Other day** beside "Tap who is absent." Names in two columns up to 12 children, those with a parent's note first. Pinned button **Mark other 9 present**. Every tap saves at once; Undo 5 s. The day and batch lists are already in the page, so they open at once. |
| S-10b | **Students** `/host/students` (R2a) | Find box → batch chips in one row (All first) → one line per student with only the exception as a chip ("Not paid yet", "parent hasn't joined") → Add a batch, Excel. A chosen batch puts its card on top: days, time, fee, seats, next class, **Mark attendance** when it has a class today, Change time, Extra class, Message, Edit. |
| — | **Profile** (S9c) | You (name, ✓ Flat confirmed, Edit profile) → Switch view → Your page card / Ideas card → Tower row → Bigger text → Settings › → Help, complaints & terms › → Need help? sheet. Rarely used items (alerts, Face ID, admin) one tap down in Settings. |
| — | **Fees and payments** `/host/fees` (R2b) | Page chips (two or more pages) → month with ‹ › → bar, "received · to come" → **Parents say they paid** on warm cards, "Check your UPI app or cash first." → per page "Not paid yet", **Remind all** above the list, rows with **Mark paid** → UPI / Cash → earlier months → orders, jobs and tiffin of the last 30 days → no fee this month → **Paid · N**, closed → UPI ID per page, Excel. |
| — | **Student card** (R2b) | See "New in R2b". Opens from a name on Students, in a batch and on Fees. |
| — | **Message** `/host/message` (R2b) | "To": batch chips, the next batch chosen → "What do you want to say?": Write my own · No class · New time · Extra class · Holiday → the box with **Last time** under it, or the day and the ready text → **Send to 12 parents** / **Cancel class and tell 12 parents**. Own words can go to the whole class, some or one. |
| — | Food menu | Item rows with veg/egg mark and its word, "Host states: contains milk …" always visible (R3a; the 8 allergens are named once under the menu), "8 left" computed, StickyCTA "Order on WhatsApp · ₹480". |

### Compact ListingCard (S9c)
One row, about 3 visible at 320 px: text on the left (title, host · tower, age band · day/time, ₹ price or "Free", seats left), **one** photo thumbnail on the right (~96 px, 14 px radius); no photo → the category icon on a soft tint in the same box. Text never on the photo; save heart in a contrast pill. Tap opens the listing page with the big gallery. No swipe inside the card. **S10:** a small "1/N" pill on the thumbnail when the page has 2 or more live photos (text-small, contrast pill), none with one photo.

## 7. Empty states (never dead ends)
- **One sentence, one thing to do** (R1). Not three tips and two buttons. If a second way out matters, it is a text link.
- Feed has nothing in a category → "Nobody offers this here yet" + one button "Ask for it" ("When 2 neighbours want the same thing, it shows here. Never your name.") + text links "Invite someone who runs one" · "Start one yourself: ideas and kits" (S9c).
- Host with no students → "Add your first students" + Paste a list / Pick from contacts / Share your page link.
- Search no results → "Didn't find it?" + one button that sends the searched words as a demand + the ideas link (S9c). Search focus → recent searches + "What neighbours are asking for" (real counts).
- Host Today, no class → **"Extra class today"** (S10b: one date only) + a quiet "Add {day} every week instead" link (opens the batch editor with today ticked, the old S9c path) + "Mark another day" link.

## 8. Copy rules
- Sentence case. Specific CTAs ("Pay ₹1,500 to Priya by UPI", never "Submit").
- Dates humanised: "Thu, 4 Dec · 4:30–5:30 PM · 1 hr".
- Brand and marketing copy may use Hinglish in Roman script ("Apne aangan ka haat"); in-app UI strings in Hindi mode use Devanagari Hinglish ("हाज़िरी लगाएँ"). **One word per idea, neutral verbs (कर सकते हैं), nukta always: `docs/HINDI-GLOSSARY.md` (S12b) is the word list every Hindi string follows.**
- **Examples to tap, everywhere** (Aditya, 2 Dec 2026): every place a person has to write or pick something offers 3–4 tap-to-start examples that are meaningful, realistic and practical for Tulip Violet (real class times, real tiffin habits, real wording) — tapping fills the field or the whole form, then they adjust. Prefer picking (chips, day/time pickers) over typing. Blank boxes with only a placeholder are a bug. S7b checks every screen built before S4 against this.
- **Lean copy** (Aditya, 13 Dec 2026): every new line of copy is short. Detail goes behind a "More" link, never into the line itself. One idea per line.
- Banned words on any badge/chip: verified, safe, certified, trusted, approved, compliant, top rated, bestseller, guaranteed.

## 9. What we took from the marketplace-ux toolkit — and what we didn't
**Adopted:** thumb-zone CTAs; ≥44 px targets; safe-area clearance; 3–5 neutral bottom tabs with two-cue active state; metadata below photos; overlay icons in contrast pills; one radius scale; value > label; smart defaults; goal-gradient progress; IKEA "Continue" before sign-up; value before ask (browse without login); chips instead of dropdowns; zero-click search; single-scroll filter sheet with live count ("Show 12 classes"); actionable empty states; humanised dates; total-in-CTA; tap feedback; skeletons.
**Rejected (conflict with locked rules):** paywalls/trial timelines/loss-aversion upsells (free product); price anchoring with strikethrough reference prices (fabricated); "Bestseller/Best Match" badges and round social-proof numbers (fact-only rule); "500+ sold this week"-style velocity claims; price histograms (too few listings); risk-reversal "guarantees" (platform holds no money).
