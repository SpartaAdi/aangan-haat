# Handoff · F4 · Build run 3 of 4: the host's daily work (2 Jan 2027)

Branch `claude/determined-lamport-2bsca4`. One push, one pull request, auto-merge with a merge commit. Not seen by Aditya yet. **No database change.** No legal, consent, "Host states" or food-declaration text changed.

**If this run looks wrong on Production, restore `dpl_Ad6CcG18YBagcYMeJF7MPDREt5BQ`** (run 2, PR #69, `b193f60`).

## What a host sees now
1. **Mark attendance.** A child who isn't marked shows their initial in a circle; absent is a clear cross. The button bar at the bottom says what was just done ("Isha · absent") with **one Undo beside it. It stays** until the next change; nothing floats over the list any more. When every mark is saved, a green stamp says "Everyone is marked" with the next step as a button ("Tell absent parents (2)" or "Back to Today"). The stamp never shows while a mark is "Not saved · Retry". Undo after "All present" unmarks only the children that tap marked. It is still there after Today and the phone's Back.
2. **Fees.** A page with more than one batch shows its unpaid fees under the batch's name: "Kathak · 3 not paid yet", with "Remind 3" for that batch. "Remind all 12" per page is where it was. "Said they've paid" is still first. After "Paid" a bar says "Kabir · ₹1,500 paid in cash" with Undo and **"Send a note on WhatsApp"** (Copy beside it).
3. **The payment note.** "Received ₹1,500 in cash for Kabir, January 2027. Thank you! — Meera", to that parent, in the language the reminders use. She sends it herself. Never called a receipt. None for "no fee"; gone after Undo. A paid month on the child's card keeps it.
4. **Students.** "All" shows the children under their batch. "3 parents haven't joined" stands once per batch; a tap opens the names with "Send the link" for each (one parent: the button is right there). A row says only what is special about that child.
5. **Message.** Opens on five choices: No class · New time · Extra class · Holiday · Write my own, with "Last time" below. After a message to a whole batch, "Share to the class group" comes first and each parent second; a message to one or some parents never offers the group.
6. **Orders and jobs.** "Collected" (or "Done") and "Paid" side by side on one row, also on Today. "Paid" opens "How did they pay?"; it marks nothing by itself.
7. **Extra tools.** Every tool has a switch. Switching on keeps her on the list; the row says where the tool is now and offers "Open it now".
8. **Today.** "Your child: Tara · Chess, 5–6 PM" is a link to that child's class (where "Can't come?" is); Back returns to Today in the host view.
9. **Batch card.** Three actions: Mark attendance (on a class day), Message, No class. Under "More": Change time, Extra class, Edit batch. Waitlist and levels keep their rows.

## Where it lives
| What | File |
|---|---|
| Attendance bar, stamp, the one Undo (kept for Back in a `WeakMap` beside the marks) | `src/app/host/attendance/[batch]/[date]/MarkSheet.tsx`, `MakeupSheet.tsx`; `.stamp`, `.name-mark` in `src/app/globals.css` |
| "Paid": state and buttons | `src/app/host/fees/usePay.tsx` (`last`); the bar and the note: `PaidBar.tsx` (loads with the first "Mark paid") |
| The note's sentence | made on the server in `src/lib/fees/items.ts` from the due's own amount and month; `{how}` is filled on the phone by `noteText` (`src/lib/fees/pay.ts`) once she chose UPI or cash |
| Fees in groups | `src/app/host/fees/FeesBoard.tsx` (`fees-batch`, `remind-batch`) |
| "Says paid" on Today keeps its place | `src/app/host/today/Said.tsx`, `SaidRows.tsx`, `Waiting.tsx` (see the trap below) |
| Students in groups | `src/app/host/students/StudentsList.tsx` (`students-batch`, `not-joined`, `send-link`), `StudentFacts.tsx` |
| Message start and the sent screen | `src/app/host/message/MessageFlow.tsx` (`msg-start`, `msg-kinds`), `message/sent/page.tsx` (`msg-group`) |
| Orders and jobs | `src/app/host/food/RecordRow.tsx`, `OrderRow.tsx`, `catalog/JobRow.tsx` |
| Extra tools | `src/app/host/more/tools/ToolsList.tsx`, `src/components/aangan/Switch.tsx` |
| Child link | `src/app/host/today/page.tsx` (`your-child-link`), `src/app/(resident)/activities/[enrollment]/page.tsx` (`?from=today`) |
| Batch card | `src/app/host/students/BatchCard.tsx` (`batch-actions`, `batch-more`) |
| The reminder waits | `src/components/aangan/tools/when-quiet.ts` (`REST_MS`, `[data-undo]`) |

## How it works (read before touching)
- **One Undo.** `MarkSheet` keeps `last = { text, before, fn }`. `before` holds what the changed rows were, so Undo puts back exactly that (after "All present": only the rows that tap marked). The line's place in the bar is there from the start (empty), so the bar never grows over the name she has just tapped. A button with `data-undo` counts as "an Undo is on screen" for the Extra tools reminder.
- **The reminder.** Undo now stays on Mark attendance, so on Today nothing is left to wait for. The reminder therefore rests `REST_MS` (5 s) plus the old moment after it: it never comes sooner than before F4.
- **Paid bar.** `usePay` holds `last`; `PaidBar` shows it until the next payment, Undo or leaving. On Today the "says paid" card goes when its last line is answered; `Said` keeps its place once it was there, and `Waiting` is an empty `display: contents` section when nothing waits, so the bar with Undo and the note stays.
- **Whole batch or not** is decided from the database on the sent screen (everyone active in the batch was told), never from the address.
- **Message rows are real links** (`?kind=cancel|holiday|own&batch=…`), so they work before the page's code arrives; with code, a tap only changes the screen. "Write my own" puts the cursor in the box with the same tap.

## Tests
- New: `tests/e2e/f4-daily.spec.ts` (set-up + F4-1 to F4-10; F4-1, 2, 3, 4, 6, 7, 8 `@critical`), `tests/unit/f4-note-words.test.ts` (never "receipt" or "रसीद"), `tests/unit/ci-parts.test.ts` (five parts; "Merge gate" red when a part fails or is cancelled).
- Phone tests: 1,694 in all (1,672 before), 780 block a merge (764).
- Each new guard was taken out once and its test seen red: six guards, seven tests. (1) Undo after "Mark other … present" made to clear every mark → F4-1 red ("Aarav's own mark stays"). (2) The stamp allowed while marks are unsaved → F4-2 red. (3) "Mark paid" made to mark cash at once → F4-3 red (no "How did they pay?"). (4) The class group offered after every message → F4-6 red (the group after a message to one parent). (5) The paid bar kept after Undo → F4-3 red (bar and note still there). (6) The Extra tools reminder's rest set to 0 → R4b-11 and J6 red ("right after coming back"). All put back; the final build is from the restored code. Not taken out, because the guard is the database's own rule or an old one with its own test: "Remind all" leaves out the fee being marked paid (R5a's guard, F4-3 checks it), an order's "Paid" needs the second tap (F4-7), another family's child (`my_day`'s rule, F4-8 and `r3b-private`).
- Run here before the push: lint and typecheck clean · unit tests as GitHub runs them: **1,269 passed** (123 files) · all database rules on a fresh database: **4,317 passed** (71 files) · **every `@critical` test in GitHub's five parts, a fresh database each:** part 1 (iPhone) 122 passed, 8 skipped as before · part 2 (iPhone) 98 passed · part 3 (iPhone) 161 passed, 1 skipped · part 4 (Pixel) 166 passed, 1 skipped · part 5 (Pixel) 222 passed and 1 failed, R3b-P1, a race in the test itself (see Traps); repaired, then 20 of 20 on the Android engine and 10 of 10 on the iPhone engine (the file four times and twice). Part 1 was first started at 23:56 India time, stood still until midnight and then failed in two tests that had read the old day; run again after midnight it is green (see Traps). Minutes of these parts here, two workers like GitHub: 5.0 · 4.6 · 4.2 · 5.8 · 5.8. · **the 27 touched files whole** (with `phone-layout`, `r5-lines`, `f4-daily`, `r3a-trial`, `r3b-screens`): iPhone engine 257 passed, 2 skipped; Android engine 259 passed · the whole suite once on each engine earlier in the run: iPhone before the test repairs (692 passed, 23 failed, each traced and repaired, the files run again), Android on the final app code (841 passed, 3 failed: R3a2-15 late-evening only, R3b-P1 the race above, S9b-7 once, green on repeat). The whole suite was not run a second time after the last repairs; that is GitHub's job after the merge.

## Changed `@critical` tests: what each checked, what it checks now
None checks less. The screen changed on purpose in each case.
| Test | Checked | Checks now |
|---|---|---|
| `attendance` 5 | a mark shows a message with Undo | the same words and Undo in the button bar ("Undo: Isha · absent"), Undo puts the mark back |
| `parent-attendance` 3 | the Undo message sits above the button bar | the line is inside the bar, Undo is there, and no message floats |
| `parent-attendance` 10 | removing a make-up child says so with Undo | the same, in the bar; no floating message |
| `parent-attendance` "class times live on the batch" | "Edit batch" is on the batch's screen | the same, after opening "More" |
| `fees` 4, `phone-fees` F7 | "… paid by UPI" in a message | the same words in the paid bar |
| `journey-class-host` J1 | Undo of "3 marked present" in a message | the same Undo in the bar; marks go back |
| `r2b-card` R2b-21 | Undo above the open card | paid line, note and Undo inside the card; both gone after Undo |
| `r2b-fees` R2b-1, R2b-2, R2b-5, R2b-9, R2b-11 | paid and Undo through the message | the same through the paid bar; rows are found under their batch's group too. R2b-2 also proves the bar stays on Today when the last "says paid" card goes |
| `r2b-message` R2b2-1 | the other page opens on its form | the other page opens on the five choices; "Write my own" there writes to that page |
| `r2b-message` R2b2-3 | typing before the page's code loads | the same, after "Write my own" by its real link (no code needed) |
| `r2b-message` R2b2-6, R2b2-9 | start on the form; "Last time" on the form | start on the five choices; "Last time" on the first screen, still 3 taps |
| `r5-gaps` R5-5 | a row says "parent hasn't joined" | it is said once per batch; the list behind it names Diya and not Riya |
| `r3b-private` R3b-P1 | what a child's own parent, another parent, the host as a resident and a visitor are sent on Home and on the child's class screen | the same, and the three Home recorders are read once more after the class screen (more is checked). That also ends a race in the test itself: see Traps |
| `s13c-scheduling` S13c-1, `s13d1-events` S13d1-3 | "Turn on" opens the tool's first step | "Turn on" stays on the list; "Open it now" opens the first step |

## Page sizes (KB gz, first load, to the byte; start of this run → now)
Home 160.796 → **160.804** (limit 161.003) · Mark attendance 160.842 → **160.660** (limit 161.100) · Fees 161.085 → **160.796** (limit 162) · Students 158.468 → **159.816** (limit 160) · host Today 159.411 → **159.456** (limit 160) · Message 163.084 → 163.465 · after a message 158.534 → 158.542 · Extra tools 158.383 → 158.559 · a batch's screen 159.365 → 159.373 · a child's class 159.427 → 159.435 · shared by every page 149.459 → 149.467. Largest page: `/admin/drafts/[id]` 166.851 (limit 170). No part that loads on a tap is over 30 KB (the largest later part is PostHog, 52.2 KB, which loads after idle and not on a tap). Students grew by 1.35 KB (the groups and the not-joined line); it has 0.18 KB of room left, so the next change there must save before it adds.

## GitHub's test parts
- **Part 3 of run #444** was cut badly, nothing became slow. Its 167 tests ran here on `main`'s own build: 163 passed, 3 skipped, 1 failed (`r3b-screens` R3b-17 on the iPhone engine, see "Not done"), 9.2 minutes on this machine. The parts were sized by number of tests, and that part held the slowest ones (the Extra tools reminder tests wait out timers: about 22 s each against 6.5 s on average).
- **All parts are cut anew** (`.github/workflows/ci.yml`, the `weights` step), by the seconds each file took here on both phone engines, not by number of tests. **Full suite: 11 parts** (iPhone 1 to 6, Pixel 7 to 11; weights `157:209:69:74:178:160:161:228:68:198:192`), 7.8 to 10.5 minutes of test time each on this machine; by the ratios of run #444 that is about 8.5 on GitHub and at most about 10.5. **Blocking set: 5 parts** (iPhone 1 to 3, Pixel 4 and 5; weights `130:98:162:167:223`): about 9 minutes each for the iPhone parts and 11.5 for the Pixel parts here, which by run #443 is about 7 to 8 and 8.5 to 10 on GitHub (the limit is 14). The old four parts would have been 9.6 · 11.8 · 12.3 · 14.1 here with this run's tests. No part mixes the two phones any more (one engine at a time per database); that is why the Pixel parts are a little longer than the iPhone ones. Checked with `--shard=i/N --list` under the weights: 780 and 1,694 tests, none twice, none missing, every cut between two files.
- **"Merge gate" still waits for every part.** It needs `gate`, `checks` and `e2e` (the whole matrix, `fail-fast: false`) and runs `if: always()`. `tests/unit/ci-parts.test.ts` runs the gate's own shell lines: green for "success success success", red when a part failed or was cancelled (a part that never ran makes the matrix "cancelled" or "failure"). It also holds the number of parts to the number of weights.
- **When the first `main` run after this merge is in, read the minutes of all 11 parts** and of the five blocking ones. If one is over 11, cut again with the method above (seconds per file from the JSON reports, cuts between files, phones apart).

## Traps this run met
- **A card that unmounts takes its Undo along.** On Today the "says paid" card disappears when its last line is answered; the paid bar lived in it. Anything that must outlive a list row needs a parent that stays (`Said.tsx`).
- **Hidden words are still "text" for a test.** `filter({ hasText })` finds words that CSS hides. Use `getByText(...).filter({ visible: true })`.
- **`waitForURL` waits for "load".** In a test that holds the page's code back, use `{ waitUntil: "domcontentloaded" }`.
- **A hard `page.goto` forgets the kept copy.** Back-tests must leave by a tap inside the app, then `goBack()`.
- **A class "today" may be over.** Give a test's class `{ from: "00:01", to: "23:58" }` when a line shows only classes of today.
- **An order row changes its button after the server answers.** Wait for `data-status` before the next tap.
- **The attendance bar at 320 px, Hindi, Bigger text** leaves about three rows of list. One more line in the bar covers the row being tapped. The Hindi for "Tell absent parents" was shortened to one line for that reason.
- **The hour before midnight in India.** Date-sensitive files wait out the last minutes of the day (`notNearIstMidnight`): a run started 23:30 to 00:00 IST stands still with no CPU use, and looks broken. Files that read the day when they load (`attendance.spec.ts`, `f4-daily.spec.ts` through `r2b-seed`'s `TODAY`) then fail after the wait, because the server is on the new day. That is why no push goes out between 22:35 and 00:30 IST. Here part 1 of the blocking set was run again after midnight.
- **Late evening makes time strings longer.** `r3a-trial` R3a2-15 (not blocking) failed twice on the Android engine at 23:15 IST: its class "in 50 minutes" then reads "11–11:45 PM" and stands 10 px under the button bar at 320 px. See "Not done".
- **A recorder that is not read again keeps listening** (`recordResponses`). Signed-in-only pages answer a visitor with 200 and redirect inside the page; the Android engine then never finishes that body, and the recorder fetches it a second time after 10 s. In R3b-P1 an old recorder was still doing that when the test closed its phones: "Request context disposed", 2 of 3 runs here. The app was right. The test now reads its old recorders once more before it closes anything.
- `scripts/ui-audit.mjs` needs a freshly started app after `scripts/ci-supabase.sh` (the sign-in hook's key changes with the database).

## Decisions I made (not in the brief)
1. Undo and the stamp live in the button bar (thumb reach), not on top. Undo stays until the next change.
2. On Today the Extra tools reminder rests about six seconds, as long as the old Undo message stayed.
3. Fees: a batch heading only when a page's unpaid list spans two or more batches. "Remind N" per batch is in addition.
4. Students: groups only in "All" with nothing typed; a search shows plain rows again (with the batch named).
5. Message: "Last time" stays one tap from the start; "Write my own" puts the cursor in the box.
6. Orders: the amber "Not paid" chip shows only while unpaid.
7. Extra tools: turning a tool on and reaching its first step is 4 taps from Today (was 3), because the switch no longer jumps. This is what point 6 of the brief asks.
8. Batch card: Mark attendance, Message, No class. Attendance is every class day, a message most weeks, "No class" when someone is ill; times and an extra class a few times a term; batch details hardly ever.
9. The Hindi button "न आने वालों के माता-पिता को बताएँ (1)" is now "माता-पिता को बताएँ (1)" (one line; it appears only when someone is absent).
10. When everything is marked, the line under "Everyone is marked" says the last change ("11 marked present"), so Undo stands beside what it takes back.

## Aditya's answers of 2 Jan 2027 (also in `DECISIONS.md`)
| | What | Answer |
|---|---|---|
| ★ F2-d | One line "why sign in" before a trial request, on the sign-in screen, not on the trial sheet | yes, run 4 |
| ★ F3-a | Cancel on the first sign-in screen asks when a trial waits. No account exists there, so the question doesn't say "delete" | yes, run 4 |
| ★ F3-c | A price on a kitchen's row, only from dishes that are switched on | yes, run 4, with "Cooking today" |
| ★ F3-b | Cancel works before scripts arrive | later |
| ★ F3-f | 60 listings, then "Show more" | later, near 100 listings |
| ★ F3-e | Five blocking test parts | yes; built in this run |
| ★ F2-a, F2-b, F2-c, F3-d | Sign on the event page; a changed name in my alert; paler poster; single sentences | no answer yet |

Refused for good: attendance without Undo, a promise that marks work without internet, a large child card on Today, Payments merged into Orders, a class note, "three absences in a row".

## Waiting for a yes
★ F4-a to ★ F4-g in `docs/plans/fable/PLAN.md` part 14.

## Not done, said plainly
- **The commits are by point, but each point was not built and tested alone.** The eight points were built and tested together, then committed point by point.
- **GitHub's minutes are estimates** from this machine's seconds and the ratios of runs #443 and #444. Read the real ones after the first run.
- **R3b-17** (`r3b-screens`, longest names at 320 px, not blocking) failed once here on `main`'s own build (iPhone engine, in part 3 of #444's cut) and passed three times on this run's build. Cause not found; it may depend on the time of day. Watch it in the first `main` run.
- **R3a2-15** (`r3a-trial`, not blocking) fails late in the evening in India on the Android engine: "11–11:45 PM" is longer than "5–5:45 PM" and the line stands 10 px under the button bar at 320 px. It passes at other hours. It is a real, small layout fault of run 2's screen at that hour, not of this run. Not repaired here.
- **S9b-7** (save heart after Back, Android engine) failed once and passed on repeat. Not examined.
- **A child in two batches counts twice in "63 students"** on Students (so before this run too). ★ F4-f in PLAN.md part 14.
- **The host's evening from start to end** was done as one sequence by the tests in English (`f4-daily`, `journey-class-host`) and looked at screen by screen in Hindi with Bigger text at 320 px; not as one unbroken manual session in Hindi.
- **Data looked at by hand:** 3 batches of 12, 10 batches with 62 children (two with the same name in one batch, one child in two batches, a 44-letter batch name), and the worst-case set (30 children in one batch, 60-letter page name). 0 and 1 student, nobody joined and everybody paid are covered by tests, not looked at again by hand.
- **Not on a real phone.** Everything ran on the iPhone and Android engines here. Steps 253 to 257 are Aditya's.

## Run 4 (from DECISIONS.md)
Share cards, certificate, My classes, "Cooking today", quick orders, my alerts, and the three "yes, run 4" rows above (★ F2-d, ★ F3-a, ★ F3-c). Not started. First: Vercel's status on this run's merge (`CLAUDE.md` rule 18), then the minutes of all GitHub parts (five blocking, eleven in the full run). ★ F3-c needs one additive migration with its permission test.
