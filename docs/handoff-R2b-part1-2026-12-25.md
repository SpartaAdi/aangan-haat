# Handoff · R2b part 1 · Fees and the student card (redesign, run 3 of 7) · 25 Dec 2026

## Active context
R2b part 1 is built on `claude/jolly-cray-lu2c9y`, one PR with auto-merge on. One migration (functions only), no legal change. The next step is **R2b part 2 · Message, Change time and Extra class**, only when Aditya says so. Aditya's answers for both parts (25 Dec, "Go with the defaults") are in `PLAN.md`, at the top.

**Way back if Production looks wrong:** restore Vercel deployment `dpl_21rvSAG3YQc58Wp6giCjkxnndmub` (commit `bdafe91`, before this run). The old app works with the new database: proved by building `bdafe91` and running 101 of its own tests (fees, students, trials, food, services, pauses) against a database with this migration: 101 passed.

## Acceptance
| Criterion | Result |
|---|---|
| Every line of part 1 in PLAN.md is built | PASS |
| Part 1's rows in part 19 checked in the running app | PASS. Every row of the old Fees, Payments and student sheet with its new place: `docs/plans/redesign/R2b-rows.md`. Missing lines: none. The second look through the old screens found one that had got lost, "Ask the parent to confirm" on the student card; it is back, with a test. Gone on purpose: "Only you see this for now." (19c) |
| Tap counts match the plan, proved by tests | PASS (table below) |
| Everything reachable before is still reachable; old links land right | PASS. `/host/food/payments` and `/host/catalog/payments` open Fees with that page's chip |
| No hard-coded words; `en` and `hi` complete; nothing cut off with Bigger text | PASS. The unit test for missing words is green. Looked at in Hindi with Bigger text at 320 px, also with the longest names the database takes (R2b-12) |
| All `@critical` green on both phones; main jobs walked in WebKit | PASS. 0 open failures on iPhone 13 (WebKit) and Pixel 5; the numbers are in STATE.md. Every main job walked in WebKit in English, Hindi and Hindi with Bigger text |
| Privacy, child, money and badge rules hold | PASS |
| The app is whole | PASS |
| Sizes: Fees ≤ 162, Today ≤ 160, Students ≤ 160, Mark attendance doesn't grow | PASS. Fees 160.5 (was 161.0) · Today 159.9 (159.8) · Students 158.6 (158.3) · Mark attendance 161.0 (161.0). Message 164.6: its limit of 163 is part 2 |
| The student card on tap: ≤ 30 KB, < 300 ms | PASS, with no room left. 30.0 KB with everything it needs · 0.21 s from Fees, 0.20 s from Students (middle of 5, Pixel 5, Fast 4G, 4× slower processor) |

## Taps, counted by `r2b-fees.spec.ts` and `r2b-card.spec.ts`
| Job | Before | Now (to reach / to finish) |
|---|---|---|
| Mark one fee paid | 1 / 3 | 1 / 3 |
| Six fees paid | 1 / 13 | 1 / 13, with nothing opening in between |
| "Neha says paid" confirmed | 1 / 3 | 0 / 2 |
| Remind one parent | 1 / 3 | 1 / 3, or Copy |
| Remind all six | 1 / 13 | 1 / 8 |
| Find a student | 1 / 2 | 1 / 2 |
| A child left the class | 2 / 3 | 2 / 3 |
| Tell an absent child's parent | 1 / 2 | 1 / 2, or Copy |
| Fees as Excel | 1 / 2 | 1 / 2 |

## Decisions made
**Aditya's five answers:** PLAN.md, top. 
**Not in the brief:**
- **After a move** the child stands once in "All", in the new batch; the old batch says "Now in …" and keeps the attendance and this month's fee. A child added today is simply switched, because there is nothing to keep yet.
- **Earlier months** are only those since the page was in the app, or where the parent says it is paid. Classes only. A parent who says an *earlier* month is paid also waits on Today; the count on the Fees tile stays this month's.
- **A fee of ₹0** isn't counted as "not paid".
- **Food, tiffin and jobs** use the same **Mark paid → UPI · Cash**. "Paid another way" and "Ask on WhatsApp" stand behind the name.
- **The UPI ID** is one line per page at the end of Fees, and a card only while it is empty.
- **Chips and groups** stand in one order: classes first. A closed page keeps its chip ("closed") while something on it is still open.
- **Tiffin months** are rows on the same Excel sheet as the orders.
- **"Left the class"** works at once, with Undo.
- **Two children with the same name:** the line always names the parent, and the last four digits of the number when there is no parent's name.

