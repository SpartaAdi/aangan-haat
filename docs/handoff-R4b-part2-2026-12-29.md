# Handoff · R4b part 2 · Computer, poster, certificate, one tip, the neighbour test (redesign, the last build run) · 29 Dec 2026

## Active context
R4b part 2 is **built; its PR waits for the "Merge gate" with auto-merge on.** **No migration.** Nothing changed on a legal page; `launch-1` and `child-5` stay. Aditya's answers (28 and 29 Dec) are at the top of `PLAN.md`. **No build run of the redesign is left.** Next: Aditya's phone steps and the neighbour test, `/review-animations`, then a repair run for what they find, then the last run of the pre-launch audit. Each only when Aditya says so.

**Way back if this run looks wrong:** restore Vercel deployment `dpl_CeSyUxWSanSVY9TCgU7pkg7gjFPp` (commit `2a5342d`, the merge of PR #62). The database is the same before and after, so the old app works with it as it did yesterday.

## Acceptance
| Criterion | Result |
|---|---|
| Rail from 1024 px, same tabs and words; never both, never neither; none on paper | PASS (D-1: made narrower and wider, a tablet turned, printed) |
| Today in two columns, Students beside the open student, Fees as a table, Home in three columns | PASS (D-2, D-3) |
| **Below 1024 px every screen stays exactly as it is** | PASS. 20 screens, old app and new app side by side with the same host, compared to the pixel: 390 px in English and in Hindi with Bigger text, 14 of them at 1023 px, 6 on the iPhone's engine at 320 px. The only differences are the poster (on purpose) and my test address in the link. The comparison found one hairline too many in Fees; it is gone and has a test |
| The same address shows the same thing on both; Back works on both | PASS (D-3, D-4) |
| The open student follows the permissions of the student's own screen, closes at sign-out | PASS, `@critical` (D-5: another host, the child's parent, a signed-out visitor get nothing) |
| Poster: every line, tower or clubhouse only, no child's photo, the code scans from the PDF | PASS (`poster.spec.ts`; read back from the finished PDF in English and Hindi, short and longest names) |
| Certificate: same words, first name only, only that parent; nothing while Events is Off | PASS, `@critical` (S13d2-3, 10, 11, both phones) |
| One tip on a quiet Today, at most every 15 days, no class within the hour, in the queue; else Today as now | PASS (T-1 to T-3). **On Production all 8 tips are drafts:** nothing shows until Aditya publishes one |
| The reminder waits for "Undo" (★ R4b-b) | PASS (R4b-7, 11, 12). **Seven guards taken out one by one, each time red:** touch, key, wheel, Back, app put away, the line still there, the pause after it |
| S13c-13 leaves out complete record ids and nothing else | PASS, `@critical`, both phones. Its proof has three new lines that turn it red |
| `TRY-IT.md` for the built app, safe, ₹0 | PASS for the guide, the data and the walk-through (all six tasks, both phones, English and Hindi, twice in a row). **PARTIAL for the preview itself:** the preview of this branch exists only after the push, so three things are looked at right after it and stand in the session's report, not here: the address answers, its security header names the preview's database and no other, and the fresh start runs there once. **No person has signed in there yet, so the mail with the code is untried.** Do that first, before a neighbour sits beside you |
| The lost tap | A cause found in the app and repaired; one of the two recorded losses is not explained. See below |
| Speed on a slow phone | PARTIAL. Every on-tap piece under 0.3 s; "Turn on" to the tool's first step 0.46 s. See below |
| Sizes (KB gz, before → after, same machine) | PASS. Home 161.046 → 161.005 (161) · Mark attendance 161.121 → 161.101 (161.10) · host Today 159.37 → 159.47 (160) · My page 162.45 → 162.50 (163) · Fees 160.69 → 161.22 (162) · Students 158.68 → 158.66 (160) · Extra tools 158.55 → 158.53 (160) |
| This run's rows in part 19 checked in the running app | PASS. **Missing lines: none** (`R4b-rows.md`) |
| No hard-coded words, `en` and `hi` complete, nothing cut off with Bigger text | PASS (D-6, `phone-layout` whole) |
| All `@critical` green on both phones, database rules, unit tests | PASS. Four parts as GitHub cuts them, each whole on a brand-new database: iPhone 13 154 and 175 passed, Pixel 5 175 and 162 passed, 0 failed, 10 skipped as before. 4,256 database rules, 1,168 unit tests (the way GitHub runs them), lint and types: green. `phone-layout` whole: 13 and 13. Part 2 was run twice: the first time 3 alert tests were red because my start script gave app and tests two different `FAKE_PUSH_LOG` files; the alerts stood in the app's file, with the right words |

## What a phone downloads, before and after (390 px, signed in, until nothing more comes)
| Screen | Code | Style |
|---|---|---|
| Home | 16 files, 175.5 → 175.5 KB | 15.5 → 17.3 KB |
| Students | 16 files, 175.2 → 175.3 KB | 15.5 → 17.3 KB |

