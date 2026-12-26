# Handoff · R3a part 1 · First visit, sign-in, true weekly times (redesign, run 5 of 8) · 26 Dec 2026

## Active context
R3a part 1 is built on `claude/zealous-galileo-onziyg`; its PR is open with auto-merge on. One migration (a new version of one read function), a few words in Privacy. The next step is **R3a part 2 · the host's page and the trial that remembers**, in a fresh session, only when Aditya says so. Aditya's answers (26 Dec: "Yes, build part 1 with all five defaults", with two conditions) are in `PLAN.md`, at the top.

**Way back if Production looks wrong:** restore Vercel deployment `dpl_7LFhDRYnZA6HDqY4neFghsRKw2kN` (commit `f74d67f`, before this run). The old app works with the new database: `f74d67f`, built here, passed 99 of its own tests (Home, search, saved, sign-in, trials, class times, messages, poster) against a database with this migration. After going back, a weekly time that waits for Monday would stand on the cards at once again, as it did before; every class still has the right time in the database.

## Acceptance
| Criterion | Result |
|---|---|
| Every line of part 1 in PLAN.md is built | PASS. The rest of R3a is part 2 (below), as agreed |
| This run's rows in part 19 checked in the running app | PASS. `docs/plans/redesign/R3a-rows.md`. **Missing lines: none.** What went belongs to the cards and questions the plan drops (19c) |
| Tap counts match the plan, proved by tests | PASS for part 1 (R3a-1). The trial's 5 screens are part 2 |
| Everything reachable before is still reachable; old links land right | PASS. `/language`, `/welcome`, `/onboarding` and `/onboarding/resident` open Home, `/signin/phone` opens sign-in, `/onboarding/host` works as before |
| No hard-coded words; `en` and `hi` complete; nothing cut off with Bigger text | PASS |
| All `@critical` green on both phones; main jobs walked in WebKit | PASS. 286 passed on iPhone 13 (WebKit) and 294 on Pixel 5, none failed, on the final code. Every main job walked in WebKit in English, Hindi and Hindi with Bigger text |
| Privacy, child, money and badge rules hold | PASS. What is logged for each choice is the same as before (R3a-2, read from the database) |
| Condition 1, the tower | PASS. Optional, one line why, nobody sees it who couldn't before (R3a-7, `@critical`). ★ R3a-a is written down, not built |
| Condition 2, "Agree and send request" | Part 2, see there |
| The app is whole | PASS |
| Sizes: Home ≤ 161, Mark attendance doesn't grow | PASS. Home **160.9** (was 162.8) · Mark attendance 160.9 (161.0) |

## Screens and taps
| Job | Before | Now |
|---|---|---|
| First visit → the first listing | 7 screens | 0. It is the first screen |
| A visitor saves a page and is signed in | 7 taps besides typing (bookmark, "Continue with mobile number", send, Continue, two ticks, agree), read from the old code | **5 taps:** bookmark, send, two ticks, agree. Counted by R3a-1 |
| Name and consent | 2 screens, 2 buttons | 1 screen, 1 button |
| Read everything in Hindi | a full-screen question for everybody | 1 tap on "हिंदी में देखें", for whoever wants it |

## Decisions not in the brief
- **The agree button stands under the choices, not in a bar over them.** In the prototype a pinned button covers part of the consent text on a small phone.
- **The offer "हिंदी में देखें" ends when any language is chosen,** English too.
- **The tower on the name screen goes to the account only.** What an older visit left on the phone is wiped, so that it can't reach the next person's account.
- **"Run something from home?"** stands after the second card, and not for someone who already hosts.
- **"Trending" appears from 40 live pages** (PLAN.md 19c); its test proves both sides of the line.
- **The poster's paper shows no times at all.** The "From Mon, 28 Dec" line therefore stands in the ready-made texts under it, which do name times.

## Better than the plan (level 1)
| Before | After |
|---|---|
| **iPhone, slow connection: a white screen** until the page's code had arrived, on sign-in, the shared host's pages and the legal pages. Older than the redesign | Something to read at once (test R3a-12). An iPhone waits with drawing unless the page holds a picture larger than 32 px; the layout now holds one invisible drawing |
| On a phone two people share, the first one's tower could go into the second one's account | It can't. The phone forgets it after sign-in |
| Home on a small phone: the three kinds took two rows, and the first page lay below the first screen | One row that moves sideways, as in the prototype. The first page is on the first screen |
| "मानता/मानती" in the Terms line split over two lines in Hindi | Stays together. The words are the same |
| A very long first name made Home wider than the phone; a very long full name couldn't be saved, without a reason | It wraps, and the boxes stop at what the database takes |
| `/signin/phone` was a screen of its own | Opens sign-in at once and keeps where the person was going |
| "Where a fee was marked" (since R2b) never arrived in the usage counts: the privacy filter threw the word away | The approved words pass, everything else is still blocked |