## Better than the plan (level 1)
| Before | After |
|---|---|
| A child on trial who didn't stay was still asked for the whole month's fee | Never: a trial has no fee (a fault older than this run) |
| Undo couldn't be tapped while a card or sheet was open, in the whole app | It works everywhere |
| Saving a student with no internet showed "Something went wrong" and lost every typed word | "Couldn't save. Try again.", and the words stay. Also when adding students, inviting a parent, and saving or archiving a batch |
| Two people (or two taps) could write "paid" over each other | The first one counts; the second hears that it is already paid |
| The fee changed while the screen was open: the old amount was marked paid | Nothing is marked, and the new amount is said |
| A sheet opened after 0.45 s on a cheap phone and slow 4G | 0.2 s. The page loads it when the finger goes down and shows it at once (`src/lib/on-tap.tsx`) |
| With a very long page name, the Excel button made the whole screen wider than the phone | The words wrap; a test keeps it so |
| An old Payments link could open Fees with the chosen chip outside the screen | The chosen chip is always in sight |
| A UPI ID could break in the middle ("meerafood@okh / dfcbank") | It moves to the next line whole |
| On a parent's phone, the alerts card could push the "Sick" button away while they tapped | The card stands below the list |

## Tests I changed: proves before / proves after
How a test finds things changed, not what it proves.
| Test | Before | After |
|---|---|---|
| `s13a-helpers` "insights: class cards…" (`@critical`, Aditya's yes) | at most 4 cards, but it also counted the number in each card | waits for the list, counts only the cards, still at most 4 |
| `fees` (`@critical`) | paid, cash, not paid, discount, UPI, Excel, sums | the same, through Mark paid → UPI / Cash and the card |
| `phone-fees` F1 to F13 (`@critical`) | a row's name has its own full line, the amount stands once; paid, reminded, taken back; ₹0 and the usual fee | the same; the state on an open row is now the button Mark paid |
| `roster`, `phone-pages`, `pages`, `s-ia-more`, `s10d-host-home`, `attendance` (`@critical` parts) | the student sheet's boxes, Save, Discard, Hindi at 320 px | the same, one tap on **Edit** first |
| `r2a-today` R2a-6 | one tap switches between class fees and food payments | one tap on a chip does it; both are in the list from the start |
| `s11a-food`, `s11a-f-extras`, `s11b-services` (`@critical` parts) | an order, a tiffin month and a job paid and asked for | the same, on Fees with that page's chip |
| `s13c-waitlist-pause` | pause a fee from its row | the same, from the card |
| `s12c-csp` "host: photo upload, Fees Excel + UPI test link…" (`@critical`) | the ₹1 test link and the Excel work under the blocking security policy, no violation | the same; one tap on the UPI line first |
| `s13a-helpers` UPI | same ID for a second page | the same, one tap on the UPI line first |
| `r1-clothes` R1-3 | one question per visit | the same; its helper now waits until the phone can offer the install |

**After the first CI run (#408, red), no app code changed:** R2b-23 leaned on the parent's "I've paid" that the untagged R2b-20 writes, and a pull request runs only `@critical` tests; it writes that mark itself now. It also counted every consent in the database, which other test files change by signing in; it counts the parent's and the host's now (Aditya's yes, 25 Dec 2026). The shared helper `settled()` waits while a screen is still forwarding to another one.
**Rule from it:** a touched test file also runs once with only its `@critical` tests, on a fresh database, as GitHub does.

New: `r2b-fees.spec.ts` (setup and 12 tests), `r2b-card.spec.ts` (setup and 7), `r2b_fees.test.sql` (96 database checks), unit tests for paying, states and the find box.

**The faults of the prototype (PLAN.md part 18), each with a test here:** rows 1, 2, 7, 10, 18, 21, 27 and 32. Rows 17, 19, 23, 28 and 29 belong to part 2.

## For R2b part 2 (start here)
- **Scope:** Message on one screen with ★8 "Last time" · Change time "Only this day / Every week" · Extra class in one step. The brief's section "Messages and class times", and PLAN.md §5, §7, §18 rows 17, 19, 23, 28, 29, §19.
- **Aditya's answer 4:** "Every week" starts next Monday · different times on different days: the host picks the day · Edit batch still changes the time at once and gets the line "This changes this week too."
- **First:** add today's Message, Change time and Extra class to `R2b-rows.md`, row by row.
- **Limit:** Message ≤ 163 KB; it is 164.6 now, so it must shrink. Today has 0.1 KB left.
- **Database, as it is:** `host_message` holds sent messages (row rules on, no direct access, kept 90 days) · `message_send` · `batch_holiday_set` · `batch_time_change_set(p_batch, p_date, p_start, p_end)` for one day · `batch_extra_session` and `batch_extra_slot`. "Last time" needs an additive read function for the host's own last message to that batch.
- **`@critical`:** a message goes only to the parents of the page and batch shown, with a host who has two pages.
- **Ready to use:** `tests/e2e/r2b-seed.ts` (a page of 3 × 12, a kitchen, orders, tiffins), `usePay`, `AskButtons` (WhatsApp with Copy beside it), `KeepForm` (typed words come back after an error, never in the address), **`onTap()`** in `src/lib/on-tap.tsx` (a sheet that loads on the first touch and shows without React's built-in wait of 0.3 s; also what ★ R1-b needs in R3a). Put small sheets of one screen in one file, as `fees/sheets.ts` does: every extra part costs a little on all pages.

## Open threads
- **First check of the next session:** this PR's merge, the Production migrations run (`20270113100000_r2b_fees`), the full `main` run and the nightly backup of 26 Dec.
- **`parent-attendance` "Absent today, then Sick"** (`@critical`, iPhone) fell once on `main` after R2a and 0 of 25 times here. The likely cause is removed (see "Better than the plan"), not proved (6/10). If it falls again, read its list of open requests first.
- **Words no screen uses any more** (`roster.*`, `fees.*`) are still in `messages/*.json`. R4b can sweep them.
- **Lawyer:** rows 77, 78 and 79 are waiting; 78 before launch. **Aditya:** `SENTRY_DSN` in Vercel; the private backup place.
- **New ★ idea, waiting for Aditya: R2b-a** (PLAN.md › "Ideas found while building"). Remind all could remember over a restart whom WhatsApp was opened for. It needs one phrase in Privacy, so it isn't built: today it remembers only while the app is open. The same phrase would name an older memory that Privacy doesn't list: "Opened ✓" at an absent child's parent (since S6a).

## Screens: `aangan-ui` §7 self-audit (320, 390 and 1280 px, English, Hindi, Bigger text, WebKit and Chromium, normal and heavy data)
1. **Non-negotiables:** hold. No badge, no ranking, no price for Aangan. Every number is counted from the database. "Paid" is the host's own record, and the line that says so is there. Only the child's own host sees the card.
2. **Host screens:** one main button per row or box. Most-used jobs ≤ 3 taps. Language and text size stand on top. Buttons ≥ 44 px, the main ones 48 to 56.
3. **No dead ends:** no fees yet → Students; nobody owes → "Everybody has paid."; no UPI ID → a card to add it; nothing sold → Orders or Jobs.
4. **Buttons say what happens:** "Remind all 5", "Move to Junior", "Open WhatsApp, then next". "Check your UPI app or cash first." stands before every confirmation.
5. **Photos:** none on these screens.
6. **Value before label:** the amount is dark and bold, first in the line. One radius scale, the two approved fonts.
7. **Motion:** only position and transparency move. 180 ms for UPI / Cash, 300 ms for a sheet. With motion switched off it only fades.
8. **Tried to break it** (320 px, Hindi, Bigger text): names of 30 and 60 letters, a name of one letter, Devanagari names, a UPI ID of 54 characters, ₹99,999 and ₹1, no parent name, no UPI ID, 0, 1 and 240 students. **Found and fixed:** the Excel button (see above) and a new line that stood half behind the chips. With 240 students on a slowed-down phone, UPI / Cash appears in under 0.2 s and the card in 0.23 s.
9. **Words:** new lines are short. Four have 13 to 17 words, each in two short sentences, because they explain where money goes: two at the UPI ID, two at Move to another batch.

**Left as it is:** a page name of 60 letters makes a chip of three lines, as batch names do on Students.
## What only a real phone or a person can tell
How the first sheet after opening the app feels: the test engine for iPhones stands still for 2 to 3 seconds at the first sheet after it starts, in the old app (`bdafe91`) and the new one alike, 4 of 4 starts; all other openings took 0.2 s (old app 0.5 s) · whether someone who only uses WhatsApp finds Undo and "Mark as not paid" · hitting the right name and the right button with the thumb · the way to the real WhatsApp and back in Remind all · a real UPI app with ₹1 · the card under the finger, with the keyboard open · airplane mode in the installed app. Steps 172–178 in PHONE-TESTS.md, at the end.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY, redesign:** "R2b part 1, Fees and the student card, built 25 Dec 2026: one Fees list for all pages, paid in the row with UPI or Cash and Undo, Remind all with Copy, earlier unpaid months, one card per child with Move to another batch. Next: R2b part 2, messages and class times."
- **BUILD-SUMMARY, database:** "Functions only, no new table. The old app still works with it."
- **BUILD-SUMMARY, legal:** "Nothing changed. `launch-1` and `child-5` stay."

## Next step
R2b part 2, in a fresh session, with the same brief, `RUN = R2b` and the line "part 1 is merged, build part 2".