`Beside.tsx` (0.8 KB), the only code just for a wide screen, isn't among them; it comes when a student is opened at 1024 px or more. The wide look itself is `src/app/wide.css`, 1.8 KB for everyone, kept by the phone after the first visit.

## How it works (for the next session)
- **`src/app/wide.css`** holds the whole wide layout, inside `@media screen and (min-width: 1024px)` and only where the bar of tabs is on the page (`html:has(nav.pb-nav)`). The same HTML serves both widths. `docs/DESIGN.md` §4 says how to add a screen.
- **The open student:** `StudentCard` stands in a sheet or, from 1024 px, in `Beside`. Same component, same question to the server, same rules. The address gets `?s=` without a new step in the history.
- **On-tap files share names** (`webpackChunkName`): each file of its own costs about 14 bytes on every page. Only group parts that are never needed alone: a grouped part can bring along code the page already had (the Face ID card grew by 0.7 KB that way and is alone again).
- **The reminder and "Undo":** `whenQuiet` waits until the line is gone and 0.8 s more. Any touch, key, wheel or leaving stops it for this visit to Today, and it doesn't count as asked. `TodaySpot` watches from its first moment, not only once the reminder's own code has arrived.
- **Tips:** `TipSpot`, last in the queue. The phone remembers only that a tip was shown or closed, and when. No analytics.
- **Fresh start for the neighbour test:** `.github/workflows/try-it.yml` runs `supabase/try-it.sql`. It uses the preview's own secrets, stops unless it finds the preview's sample hosts, and stops above 20 real accounts.
- **`db-push.yml`** updates the preview database for `claude/**` branches now. It had listened to `seg/**` only, so the preview had stood still since 26 Dec.

## Decisions not in the brief
- **Wide layout, ten cases** where the plan or prototype and the real screens differ: PLAN.md part 7, "Wide layout: what the plan said, what was built". No case changes a phone screen.
- **My page and Mark attendance** are wide too: the prototype draws them so.
- **Sheets become a window in the middle** from 1024 px.
- **No student opens by itself** on a wide screen.
- **The signed-in account becomes "Meera Iyer"** at a fresh start, so that no neighbour needs an account, a number or a code.
- **A sleeping preview database** gives a yellow note instead of a red cross.
- **Usage counting is off on previews** (`isPreviewHost`), so a neighbour's test doesn't land in the real numbers.

## Better than the plan (level 1)
| Before | After |
|---|---|
| Set-up: "Sending photo 1 of 2…" went away and everything below jumped up 30 to 57 px, under the finger | It stays as "2 photos sent". Old app: 13 of 25 taps at that moment lost; new app: 0 of 28 |
| The reminder didn't notice a touch in the first split second on Today | It does |
| Printing any screen printed the bar of tabs too | No tabs on paper |
| Poster: "Preview, don't print" lay over the name | It stands beside the code |
| Hindi: 14 sentences ended with a full stop, all others with "।"; one "रद्द करें" beside "कैंसल करें" | One way everywhere |
| Your services: "Save item" saved the place, and then "Save item ✓" | "Save", then "Saved." |
| An empty Home spoke of "listings" | "Pages appear here as soon as the first one goes live." |

## The lost tap
- **The probe sees lost taps:** with a fault built in on purpose it reports 30 of 30 on Students and 19 of 30 on Mark attendance.
- **Students and Mark attendance are clean:** 0 lost in 120 and 81 taps at shifted moments. Mark attendance never reads its screen again; Students does only when the host comes back to the app.
- **Found in the app:** the jump on the flat screen (above). It explains "MyGate screenshot wasn't chosen".
- **Not explained:** "Next did nothing". "Next" is in the fixed bar at the bottom and doesn't jump with the page. When "Later" goes away beside it, "Next" moves by about 48 px; that could be it, but it was never seen. So it isn't called solved.
- **The probe:** `scripts/probes/lost-tap.mjs`, how to run it is in its first lines. Not part of any blocking check.

## Speed (Pixel 5, Fast 4G, processor 4× slower, from the tap, middle of 3 to 5)
| What | Time |
|---|---|
| More → Extra tools, first line | 0.25 s (first time 0.53) |
| **"Turn on" → the tool's first step** | **0.46 to 0.48 s: over 0.3** |
| **Offer card, "Turn on" → first step** | **0.43 s: over 0.3** |
| The reminder after its planned pause | at once |
| Student card on a phone | 0.28 s (something shows after 0.08) |
| Poster, the other language | 0.21 s |

"Turn on" makes two trips to the server, first to save, then to open. The trips alone cost 0.3 s on this network. The switch itself moves with the tap. **Tried and taken out again:** saving and opening in one trip (the server sends the next screen along with the answer). It took 0.41 s instead of 0.48, from an offer card 0.37 instead of 0.43: still over 0.3, and when the server can't fetch the next screen the whole app would load again and "Undo" would be lost.