## Tests I changed: proves before / proves after
How a test finds things changed, not what it proves. No test was deleted, skipped or loosened.
| Test (`@critical` unless noted) | Before | After |
|---|---|---|
| `passkeys` (Aditya's yes) | the date reads "Added 7 Oct 2027", three letters for the month | three or four, for "7 Sept 2027". Shown with a passkey dated 7 Sept 2027: the old pattern fails, the new one passes. The rest finds the mobile box on the sign-in screen; "a code still signs in" now really sends one |
| `firebase-sms` | the SMS sender is not part of the sign-in menu, nor of the number screen before a tap | the same, on the one screen: nothing of it loads until someone taps into the box, also not for someone who uses Google or email |
| `phone-signin` | a wrong or old code signs nobody in | the same; the address is `/signin` |
| `signin` | no way around the choices | the same, and more: both boxes start empty, and the database holds no yes for someone who left |
| `legal`, `s13g1` 136 | consent is stored as `launch-1`; the screen says who sees a flat | the same, on one screen |
| `s10-trials` S10-1 | no tick, no request; back on the sheet after sign-in | the same, without the extra tap |
| `s13a-helpers` | a signed-out visitor can't open the host's tools | the same; the visitor lands on sign-in |
| `s13c-waitlist-pause` S13c-13 (Aditya's yes, 26 Dec) | the flat number "1507" stands nowhere in what the host's phone gets, not even in the names of the app's own code files. In CI run 413 one of those was `webpack-c651111599e1507b.js`, by chance: red on both phones, no leak | it stands nowhere, except in the exact names of code files that exist in this build. Text, links and the data inside the scripts are searched as before. A new test beside it puts a real "1507" in the page and shows that the check turns red |
| `s9-ideas` S9-18 (not `@critical`) | Trending: hidden with 3 pages of a kind, shown with 4 | the same from 40 live pages, and hidden below that |
| `onboarding`, `hindi`, `signin-shortcuts`, `paste`, `r1-clothes`, `s9-discovery` (not `@critical`) | the welcome cards and questions | Home at once, old addresses, the Hindi offer |

New: `r3a-signup.spec.ts` (13 tests; R3a-2 to R3a-7 are `@critical`), `r3a-true-times.spec.ts` (setup and 4), `r3a_true_times.test.sql` (9 database checks), unit tests for the weekly times, the privacy filter, old addresses and the phone's memory.

## For R3a part 2 (start here)
**Build:** the host's page as a stranger sees it · the trial that remembers (5 screens) · ★ R1-b, the trial sheet under 0.3 s with `onTap()` · allergen words (lawyer row 78) · the alerts card after "Request sent" with an "Example" · `trial_requested` · the photo line in `aangan-ui`. The brief's text for these parts holds unchanged.

**Aditya's condition 2.** When a trial request is waiting, the button that agrees and sends says so, for example "Agree and send request", in English and Hindi. Without a waiting request it stays "Agree and continue". The consent sentences don't change. **If the button words are part of a recorded consent version, stop and ask Aditya first.** What I found: the words are `consent.cta`, outside the versioned block `consent["launch-1"]` in `messages/*.json`, and `legal.test.ts` reads only that block. So they don't look like part of a version. Check it again. The button is in `src/app/signin/SignUpForm.tsx`.

**Promised to Aditya, no objection:** the request goes out right after the agree button, without another tap; who comes back later finds the sheet filled and taps once · the child's name stays on that phone, tied to the person who books, and is erased when someone else signs in · 5 screens holds for the mobile; Google and email add two, because `trial_request_create` answers `no_phone` · **no merge without a `@critical` test that reads every request sent before the parent has agreed and finds nothing about a child in it**.

**Privacy lines approved for part 2** (live only together with what they describe; the page is in English only, Hindi for the record):
- On your phone: "your trial request while you are booking it (class, day, your child's first name and age group), until it is sent or you cancel, for one day at most" / "ट्रायल बुक करते समय आपकी रिक्वेस्ट (क्लास, दिन, बच्चे का पहला नाम और उम्र का ग्रुप), भेजने या कैंसल करने तक, ज़्यादा से ज़्यादा एक दिन".
- Usage counts: "a trial asked for, and whether the page was opened from a link" / "ट्रायल माँगा गया, और पेज लिंक से खुला या नहीं".
- Log them in CHANGES-launch-1 and lawyer row 81. Count Production's accounts again first.

**Already prepared:** the privacy filter lets `trial_requested` carry `from: link | app | unknown` (`src/lib/adapters/privacy.ts`). The event must still be added to `ALLOWED_EVENTS` and `KEEP` in `src/lib/adapters/analytics/posthog-config.ts`.
**Good to know:** trial consent is `child-1` (`TRIAL_CONSENT_VERSION`), classes are `child-5` · `requestTrial` sent again after a lost answer comes back `already` · `afterSignInStep()` in `src/lib/onboarding/local.ts` is the place where the phone forgets after sign-in · a real redirect belongs in `src/proxy.ts`; `redirect()` under a `loading.tsx` shows the grey cards first · **don't remove the invisible drawing in `src/app/layout.tsx`**; it is also what puts the host's page on an iPhone's screen early.
**Page sizes to start from:** host's page 159.4 KB (limit 159: it must still shrink) · Home 160.9 (161) · sign-in 161.0 · name and ticks 160.1 · Mark attendance 160.9.
**PLAN.md part 18, rows 11, 12, 13, 24 and 26** belong to part 2, one test each. Row 36 is R3a-1.

## Open threads
- **A short number in a page's whole source can be a chance match.** File names, random keys and ids are letters and digits. Only S13c-13 searched that way; new tests should look for a longer phrase or leave out exact names, as it does now.
- **First check of the next session:** this PR's merge, the Production migrations run (`20270115100000_r3a_true_times`), the full `main` run and the newest nightly backup.
- **★ R3a-a** (a host sees the tower of a neighbour who asks for a trial) waits for Aditya. My advice: not now.
- **Four set-up traps of a local run that look like faults:** (1) 200 SMS codes an hour per database: 11 good tests fell here when many files ran on one; look for "SMS rate limit" in the auth container's log. (2) Restart `kong` before `auth` after a database reset, or no email code arrives. (3) WebKit runs in a container of its own: the app and the tests must share one file for the fake alerts (`FAKE_PUSH_LOG`), or every "an alert went out" test falls. (4) `CSP_ENFORCE=1` must reach the app server **and** the tests: with it on one side only, `s12b-launch` and `s12c-csp` go red on the header line; with it on neither, most of `s12c-csp` is skipped.
- `docs/PHONE-TESTS-MAP.md` has no rows for steps 179 to 186 (R2b part 2).
- **Lawyer:** rows 77 to 81 are waiting; 78 before launch. **Aditya:** `SENTRY_DSN` in Vercel; the private backup place.
- **Next free:** phone step 195, lawyer row 82.

## Screens: `aangan-ui` §7 self-audit (320, 390 and 1280 px, English, Hindi, Bigger text, WebKit and Chromium, normal and very full data)
1. **Non-negotiables:** hold. No badge, no ranking, no price for Aangan. The line under the title counts live pages from the database. Nobody has to sign in to look around.
2. **Host screens:** unchanged, except the notes "From Mon, …" after Move and in the poster's texts.
3. **No dead ends:** an old address opens Home; a filter without a result offers Clear; someone who stopped halfway in sign-in goes on there.
4. **Buttons say what happens:** "Send code by SMS", "Agree and continue", "Start".
5. **Photos:** unchanged in this part.
6. **Value before label:** on the card, this week's day and time stand first; the new weekly time is the small line under it.
7. **Motion:** nothing new. Presses as before. The jump to a missing tick is smooth, and at once for people who switched motion off. `animation-performance`: only position and transparency move.
8. **Tried to break it** (`break-ui`): 60 pages in the list, no page at all, a page name of 60 letters in one word, a person's name of 80 letters in two words, every message shown at once. **It found two old faults, both fixed:** a first name of 40 letters in one word made Home wider than the phone, and a name of 40 + 40 letters couldn't be saved (81 letters with the space, the database takes 80). Test R3a-13.
9. **Words:** new lines are short. The longest: "So pages from your tower come first."

**Left as it is:** the screen with the name and the ticks is two phone screens long, and four on a 320 px phone in Hindi with Bigger text. The consent text is most of it, and it may not get shorter.

## What only a real phone or a person can tell
Whether someone who only uses WhatsApp finds a class and saves it without help · whether they notice "हिंदी में देखें" · the SMS code offered above the iPhone's keyboard and filled in on Android · the keyboard over the button · the way to Messages and back in the installed app · Google's real screen, and Google first the next time · how long the screen stays white on real mobile data. Steps 187 to 194 in PHONE-TESTS.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY, redesign:** "R3a part 1, First visit and sign-in, built 26 Dec 2026: no language screen, no welcome cards, no questions; sign-in starts with the mobile number; name, optional tower and the two ticks are one screen; a new weekly class time is right on every card and in the filter. Next: R3a part 2, the host's page and the trial that remembers."
- **BUILD-SUMMARY, database:** "One read function in a new version. No table, no changed data. The old app still works with it."
- **BUILD-SUMMARY, legal:** "Privacy only, inside `launch-1`: two phrases under 'On your phone' and the row about usage counts (lawyer row 81, waiting). Nobody is asked again."

## Next step
R3a part 2, in a fresh session, with the same brief, `RUN = R3a`, and the words "part 2, see the handoff".
