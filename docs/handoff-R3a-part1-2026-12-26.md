# Handoff · R3a part 1 · First visit, sign-in, true weekly times (redesign, run 5 of 8) · 26 Dec 2026

## Active context
R3a part 1 is built on `claude/zealous-galileo-onziyg`; its PR is open with auto-merge on. One migration (a new version of one read function), a few words in Privacy. The next step is **R3a part 2 · the host's page and the trial that remembers**, in a fresh session, only when Aditya says so. Aditya's answers (26 Dec: "Yes, build part 1 with all five defaults", with two conditions) are in `PLAN.md`, at the top.

**Way back if Production looks wrong:** restore Vercel deployment `dpl_7LFhDRYnZA6HDqY4neFghsRKw2kN` (commit `f74d67f`, before this run). @@OLDAPP@@

## Acceptance
@@ACC@@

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
| `s9-ideas` S9-18 (not `@critical`) | Trending: hidden with 3 pages of a kind, shown with 4 | the same from 40 live pages, and hidden below that |
| `onboarding`, `hindi`, `signin-shortcuts`, `paste`, `r1-clothes`, `s9-discovery` (not `@critical`) | the welcome cards and questions | Home at once, old addresses, the Hindi offer |

New: `r3a-signup.spec.ts` (12 tests; R3a-2 to R3a-7 without R3a-12 are `@critical`), `r3a-true-times.spec.ts` (setup and 4), `r3a_true_times.test.sql` (9 database checks), unit tests for the weekly times, the privacy filter, old addresses and the phone's memory.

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
**Page sizes to start from:** @@SIZES2@@
**PLAN.md part 18, rows 11, 12, 13, 24 and 26** belong to part 2, one test each. Row 36 is R3a-1.

## Open threads
- **First check of the next session:** this PR's merge, the Production migrations run (`20270115100000_r3a_true_times`), the full `main` run and the newest nightly backup.
- **★ R3a-a** (a host sees the tower of a neighbour who asks for a trial) waits for Aditya. My advice: not now.
- **The local limit of 200 SMS codes an hour** makes good tests fall when many files run on one database: 11 at once here, all green on a fresh one. Look for "SMS rate limit" in the auth container's log before looking for a fault.
- `docs/PHONE-TESTS-MAP.md` has no rows for steps 179 to 186 (R2b part 2).
- **Lawyer:** rows 77 to 81 are waiting; 78 before launch. **Aditya:** `SENTRY_DSN` in Vercel; the private backup place.
- **Next free:** phone step 195, lawyer row 82.

@@REST@@