## Tests I changed: proves before / proves after
How a test finds things changed, not what it proves. No test was deleted, skipped or loosened. ⭐ = `@critical`.
| Test | Before | After |
|---|---|---|
| ⭐ `s13c-waitlist-pause` S13c-13 | "1507" stands nowhere in the host's page | the same, without complete record ids (Aditya's yes, 28 Dec) |
| ⭐ S13c-13 proof | a real number turns it red in 4 ways, code files are left out | the same, plus "A3-1507" right beside an id, "1507" alone as text, "1507" as a value in a script's data |
| `s13b-levels` S13b-3 | no price, no lock on the levels tool | the same, plus "Only the child's own parent sees it" while the tool is Off |
| `r4b-tools` R4b-6 to R4b-9 | when the reminder comes and stays away | the same; they wait until "Undo" is gone first |

New: `desktop.spec.ts` (6, one `@critical`), `poster.spec.ts`, `calm-tip.spec.ts` (3), `r4b-tools` R4b-11 and R4b-12, unit tests for the tip's rhythm and the preview's analytics guard.

## Left as it is (seen in the last look, not worth a change now)
- **Every screen was opened in every role** (host of a class, of food, of services; parent; guest; admin): 1280 and 390 px in English, 320 px in Hindi with Bigger text (admin is English only). No dead end, none wider than the phone, no raw text. Corrected: "Save item" under "Where" on Your services is now "Save"; after saving it says "Saved." and no longer "Save item ✓"; three admin lines named screens that have other names now.
- **"A listing or host"** in Help › Raise a complaint, and "It wasn't what the listing said": the word "listing" stands nowhere else in the app. It names a kind of complaint, next to the legal text, so I left it.
- **Ten batches with numbers in their names** stand as Batch 1, Batch 10, Batch 2. As before.
- **Admin › Tips on a phone** has narrow columns. Admin's look wasn't part of the redesign.

## What only a real phone or a person can tell
Whether the poster looks right from a real printer and scans under lobby light · whether a host with a laptop understands the student beside the list · an iPad turned in the hand · whether the pause before the reminder feels calm or slow · whether the mail with the code reaches Aditya on the preview · and everything in `TRY-IT.md`. Steps 227 to 234.

## Open threads
- **First check of the next session:** the merge of this PR, the full `main` run with the minutes of all 8 parts, "Try it · fresh start" under Actions, the preview's database update.
- **Aditya:** publish a tip (Admin → Tips) if one should show · `SENTRY_DSN` in Vercel · the private backup place · `/review-animations`.
- **★ R4b-a, ★ R3a-a, ★ R4a-a, ★ R4a-b** wait for Aditya. **★ R3b-a** waits for a real host. **★ R2a-a** only together with Events.
- **Lawyer:** rows 77 to 85 are waiting; **78 (allergen words) before launch.**
- **By December 2027** add the festivals of 2028 (`src/lib/host/festivals.ts`).
- **Lesson · compare old and new to the pixel.** A hidden first row gave the second one a hairline. No test and no look at the pictures had found it.
- **Lesson · check that the server runs the build you think it does.** An old process answered with new files missing, and a good screen looked broken.
- **Lesson · a new test must stand alone on a full Home too.** Two of mine were green alone and fell when other files had run before them: one measured cards while they slid in, the other met another file's 38-letter kitchen name. Run new files after others on the same database, and each new test three times.
- **Lesson · measure a list before something in it is answered.** A paid row leaves while it is being looked at.
- **Next free:** phone step 235, lawyer row 86.

## Screens: `aangan-ui` §7 self-audit (320, 390, 1024, 1280 and 1440 px, English, Hindi, Bigger text, WebKit and Chromium)
1. **Non-negotiables:** hold. No new number, no badge, no price. The certificate has a first name only.
2. **Host screens:** three big actions as before; a computer needs no more taps than a phone.
3. **No dead ends:** an empty right half says what will stand there.
4. **Buttons say what happens:** unchanged.
5. **Photos:** none new.
6. **Value before label:** the fee table puts the sums under each other to the last digit.
7. **Motion:** the window and the open student fade in 0.12 to 0.2 s, transparency and size only, still with reduced motion.
8. **Tried to break it** (`break-ui`): no batch, a batch without students, one child, 62 students in 10 batches; the longest names the database takes; 0 and ₹93,000; Hindi with Bigger text at 1024 px. Broke and was repaired before this handoff: names in the fee table split at 1024 px; the longest names on the poster needed a smaller size; one hairline too many in Fees. `animation-performance`: nothing in this run animates a size or a place, only transparency and scale; the frame rate on a real cheap phone wasn't measured
9. **Words:** the longest new sentence has 11 words.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY, redesign:** "R4b part 2, the last build run, 29 Dec 2026: on a computer the same app uses the width; poster and certificate in the approved look; one tip on a quiet Today; the reminder waits for Undo; a safe preview with invented people for the neighbour test. Next: phone steps, neighbour test, repairs, last audit run."
