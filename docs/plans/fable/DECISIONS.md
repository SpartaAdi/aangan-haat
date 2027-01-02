## 2. Decisions on F1 (save as `docs/plans/fable/DECISIONS.md`)

**Aditya, 1 January 2027.** Two lists only. Everything under ADOPT is built before launch, in four runs, then tested in a fresh session.

### ADOPT
| # | What | Conditions | Run |
|---|---|---|---|
| A1 | Painted signboard: page, share picture, My page, poster, set-up's name step | See "Corrections to the sign" | 1 |
| A2 | New share picture with the sign | The host's real photo stays beside it when there is one | 1 |
| A3 | Kind colours as full surfaces | White letters on all five. Marigold only for lines and drawings, never for text | 1 |
| A5 | Long names never break inside a word | The full name stays readable on the page | 1 |
| A21 | "Order on WhatsApp" on a guest's button; sign-in returns to the open order | Sign-in stays, because it keeps hosts' numbers from strangers | 1 |
| A22 | A host can change the page's name | Same word check, a line in the audit log, old links keep working | 1 |
| A27 | Send only the words a screen needs (★ R4b-a) | It makes the room Home needs | 2 |
| A4 | Home: small header, even rows, sign squares, filters behind one chip | Home's size limit stays | 2 |
| A6, A7 | Trial sheet shows the consent tick without scrolling; sign-up in two short screens, name then ticks | Words unchanged, never pre-ticked | 2 |
| A9 | Light empty screens; Ideas and kits linked from "Run something from home?" | No invented numbers | 2 |
| A20 | Cancel at sign-up asks first (★ R5b-a) | Cancelling still deletes | 2 |
| A23 | Search finds dishes | Only from live kitchens | 2 |
| A29 | A page repairs itself once when a script is lost (★ R5b-d) | Never in a loop | 2 |
| A10, A11 | Fees and Students grouped by batch, one line per group | "Remind all" goes to each parent alone, never to the class group | 3 |
| A12 | Message opens on the five choices | "Write my own" is one of them | 3 |
| A13, A14 | "Done" stamp with the next step; clearer attendance rows | **One Undo stays on the stamp.** The "Why? Sick · Travel · Other" chips stay. "Not saved · Retry" stays. The Extra tools reminder still waits for Undo | 3 |
| A15 | Extra tools always a switch | The words "Extra tools" stay | 3 |
| A16 | "Your child: …" on a host's Today can be tapped (★ R5b-b) | A line, not a card | 3 |
| A17 | Collected and Paid on one order row | Paid still asks UPI or cash | 3 |
| A18 | Batch card: three actions, the rest under More. More in three groups | | 3 |
| A24 | Payment note on WhatsApp after "Paid" | **Never called a receipt:** the Terms say "Mark paid" is not one | 3 |
| A8 | Three share cards, in place of "Create with AI" | Only facts from the public page | 4 |
| A19 | My classes: one card per child; alerts on Profile's first level | Consent words unchanged | 4 |
| A25 | "Cooking today · order by 6 PM" | The cook switches it on herself; never on by default | 4 |
| A26 | "Tap to add" in a WhatsApp order | Only that host can open it, and she confirms before anything is saved | 4 |
| A28 | Aditya gets an alert when a page is sent, and can send its words back with a reason (★ R4a-b, ★ R5a-b) | | 4 |
| A1 | Certificate gets the sign | First name only, as today | 4 |

### NOT ADOPT
- Deleting Ratings, folding Families or Offer text, moving their tests out of the blocking set. All six switched-off features stay as they are, Off.
- The new order of the set-up. Today's eight steps stay; the host sees her sign from the name step.
- Home in shelves. Look again at about 15 live pages.
- My page edited in place (one pencil, for the name). A large child card on Today. Payments merged into Orders.
- Attendance without Undo. Marks without internet, and any sentence that promises them.
- Class note, three absences in a row, printed register, calendar, second guardian, "4 neighbours asked for yoga", ★ R3a-a, ★ R3b-a, ★ R5a-a.

### F1's seven challenges
a kind colours: yes · b sign on top, photos directly below: yes · c child card: only the tappable line · d set-up order: no · e filters behind one chip: yes, shelves: no · f Message: yes · g switches: yes.

### Poster (Aditya likes F1's poster better than today's)
F1's clean layout, with three corrections: everything aligned on one axis · the names **Aangan Haat** and **Tulip Violet** stand on it · **no ages, days or times**. They go out of date, and a public notice shouldn't say when children are at a home.

### Corrections to the sign
1. It must not look like a button. The class violet `#4A22C4` is close to the button violet `#5B2EE0`.
2. Two pages of the same kind must be told apart, also as a small square.
3. Real photos stand directly under it: a photo of the room builds trust.
4. Logo 1 stays (`src/app/og/mark.svg`). The address is **aanganhaat.com**; the prototype's ".in" is wrong.
5. Nothing of today's page is lost: Save, Share, WhatsApp beside the trial button, "On Aangan since", the stars line when Ratings is on, "Coming up", the legal links, Report.

### Aditya's answers of 2 January 2027 (from the F4 brief, version 2)
Recorded in run 3 (F4). **None of these was built in run 3.**

| | What | Answer |
|---|---|---|
| ★ F2-d | One line "why sign in" before a trial request, on the sign-in screen, not on the trial sheet | **yes, run 4** |
| ★ F3-a | Cancel on the first sign-in screen asks when a trial waits. No account exists there, so the question doesn't say "delete" | **yes, run 4** |
| ★ F3-c | A price on a kitchen's row, only from dishes that are switched on | **yes, run 4**, with "Cooking today" |
| ★ F3-b | Cancel works before scripts arrive | later |
| ★ F3-f | 60 listings, then "Show more" | later, near 100 listings |
| ★ F3-e | A fifth blocking test part on GitHub | **yes**; done in run 3 |
| ★ F2-a, F2-b, F2-c, F3-d | Sign on the event page; a changed name in my alert; paler poster; single sentences | no answer yet |

**Run 4 holds:** share cards, certificate, My classes, "Cooking today", quick orders, my alerts, and the three "yes, run 4" rows above.

**Refused for good (said again on 2 January):** attendance without Undo · a promise that marks work without internet · a large child card on Today · Payments merged into Orders · a class note · "three absences in a row".

**Said with run 3:** the payment note is never called a receipt, in English or Hindi (no "रसीद"): the Terms say "Mark paid" is a note, not a receipt · a reminder goes to each parent alone, never to the class group · nothing meant for a group holds a child's name, a fee or a flat · the words "Extra tools" stay; never "locked", "unlock" or "upgrade".
