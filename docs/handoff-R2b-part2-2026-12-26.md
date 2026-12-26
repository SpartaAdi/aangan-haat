# Handoff · R2b part 2 · Message, Change time, Extra class (redesign, run 4 of 8) · 26 Dec 2026

## Active context
R2b part 2 is built on `claude/compassionate-clarke-9m1jwp`; its PR is open with auto-merge on (Aditya's yes to the S13b-6 fix, 26 Dec 2026). One migration (two empty columns, functions, one trigger), one phrase in Privacy. The next step is **R3a · The front door**, only when Aditya says so. Aditya's answers for this part (25 Dec, "Go with the defaults") are in `PLAN.md`, at the top.

**Way back if Production looks wrong:** restore Vercel deployment `dpl_hLdfyUAPW2cNUTimQSQECFgeWHKY` (commit `42f2070`, before this run). The old app works with the new database: proved by building `42f2070` and running 70 of its own tests (message, extra class, class times, Today, attendance on both sides) against a database with this migration: 70 passed. One thing to know after going back: a weekly time that waits for Monday then shows its new time at once on the old screens; every class still has the right time in the database.

## Acceptance
| Criterion | Result |
|---|---|
| Every line of part 2 in PLAN.md is built | PASS |
| Part 2's rows in part 19 checked in the running app | PASS. Every row of the three old screens with its new place: `docs/plans/redesign/R2b-rows.md`, Part 2. **Missing lines: none.** The second look found three that had got lost; they are back (see there) |
| Tap counts match the plan, proved by tests | PASS, one with a remark: Holiday is 3 taps plus the two dates, which only the host knows |
| Everything reachable before is still reachable; old links land right | PASS. `/host/batches/…/time?cancel=1` opens Message › No class; `kind=cancel`, `kind=holiday`, `batch=` and the old Extra class addresses still work |
| No hard-coded words; `en` and `hi` complete; nothing cut off with Bigger text | PASS |
| All `@critical` green on both phones; main jobs walked in WebKit | PASS. 277 passed on iPhone 13 (WebKit) and 293 on Pixel 5 in the full `@critical` run; the one that was red there, `s13b-levels` S13b-6, is corrected with Aditya's yes, and its whole file passes on both phones (11 of 11, run on the 26th). Every main job walked in WebKit in English, Hindi and Hindi with Bigger text |
| Privacy, child, money and badge rules hold | PASS |
| The app is whole | PASS |
| Sizes: Message ≤ 163, Today ≤ 160, Mark attendance doesn't grow, Fees ≤ 162, Students ≤ 160 | PASS. Message **162.9** (was 164.6) · Today 159.9 (159.9) · Mark attendance: the same to the byte (164,817 → 164,816) · Fees 160.5 (160.5) · Students 158.6 (158.6) |

## Taps, counted by `r2b-message.spec.ts`
| Job | Before (reach / finish) | Now (reach / finish) |
|---|---|---|
| A message in the host's own words | 1 / 6 | 1 / 3 |
| The same message as last time | write it again | 1 / 3 |
| Cancel a class and tell the parents | 1 / 7 | 1 / 3 |
| Move one class to another time and tell | 3 / 8 | 2 / 4 |
| Change the weekly time | 1 / 3, this week too, and parents were not told | 2 / 5, from Monday, and parents are told |
| Extra class and tell the parents | 1 / 4 | 2 / 3 |
| Holiday and tell the parents | 2 / 8 | 2 / 3, and the two dates |

## Decisions made
**Aditya's four answers:** PLAN.md, top.
**Not in the brief:**
- **Taking something back also tells the parents.** Remove in "Coming up" shows the message first; its button takes the change back and sends it.
- **"Every week" when the new time is already this week's time** (the host changes back before Monday): the message says "stays at its usual time".
- **Words the host changed** stay when the day or time changes, with the line "You changed the words. Check that the day and time are still right."
- **A batch without students:** the class is saved, "Nobody is in this class yet", with **Add students**.
- **Extra class for a batch that runs every day** opens on tomorrow, not today: today's hour may be over.
- **"Last time"** goes back 90 days, as long as messages are kept.
- **The key against sending twice** is made from the opened screen and its content. The same tap again gives the same answer; other words are a new message.
- **At the 20-a-day limit** nothing is counted as sent, so "Last time" doesn't offer it either.

## Better than the plan (level 1)
| Before | After |
|---|---|
| Host with two class pages: a tap on the second page's button on Message (also on Orders and Jobs) changed the page in use, but the screen stayed on the first one (live since R2a) | The right page on every tap |
| A fast double tap on **Remind** in Remind all jumped over a parent (since part 1) | The next parent, always |
| A free trial in a class without students was mentioned only after a message went out | Mentioned in both cases |
| A date more than 60 days ahead showed the phone's own bubble, in the phone's language | Our own sentence, at once |
| Extra class said "up to 14 days ahead" although 60 are possible | The right number |
| "Opened ✓" at an absent child's parent stayed on the phone forever | Gone the next day and at sign-out, and named in Privacy |

## Tests I changed: proves before / proves after
How a test finds things changed, not what it proves.
| Test | Before | After |
|---|---|---|
| `s8-message` | cancel, holiday, own words, who gets it, WhatsApp, 20 a day | the same, with one button instead of Save and then Send |
| `s13g1` (`@critical` parts) | a cancelled class closes its trials, and the parent sees it | the same; the class is cancelled in Message |
| `s13b-families` (`@critical` parts) | the offer stands on a plain visit, never while something waits | the same |
| `s13c-scheduling` (`@critical` parts) | 2nd class, chosen students, only their parents | the same, saved and told in one tap |
| `s10b`, `s10c`, `s10d`, `s9c`, `class-times`, `phone-class-times` | extra class, back links, two taps from Today, one-day times | the same, through the new buttons |
| `r2b-fees` R2b-8 (`@critical`) | Remind all: right parent, right amount, says "opened", **stores nothing** | the same, and stores **only ids** (Aditya's yes to ★ R2b-a, 25 Dec). After "Start again" nothing is stored |
| `s13b-levels` S13b-6 (`@critical`; Aditya's yes, 26 Dec) | after 10 classes, "25" stands nowhere in the badge box. On every 26th that was red: the badge's own date reads "25 Dec 2026" | after 10 classes there is no "25 classes attended". Nothing else in the test changed |
| `s5_roster`, `s6a_attendance` (database) | the exact list of what a visitor gets about a batch | still an exact list, with one more name: `new_from`, the Monday a new weekly time starts (Aditya's answer 2) |

New: `r2b-message.spec.ts` (setup and 11 tests), `r2b2_messages_times.test.sql` (78 database checks), unit tests for the ready messages, old dates in "Last time" and the one-day memory. `phone-layout.spec.ts` now also covers Change time (Every week), Message (own words, No class, Holiday), Extra class and the sent screen.

**The faults of the prototype (PLAN.md part 18), each with a test here:** rows 17, 19 and 23 in R2b2-5, row 28 in R2b2-7, row 29 in R2b2-6.

## For R3a (start here)
- **The class page** (`/p/…`) shows "From Mon, 28 Dec" beside a weekly time that hasn't started (`new_from` in `public_page`). Keep that line when the page is rebuilt.
- **Known and left alone:** the card on Home ("Wed 6 PM"), the search filter by time, the poster and the sentence after **Move to another batch** say the new weekly time from the moment it is saved, without "From". A tap on the card opens the page, which says it. The trial sheet always shows the right time for each day.
- **`PageLink`** (`src/components/aangan/PageLink.tsx`): use it for every link to `/host/go/…`. An in-app link there can change the page in use without changing the screen.
- **`PickChips`** and **`TellForm`** work before the code has loaded. `tests/e2e/tell-helpers.ts` has the helpers.
- **Words no screen uses any more** (`classTime.*`, `extraClass.*`, `roster.*`, `fees.*`) are still in `messages/*.json`; R4b can sweep them.
- **Next free:** phone step 187, lawyer row 81.

## Open threads
- **First check of the next session:** this PR's merge, the Production migrations run (`20270114100000_r2b2_messages_times`), the full `main` run and the newest nightly backup.
- **Tests that need "today"** fall when midnight in India (18:30 UTC) passes while they run. Seen here with the old app's tests: 3 fell at 23:50 to 00:01, 70 of 70 passed at 00:02. A CI run at that hour can turn red for the same reason: run it again. Newer files say "crossed midnight in India: re-run" by themselves; `class-times` and `s8-message` don't yet.
- **`@critical` tests that can turn red only because of the day's date** (Aditya asked for the list on 26 Dec; not fixed, on purpose). All 40 files with `@critical` phone tests were read for it:
  - **`passkeys.spec.ts`, "offer → turn on → sign out …", line 72: red on Pixel 5 on every day of September.** The app writes "Added 7 Sept 2027", the test accepts a month of three letters only (`\w{3}`). The app is right. Fix: `\w{3,4}`; needs Aditya's yes.
  - `parent-attendance.spec.ts` 10b doesn't fail, but skips itself on the 1st of a month.
  - Looked at closely and fine: moving a student on the 1st, pausing the 8th to 16th early in a month, and the clubhouse message with its fixed date 9 Jan 2027 (tried with a date that is over: passes).
- **Lawyer:** rows 77 to 80 are waiting; 78 before launch. **Aditya:** `SENTRY_DSN` in Vercel; the private backup place.

## Screens: `aangan-ui` §7 self-audit (320, 390 and 1280 px, English, Hindi, Bigger text, WebKit and Chromium, normal and heavy data)
1. **Non-negotiables:** hold. No badge, no ranking, no price. Every number is counted from the database. "On Aangan" and "on WhatsApp" are never mixed; "opened", never "sent on WhatsApp".
2. **Host screens:** one violet button per screen, 3 to 5 taps. Buttons ≥ 44 px, the main one 52.
3. **No dead ends:** no classes → Add a class; nobody in the class → Add students; nothing coming up says so.
4. **Buttons say what happens:** "Cancel class and tell 12 parents".
5. **Photos:** none.
6. **Value before label:** the chosen day and time are the violet ones. One radius scale, the two approved fonts.
7. **Motion:** nothing new. Presses and sheets as before, only position and transparency move.
8. **Tried to break it:** 14 batches, 48 students in one, batch names of 60 letters (also one unbroken word, and Devanagari), 0, 1 and 12 parents, a page name of 57 letters, 500 letters of text. Nothing left the screen. At 320 px in Hindi with Bigger text the main button takes two lines.
9. **Words:** new lines are short. The longest: "Saved. No alert went out: you've sent 20 messages today. Send it on WhatsApp or copy it.", three short sentences.

**Left as it is:** at 320 px in Hindi with Bigger text the button and the bar take a good quarter of a small screen; the rest scrolls.

## What only a real phone or a person can tell
Whether someone who only uses WhatsApp finds **No class** and later **Class is on after all** · the way to the real WhatsApp and back, one parent after another · one alert on a locked phone, not two · the keyboard and the microphone over the message box · airplane mode in the installed app · whether the iPhone really keeps the place in Remind all after it closed Aangan. Steps 179 to 186 in PHONE-TESTS.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY, redesign:** "R2b part 2, Messages and class times, built 26 Dec 2026: Message, Change time and Extra class are one screen each with one button that saves and tells the parents; a new weekly time can start next Monday; 'Last time' sends the host's own last message again. Next: R3a, the front door."
- **BUILD-SUMMARY, database:** "Two empty columns and new functions. The old app still works with it."
- **BUILD-SUMMARY, legal:** "One phrase more in Privacy › On your phone, inside `launch-1` (lawyer row 80, waiting). Nobody is asked again."
- **PROOF OF WORTH:** "A host's first trial request from a neighbour they didn't know. The app can count first trial requests; whether they knew each other, only the host can say."

## Next step
R3a, in a fresh session, with the same brief and `RUN = R3a`.
