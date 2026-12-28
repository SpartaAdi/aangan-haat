# Handoff · R4b part 1 · Extra tools, offers and the reminder (redesign, run 9 of 9, first half) · 28 Dec 2026

## Active context
R4b part 1 is **built; its PR waits for the "Merge gate" with auto-merge on.** **One migration** (`20270118100000_r4b_host_extra.sql`): the approved table `host_extra` and functions; no other table touched, no changed data. New words in Privacy (lawyer row 85), inside `launch-1`. Aditya's answers (28 Dec: "Go with the defaults") are in `PLAN.md`, at the top. The next step is **R4b part 2 · desktop, poster, certificate, `TRY-IT.md`**, in a fresh session, only when Aditya says so. It is the last build session of the redesign.

**Way back if this run looks wrong:** restore Vercel deployment `dpl_EhtXWr8EAU9KZfwHVqBR64nACRZo` (commit `65d9418`, the merge of PR #61). The database may stay as it is: the old tables stay and are kept in step in both directions, so a tool turned on in the new app is on in the old one too. **One limit:** the old app knows one "Scheduling" switch for three tools. A host who has only one of the three On sees all three while the old app runs.
**The old app was run on the new database:** 196 of its own tests passed (attendance, fees, trials, privacy, admin, closing a page, all extra tools, More, poster, food). Two fell and neither is the app: S13c-17 writes "Scheduling" straight into the old table, past the old app's own switch, which no host can do; S13c-7 pressed Save on the screen it was leaving (a race in the test, older than R4b; run again on the same new database it passed).

## Acceptance
| Criterion | Result |
|---|---|
| Every line of part 1 in PLAN.md and the brief is built | PASS. Items 5, 6 and 7 of the brief (desktop, poster and certificate look, `TRY-IT.md`) and the tip on a quiet Today are part 2 (Aditya's answer 4) |
| This run's rows in part 19 checked in the running app | PASS for part 1. `docs/plans/redesign/R4b-rows.md`. **Missing lines: none.** Old and new sentences compared by script; 27 went on purpose (R4b-rows.md says where to), 4 were reworded |
| `host_extra`: only the owner reads or writes | PASS, `@critical` (R4b-1: signed out, a parent, a neighbour, another host) and 413 lines of database rules |
| In Download my data, goes with the account, in `docs/RETENTION.md` | PASS (pgTAP) |
| Turn on opens the tool's first step; "New" until opened once; 3 taps from More | PASS (R4b-2, counts the taps) |
| Nobody loses a tool; hiding deletes nothing | PASS (R4b-3, S10d-8, S13c-8) |
| Offers: the moment of need first, one question in a visit, three answers | PASS (R4b-4, R4b-5) |
| The reminder: not before day 14 and 5 days of use, not on opening the app, not on Mark attendance, not offline, not while a trial or a parent's note waits; 15 days, 30, stop; "Don't remind me" is final; no reason, no reminder; only her own records | PASS. The database's clock is moved in pgTAP; the screen's part in R4b-6 and R4b-7. **Each guard was taken out once on purpose and the tests turned red** |
| Today never grows | PASS (R4b-9: with every tool On the same words, buttons and height) |
| A tool whose admin switch is Off is never shown or named, in the app or in the data sent | PASS, `@critical` (S13b-1, S13b-F1, S13d1-1; now also the page's own data, not only the screen). ★ R4b-a below says what that doesn't cover |
| Never "locked", "unlock", "upgrade"; no padlock; "Free, like everything here." once | PASS |
| No hard-coded words; `en` and `hi` complete; nothing cut off with Bigger text | PASS (R4b-10 with the longest names the database takes; `phone-layout` whole, both phones) |
| Sizes (KB gz, before → after, same machine) | PASS. Extra tools 155.7 → 158.5 (limit 160) · Home 161.045 → 161.049 (161) · host Today 159.2 → 159.4 (160) · My page 162.3 → 162.5 (163) · **Mark attendance 161.10 → 161.12** (12 bytes: the list of on-tap parts is longer; its own code is the same) · Extra class 163.4 → 163.8 · batch form 164.8 → 165.2 · Fees 160.6 → 160.7 · Orders 157.8 → 157.9 · Message 163.0 → 163.2 · the question itself, on tap: 8.0 with what it shares (10) |
| All `@critical` green on both phones; main jobs walked in WebKit | PASS. All 674 `@critical` runs of the whole suite, in the four new parts, each on a fresh database: **664 passed, 0 failed, 10 skipped** as before (Face ID needs Chromium's test device, live Firebase its key); 7.0 · 6.6 · 6.7 · 4.8 minutes here. The touched files whole: iPhone 13 (WebKit) 113 passed, Pixel 5 all passed; 120 older tests that use the old tables passed on Pixel 5, their files on iPhone 13 too. `phone-layout` whole on both phones. `r3a-trial` also as if it were late in the evening: 18 and 18 |
| Database rules | PASS. **4,256 on a brand-new database** (138 new) |
| The app is whole | PASS |

## How it works (for the next session)
- **The app holds the list of tools** (`src/lib/host/tools.ts`), the database a short name for each host. `toolDoors` (`tool-doors.ts`) says where "Turn on" leads and where the tool lives.
- **`host_extra`**: one row for each tool a host has touched, and one row `reminder` for the rhythm. The first read (`host_extras()`) fills it from the old tables; a trigger keeps the old ones in step. A tool behind Aangan's own switch isn't in the answer at all while that switch is Off.
- **All timing is in the database** (`private.extra_may_ask`, `host_extra_reminder`), so no phone's clock and no second phone can ask too early. Tests move it with `private.clock()`.
- **Two ways to ask, one memory:** `ToolOffer` (a card on the screen of the job) and `ToolReminder` (a small sheet on Today, only after coming back from a job in the same visit). Both go through R1's queue (`PromptSpot`, `queue.ts`). "Don't remind me" ends both, for every tool.
- **The question's code loads only when there is a reason.** That is why Home, My page and Mark attendance keep their size. A test that looks at once sees nothing: use `staysAway()` in `tests/e2e/extra-tools.ts`.
- **The app goes live a few minutes before its database update.** Until then `host_extras` is missing and every tool counts as On, without "New" and without a question.
- **Festivals** (`src/lib/host/festivals.ts`): 13 days of 2027 from the government's own list (DoPT, 16 July 2026). **By December 2027 somebody must add 2028**, or that reason stays silent. Nothing else breaks.
- **Nightly clean-up:** a row in `host_extra` protects its account, as decided; only hosts have one.

## Decisions not in the brief
- **Five of Aditya** (PLAN.md): the Privacy words · 14 days from this release · the midnight repair · two parts · four replaced reasons.
- **"Scheduling" is three tools:** Waitlist, Second class, Pause a fee. A host who had it On keeps all three.
- **Turning a tool Off by hand lets it rest 30 days** before it may be suggested again.
- **A tool that is On but unused for a month** gets one offer to hide it. "Keep it" is final. (Part 12's own idea; same queue, same rhythm.)
- **`tool_turned_on` never names a tool behind Aangan's own switch.** The count would otherwise tell that it exists.
- **The four blocking parts are cut anew** (`.github/workflows/ci.yml`): 161:176:175:162 of 674 instead of equal parts, because the first took 12.0 minutes on PR #61 and the last 7.5. `roster.spec.ts` on the iPhone moved from part 1 to part 2, and no part mixes the two phones any more. The full run: R4b's ten new tests go to parts 3 and 7, every other cut stands where it stood. Nothing was removed.

## Better than the plan (level 1)
| Before | After |
|---|---|
| "Turn on" without a connection did nothing, and said nothing | "Couldn't save. Try again." stands where you tapped, and the card stays |
| "Hide it" closed the question without a word | "Off. Nothing is deleted." |
| A tool that is on said only "On" | The line says where it lives: "On the batch", "In Orders" |
| With no tool on, More named "Waitlist, poster and more" to everybody | It names tools this host can really have |
| Three answers broke into two rows on a 390 px phone | One row |

## Tests I changed: proves before / proves after
How a test finds things changed, not what it proves. No test was deleted, skipped or loosened. ⭐ = `@critical`.
| Test | Before | After |
|---|---|---|
| ⭐ `r2b-card` R2b-22, 24, 25 | left, Undo, Move into a full batch, Edit: their checks | the same checks, word for word; between a change and the next address they wait until the list has been read again |
| ⭐ `r4a-live` R4a-20 to 24, 27, `r4a-setup` R4a-8 (through `sendFlat()`) | the way to a sent page, 27 taps | the same, the same number of taps; the flat is filled in once the picked photos have arrived |
| ⭐ `passkeys`, ⭐ `r4a-live`, `s9b-speed` (through `watchRequests()`) | their checks | the same; the wait can no longer end too early |
| ⭐ `r3a-trial` R3a2-1, 2, 4, 6, 8, 9, 12 | the trial is sent once, for the first class that is still open, which is today | the same; the first open class is today, or from 22:45 on tomorrow (Aditya's answer 3). No waiting any more |
| ⭐ `r3a-trial` R3a2-3, 5, 7, 10 | their checks | the same checks; only the shared set-up changed |
| `r3a-trial` R3a2-11, 13 to 18 | their checks | the same |
| ⭐ `s13b-levels` S13b-1 | admin Off: no offer, no switch, no row, 4 others stay | the same with 6 others, looks five times for the offer, **and the page's data doesn't name it (new)** |
| ⭐ `s13b-families` S13b-F1 | admin Off: no row | the same, and not in the data (new) |
| ⭐ `s13d1-events` S13d1-1, S13d1-3 | admin Off: no row; On: one tap, then "Your events" | the same, not in the data (new); the tap now opens Your events by itself |
| ⭐ `s13c-scheduling` S13c-1 | Off by default, no choice in Extra class; On is one tap and is saved | the same for "Second class", and the tap opens Extra class with the choice |
| ⭐ `s13c-waitlist-pause` S13c-11 | Off: no waitlist for parents; one offer; Not now hides and is saved; Turn on opens the waitlist | the same, plus: it stays away on the next visit, rests 15 days, and the other two tools stay Off (new) |
| ⭐ `s-ia-more` 2 | every tool Off for a new host; Discounts On shows the discount part, Off hides it | the same, six tools instead of four switches |
| `s-ia-more` 3 | the card "Want more tools?" on Today · the month, ratings and settings on My page | My page as before. The card is gone on purpose (PLAN 19c); what took its place is in R4b-4 to R4b-7 |
| `s13c-scheduling` S13c-7 | a marked class can't be removed | the same; it now waits for the "Remove" screen before it presses Save. Without that it could press the button of the screen it was leaving |
| `s10d-host-home` S10d-8, S10d-10; `s11a-f-extras`; `s13b-*`, `s13c-*` (the other ones) | as before | the same, on the new screens |

New: `r4b-tools.spec.ts` (10, one `@critical`), `extra-tools.ts` (helpers), `r4b_host_extra.test.sql`, unit tests for the list, the festivals, the reasons and the screen.

## The PR's first check was red (#429, 28 Dec 2026): a chance hit, not a leak
Part 2 fell on ⭐ `s13c-waitlist-pause` S13c-13, iPhone 13. That privacy test searches the host's whole page for "1507", the flat of the test's parent. It found it once, in our own stopwatch line (`perf-trace`): the test server had been running for 231**507** milliseconds. The flat was nowhere in the page, and that line isn't sent in Production at all. It has nothing to do with Extra tools; any PR could have met it.
- **Reproduced** with the same number forced: the same test falls on the same line. With the repair it passes.
- **Repaired at the source, the check is untouched.** `src/lib/perf/trace-json.ts` writes such a number with a point (`231.507e3`, the same number to every reader). It still stands in the page and is still searched; a flat inside a text is still found (unit test). `randomMobile()` in `tests/e2e/helpers.ts` never makes a mobile with "1507" in it.
- **What is left:** four random record ids in the same page can hold "1507" by chance, about once in 500 PRs. `r3a-trial.spec.ts` already leaves ids out of its search. Doing the same here would change a `@critical` check, so it needs Aditya's yes.

### A second one, found while checking the repair
⭐ `r2b-card` R2b-22 (iPhone 13) fell once here, not on GitHub: "interrupted by another navigation". The test is from R2b, its file was not touched by R4b.
- **Cause:** after "Left the class", Undo, Move and Save the app reads the list again in the background. The test opened the next address at that moment. WebKit cuts the request off, Next.js then opens the page by itself, and the two collide. Data and buttons are right; Chromium doesn't mind.
- **Reproduced** by slowing only that one request by 1.5 seconds: R2b-22 and R2b-25 fall every time. With the repair the whole file passes with the same delay.
- **Repaired in the test only:** it waits until the list has been read, in four places (R2b-22 twice, R2b-24, R2b-25). Every check is unchanged.
- **The shared counter `watchRequests()` had a flaw:** a request that began before the counting was subtracted when it ended, so the wait could stop too early. It now remembers the requests themselves. Used by `passkeys`, `r4a-live`, `r4b-tools`, `s9b-speed` and now `r2b-card`; it can only wait longer, never shorter.

### A third one: a tap that got lost while setting up a page (R4a's screens)
A stress round here (the files that use the counter, three times each) found ⭐ `r4a-live` red in 2 of 41 runs through the flat screen on iPhone 13 (GitHub has not met it yet): once "MyGate screenshot" wasn't chosen, once "Next" did nothing, with everything filled in.
- **What is certain:** in both recordings the tap fell on the very moment the last picked photo had arrived and the screen was read again. The paper was never sent, so nothing half-done was stored. Every other tap worked.
- **What isn't:** why WebKit drops it. The jump of the screen isn't the reason (measured: 1 px, and the tap counted). 136 runs that aimed at the moment hit it once.
- **For a host:** the second tap works, and "Next" names what is missing. A test fills in the flat in half a second, a person needs far longer, so the photos are normally up by then.
- **After the repair:** 63 of 63 runs through that screen green on iPhone 13.
- **Repaired in the test only:** `sendFlat()` in `tests/e2e/setup-helpers.ts` waits until no photo is left on the phone. Checks and the count of 27 taps are unchanged.
- **For the next session (part 2, the last look):** try on `/host/students` and Mark attendance whether a tap can get lost while a screen is read again. If it can there too, it is worth a repair in the app.

## Speed with a lot of data
Pixel 5, this machine, no slowed network: 2 class pages and a kitchen, 10 batches, 300 students, 36,600 attendance marks. Every host screen opened in 0.26 to 0.51 s. "Turn on" to the tool's first step: 0.6 s. "Done" on Mark attendance to the reminder on Today: 1.0 s, and Today is usable before it.

## Open threads
- **First check of the next session:** the merge of this PR, its database update on Production, the full `main` run and the minutes of all 8 parts, the four blocking parts with their new cut, the newest nightly backup, and **the first nights of the clean-up of half-finished sign-ups** (first run 29 Dec, 03:00 IST): how many accounts it deleted, by count only. It should be none. If not, tell Aditya first.
- **★ R4b-a · Send only the words a screen needs** (PLAN.md). Everybody who opens Aangan gets every sentence of the app once: about 59 KB in English, 71 KB in Hindi. It was so before the redesign and isn't in our page sizes. It also means that the *words* "Levels and badges" stand in that dictionary while the tool is Off; no list, row or answer names it. My advice: yes, after the neighbour test, as a session of its own.
- **★ R4b-b · The reminder waits for "Undo"** (PLAN.md). The sheet covers "2 marked present · Undo" while it is open. The class can still be changed under "Marked today". My advice: leave it, watch for it in the neighbour test.
- **★ R3a-a, ★ R4a-a, ★ R4a-b** still wait for Aditya. **★ R3b-a** waits for a real host. **★ R2a-a** only together with Events.
- **Part 2:** the rail above 1024 px, Today in two columns, Students beside the open student, Fees as a table, Home in three columns (it must cost a phone nothing) · poster and certificate in the approved look · one tip on a quiet Today, at most every 15 days · `TRY-IT.md` for the built app · a last look for anything that still reads like the old app. The rows stand in R4b-rows.md, marked "Part 2". After it: `/review-animations`, which only Aditya can start.
- **Lawyer:** rows 77 to 85 are waiting; **78 (allergen words) before launch.**
- **Aditya:** `SENTRY_DSN` in Vercel; the private backup place.
- **Lesson · "it stays away" again.** The first version of R4b-7 looked right after the page stood still. The sheet's code came half a second later, so the test stayed green with the rest period taken out. `staysAway()` looks five times. Take the guard out once and see it red, every time.
- **Lesson · a short number in a page's source, third time** (a build file's name, #413; now a stopwatch, #429). A new number that changes with every request must not be able to show four digits side by side, or the test takes a longer secret.
- **Lesson · after a change, wait for the background reading before you open an address:** `const read = watchRequests(p)` before the tap, `await read()` before the next `goto`. Start it before the first change of the test.
- **Lesson · a toast can be missing offline.** Its code loads on first use. A failure message that matters without a network must be part of the screen.
- **Lesson · "one question in a visit" is kept in `localStorage`** (`aangan.prompts.v1`). A test or a picture that wants a second question calls `newVisit()` first.
- **Trap · no push between 22:35 and 00:30 in India (17:05 to 19:00 UTC).** The trial tests no longer wait, but classes "that began 30 minutes ago" still fall together just after midnight.
- **Next free:** phone step 227, lawyer row 86.

## Screens: `aangan-ui` §7 self-audit (320, 390 and 1280 px, English, Hindi, Bigger text, WebKit and Chromium)
1. **Non-negotiables:** hold. Facts only: "Dance is full: 12 of 12", "Aarav and Anaya are from one family". No price, no "premium", no scarcity.
2. **Host screens:** Extra tools has one small button in each row; an offer has one violet button.
3. **No dead ends:** a tool that is Off names Extra tools; an offer that can't be saved stays and says so.
4. **Buttons say what happens:** "Turn on", "Hide it", "Keep it".
5. **Photos:** none on these screens.
6. **Value before label:** the tool's name, then one line.
7. **Motion:** the approved sheet and press feedback only, transform and opacity, still with reduced motion.
8. **Tried to break it** (`break-ui`): the longest batch and child names the database takes, Hindi with Bigger text at 320 px, all tools On, none On, "Not now" tapped twice, no connection.
9. **Words:** every sentence has at most 12 words; the reminder has two.

## What only a real phone or a person can tell
Whether a suggestion helps or annoys in daily use · whether "Turn on" and "Don't remind me" are understood by someone who only uses WhatsApp · pulling the small sheet down with a thumb in the installed app · whether hosts find a tool at its new place without looking under More. Steps 219 to 226 in PHONE-TESTS.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY, redesign:** "R4b part 1, Extra tools, built 28 Dec 2026: one switch each for 8 tools (3 more behind Aditya's own switch), each on the screen of its job; one suggestion in a visit, only with a reason from the host's own records, never on opening the app; 'Don't remind me' is final. Next: R4b part 2, desktop, poster, certificate and TRY-IT."
