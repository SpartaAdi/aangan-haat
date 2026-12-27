# Handoff · R3a part 2 · The host's page and the trial that remembers (redesign, run 6 of 9) · 27 Dec 2026

## Active context
R3a part 2 is **merged (PR #57, `86d1eaa`, 27 Dec 2026 01:26 IST) and live since 01:28 IST**; a small repair PR for two tests follows it (tests and docs only). **No migration.** Two phrases in Privacy, both approved by Aditya on 26 Dec. The next step is **R3b · the parent's side**, in a fresh session, only when Aditya says so. Aditya's answers (26 Dec: "Go with the defaults, build R3a part 2") are in `PLAN.md`, at the top.

**Way back if R3b looks wrong:** restore Vercel deployment `dpl_HNjXPvK78WVV7FhzP66pYJufMAjs` (commit `11a8d45`, the test repair after this run; the same app as `dpl_2Z2enU6XYr6cZeo9o9EZf5WeUtJY`, commit `86d1eaa`).
**Way back if this run looks wrong:** restore Vercel deployment `dpl_7TEmq6RmfPgxcRWhYGrXUwrRqhG9` (commit `44b7b88`, before this run). The database is the same as before, so the old app runs on it as it does today. A trial request that waits on somebody's phone at that moment is ignored by the old app and stays on that phone until the new app comes back or the browser's data is cleared; it never leaves the phone.

## Acceptance
| Criterion | Result |
|---|---|
| Every line of part 2 in PLAN.md and the brief is built | PASS |
| This run's rows in part 19 checked in the running app | PASS. `docs/plans/redesign/R3a-rows.md`, Part 2. **Missing lines: none** |
| The trial in 5 screens and 11 taps, proved by a test | PASS for the mobile number (R3a2-1 counts screens and taps). **Google and email add two screens** (mobile, code), because a trial needs a mobile number |
| Nothing about a child reaches us before the parent has an account and has agreed | PASS. R3a2-1 reads every request, address and stored cookie up to that moment, in both engines |
| Consent as before | PASS. Every word, both ticks, their order and the alerts choice unchanged; unticked. `launch-1` and `child-1` are logged with the language in which the sentence stood there and the time (read from the database) |
| "Agree and send request" only when a request waits | PASS. The words are `consent.ctaSend`, beside `consent.cta`, outside every recorded version |
| Trial sheet under 0.3 s on the slow test phone (★ R1-b) | PASS. 0.22 s for a visitor, 0.25 s signed in (middle of 5; the old app 0.47 s) |
| Name, price and main button under 2 s on slow 4G, signed out, 320 px, Hindi | PASS. 0.39 s on this machine (Pixel 5, Fast 4G, 4× slower processor). The way from India to the server isn't in that number |
| Old links | PASS. R3a2-17: every kind of address, with and without the name, `?trial=1`, `?s=wa`, `?s=qr` |
| No hard-coded words; `en` and `hi` complete; nothing cut off with Bigger text | PASS. R3a2-18 with the longest names the database takes |
| Sizes | PASS. Host's page **157.8** (was 159.4, limit 159) · Home 161.0 (161) · sign-in 163.2 and name 162.4 (170) · trial sheet about 11 on tap (30) · **Mark attendance 160.9, unchanged** |
| `trial_requested` arrives with one word and nothing else | PASS. Proved with a build that sends to a dead address on this machine: `from: link`, no page, class, day, name or child |
| All `@critical` green on both phones; main jobs walked in WebKit | PASS. **298 passed on iPhone 13 (WebKit), 306 on Pixel 5, none failed.** The touched files and `phone-layout.spec.ts` whole: 112 and 112. The whole trial walked in WebKit in English and in Hindi with Bigger text |
| The app is whole | PASS |

## Screens and taps
| Job | Before | Now |
|---|---|---|
| A new parent, from the WhatsApp link to "Request sent" | sign-in first, then the sheet: 16 taps (PLAN.md) | **5 screens, 11 taps** (10 where the phone opens its keyboard by itself) |
| Someone with an account that agreed long ago, signed out | sign-in, back, fill the sheet, send | fill the sheet, code, sent |
| Back after hours | everything again | two taps: tick, send |

## How the trial remembers (for the next session)
- `src/lib/trials/kept.ts`: what waits on the phone (one entry, `aangan.trial.v1`), and every rule for when it is gone. `goesByItself()` holds the 30 minutes, `takeTrial()` decides whose it is.
- `src/lib/trials/road.ts`: the address only says `?trial=1` (open the sheet) or `?trial=send` (a request waits). Never what is in it.
- `src/lib/trials/who.ts`: a short key of the account, so another person on the same phone never gets it.
- `src/lib/trials/actions.ts`: the server refuses a trial from an account that hasn't agreed yet, and answers "sent" when the very same request is there already.
- Cancel and sign-out set the cookie `aangan_trial_over`, so the phone forgets even where no script ran.
- `src/lib/trials/from.ts`: the one word for `trial_requested`.

## Decisions not in the brief
- **Three answers of Aditya** (PLAN.md): the empty tick after 30 minutes · the 30 minutes themselves · two days for a once-a-week class.
- **The iPhone line** "Have Aangan on your Home Screen?" stands under the batches, so the facts stay on the first screen. In the installed app and on Android it isn't there, as before.
- **"Cancel" on the mobile step** keeps someone signed in who has agreed already; it only drops the request.
- **A host who comes to book a trial** and has a half-finished draft of their own goes back to the trial; the draft waits in the host view.
- **The first-visit language question on shared pages** is the line "हिंदी में देखें", as on Home. The event page keeps its own two buttons (R3b or later).
- **An example in the alerts card** is built from the text the app really sends. If that text changes, the example changes with it.

## Better than the plan (level 1)
| Before | After |
|---|---|
| A visitor on a page with a price, but without trials, read "Free. Only neighbours who sign in can see the host's number." | "You pay the host directly. Only neighbours who sign in can see the host's number." |
| Someone else signing in on a shared phone could have found a waiting request | It is tied to the account; anybody else's sign-in deletes it |
| A lost answer showed an error although the request had arrived | "Request sent", once, and it is counted once |
| "When" and "For whom" were built in a way screen readers can't follow (my own slip, never live) | Correct; R3a2-15 (the page) and R3a2-18 (every trial screen) run an accessibility check |
| The bar at the bottom let the page shine through | Solid, nothing behind the words |
| A long page name in big letters pushed the price off the first screen | Set smaller |
| "₹450 500 g" | "₹450 · 500 g" |

## Tests I changed: proves before / proves after
How a test finds things changed, not what it proves. No test was deleted, skipped or loosened.
| Test (`@critical` unless noted) | Before | After |
|---|---|---|
| `s10-trials` S10-1, S10-2 (Aditya's yes, 26 Dec, answer 2 of part 1) | no tick, no request; the consent is logged as `child-1` for that trial | the same in the new order: sheet, sign-in, sent. It also checks that no row about the child stands in the database before the parent has agreed |
| `s11a-food` | allergens and the egg mark on every item | the same, in the approved words "Host states: contains …" and "Contains egg" |
| `host-page`, `phone-resident` (not `@critical`) | the language choice on a first visit | the same; it is the line "हिंदी में देखें" now |
| `fast-signin` (`@critical`, repair PR) | Both ways of signing in land on the same page, with the same headings, account rows and consent | the same; one set-up step added before it, with Aditya's yes |
| `helpers.ts` `nameAndConsent` | taps "Agree and continue" | takes the button's words, for "Agree and send request" |

New: `r3a-trial.spec.ts` (18 tests; R3a2-1 to R3a2-10 and R3a2-12 are `@critical`), `trial-road.test.ts`, more in `adapters.test.ts` and `AlertsCard.test.tsx`.
PLAN.md part 18, rows 11, 12, 13 and 26 are checked in R3a2-15, row 24 in R3a2-16.

## For R3b (start here)
**Build** (PLAN.md parts 5, 6, 15 and 19): three resident tabs · the child's day on Home · "Can't come?" · My classes · shorter class page (≤ 166 KB, it is 168.2) · Alerts by day · the one Privacy line that names "My activities" · the tabs line in `aangan-ui` · ★ R1-a.
**Names that move with "My activities":** "Meera answers in My activities. If it's yes, you see the flat there." and the button "See My activities" on "Request sent" (`trial.nowBody`, `trial.seeActivities`), and `S10-1` and `R3a2-1`, which read them.
**Sizes to start from:** Home 161.0 (limit 162) · `/activities` 166.6 · class page 168.2.

## Open threads
- **First check of the next session:** the repair PR's merge, its full `main` run and the newest nightly backup. Run #417 after PR #57 had two red tests, neither `@critical`; both are repaired (STATE.md).
- **Lesson · changed words:** when a screen's words change, search **all** of `tests/e2e` for the old words, not only the files of this run. S10d-9 looked for "Ages 5–10" on the host's page and was found by GitHub only.
- **Lesson · on-tap parts:** in a test, wait for the sheet itself before asking what stands in it. `count()` answers at once, also when the code hasn't arrived.
- **Lesson · tests that share a database:** GitHub runs two files at a time, and every new test can move which two. A test that compares whole screens must first make sure that its screen can't change because of another file. `fast-signin` now publishes one page of its own first (Aditya's yes, 27 Dec 2026).
- **From a cloud session GitHub refuses "Re-run failed jobs"** (403). Only Aditya can press it.
- **★ R3a-b, approved for R4a (Aditya, 27 Dec 2026):** no "For" on a host's page with batches (PLAN.md).
- **★ R3a-a** (a host sees the tower of a neighbour who asks for a trial) still waits for Aditya. My advice: not now.
- **Lawyer:** rows 77 to 81 are waiting; **78 (allergen words) before launch.** **Aditya:** `SENTRY_DSN` in Vercel; the private backup place.
- **Helper for a local run:** my build script waited for a lock that my own test server held. If a build doesn't start, look for that first.
- **Next free:** phone step 203, lawyer row 82.

## Screens: `aangan-ui` §7 self-audit (320, 390 and 1280 px, English, Hindi, Bigger text, WebKit and Chromium, normal and worst data)
1. **Non-negotiables:** hold. "Host states: …" everywhere it is the host's word. No badge, no ranking, no price for Aangan. Seats come from the database. No child's name on a public page, on the sign-in screens or in the alert's example. A visitor never gets the host's number, flat or surname (R3a2-15 searches the page's source).
2. **Host screens:** unchanged. A host's own preview has no trial counter and no "Report this page", as before.
3. **No dead ends:** a day that is gone offers the next real one; a class that filled up says so on the page; Cancel leads back to the host's page; a tap before the page's code has arrived goes through sign-in and comes back to the open sheet (R3a2-11).
4. **Buttons say what happens:** "Book free trial · Sun, 27 Dec · 10 AM", "Request trial" with "Next, you sign in. Nothing is sent before that." under it, "Agree and send request".
5. **Photos:** the counter stands on a dark pill, words never on the photo.
6. **Value before label:** the price is large, its unit small beside it.
7. **Motion:** nothing new. The sheet slides, buttons give way under the finger, the tick after "Request sent" is the one the app has. `animation-performance`: only position and transparency move; nobody who switched motion off sees any.
8. **Tried to break it** (`break-ui`): names of 60 letters for page, batch and dish, ₹1,00,000, 200 seats, 1 seat, 500 left today, all 8 allergens, a unit of 20 letters, 5 more batches, no photo, a page without batches, a child's name of 30 letters, Hindi with Bigger text at 320 px. Nothing cut off, nothing wider than the phone. Found and fixed: price and amount ran together ("₹450 500 g").
9. **Words:** new lines are short. The longest: "You pay the host directly. Only neighbours who sign in can see the host's number." It is two sentences, each a fact that has to stand there.

**Left as it is:** in Hindi with Bigger text at 320 × 568 the first screen holds name, tower and the button; the price is one swipe down. In normal size it is on the first screen in both languages.

## What only a real phone or a person can tell
Whether someone who only uses WhatsApp asks for a trial without help · what they remember of the page after ten seconds · the way to Messages for the code and back, in Safari and in WhatsApp's own browser · the iPhone's keyboard over the sheet and its button · whether the example in the alerts card looks like the alert that arrives · the photo viewer with a swipe from the edge · a poster's real QR code · how fast the page is on real mobile data in the society. Steps 195 to 202 in PHONE-TESTS.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY, redesign:** "R3a part 2, The host's page and the trial, built 27 Dec 2026: a host's page answers everything on its first screen; a new parent asks for a trial in 5 screens and 11 taps, and what they typed waits on their own phone until they have agreed; allergens in the approved words; one example alert after 'Request sent'. Next: R3b, the parent's side."
- **BUILD-SUMMARY, database:** "R3a part 2: no change."
- **BUILD-SUMMARY, legal:** "Privacy only, inside `launch-1`: the waiting trial request on your phone, and one word in the usage counts (lawyer row 81, waiting). Nobody is asked again. Allergen words need the lawyer's yes before launch (row 78)."
- **BUILD-SUMMARY, counts:** "`trial_requested` with one word: link, app or unknown."

## Next step
R3b, in a fresh session, with the same brief and `RUN = R3b`.
