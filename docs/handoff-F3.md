# Handoff · F3 · Build run 2 of 4: publish run 1, then Home and joining · 2 Jan 2027

**Status: built, tested here on both phone engines, pushed once with auto-merge on.** Branch `claude/sweet-goodall-jk9jgy`. Run 1 is live: the repair went in first as PR #68 (`a1e305d`), and Vercel said **success** on that commit at 10:10 IST.

**Read first for run 3:** `docs/plans/fable/DECISIONS.md` (the column "Run"), then this file, then `docs/plans/fable/PLAN.md` parts 12 and 13.
**First step of every session (`CLAUDE.md`, Segment rules 18):** `gh api repos/{owner}/{repo}/commits/<merge commit>/status` must say **success** for "Vercel" on the last merge. Green tests are not a published app.
**The one to restore if this run looks wrong:** Vercel deployment `dpl_5vZ8KoxUkpMmzoWESWSjLnZvd98k` (the repair, PR #68: run 1 without run 2).

## What a neighbour sees now
- **Home shows listings before controls.** A small header, one search, ONE row with **Filters** and the kind chips, then the list. Every listing is a row of the same shape: name · what, for whom and when · who and where · price and seats, each only where the host gave it. Signed out, in Hindi with Bigger text on a 320 × 568 phone, one whole listing is on the first screen (none before). Nothing of the old Home is lost: "My child today", Saved, "Tell us what you need", "Run something from home?", Need help and every filter are there.
- **A page without a photo shows its small painted sign** in the row: its kind's colour, its own frame, a drawing, two letters of its name. **This is the last code commit, on its own** (see "The sign squares").
- **Search finds dishes.** "rajma", "राजमा" and "rajmah" find the kitchen that has it on its menu, and the row says "On the menu: Rajma chawal".
- **Joining is two short screens:** name and tower, then the choices. Nothing is saved before the last button. Back keeps the name.
- **Cancel asks first:** "Stop signing in?" · **Go on** · **Stop and delete**.
- **The trial sheet shows the consent tick** without scrolling at 390 px; on a small phone a line "More below" leads to it.
- **Empty screens are lighter:** one drawing, one sentence, one button; the rest behind "More". "Run something from home?" also leads to Ideas and kits.
- **A tap on a listing's photo opens the page** (it used to do nothing).
- **A page whose script file got lost on a bad connection fetches that file once more and carries on**, without loading again.
- **Every page opens with far less text to download** (only the words that screen reads).

## Where it lives
| What | Files |
|---|---|
| Words per screen (A27) | `scripts/words/scan.mjs` (`--write` makes `src/i18n/words.gen.json`; CI fails when stale), `src/i18n/words.tsx` (`withWords(key, Page)`, `<Words screen>`), check `tests/e2e/f3-words.spec.ts` |
| Home (A4) | `src/app/(resident)/page.tsx`, `src/components/aangan/discover/FeedList.tsx` (rows), `FeedControls.tsx` (Filters first in the chip row), `MoreFilters.tsx` (the sheet), `ViewSummary.tsx`, `src/components/aangan/ListingCardView.tsx` (`row`, `kind`, `dish`, `sign`), `globals.css` (`.home-toran`), `wide.css` |
| The sign squares | `SignSquare` in `src/components/aangan/sign/Sign.tsx` (from run 1), used only in `FeedList.tsx`; slot `sign` in `ListingCardView.tsx`; test `tests/e2e/f3-squares.spec.ts` |
| Dish search (A23) | migration `20270120100000_f3_dish_search.sql` (`private.dish_fold`, `public.search_dishes(p_words text[])`), `src/lib/discovery/dishes.ts` (spellings, stop words), `loadDishes` in `src/lib/discovery/load.ts`, `src/app/(resident)/search/page.tsx` |
| Joining (A7) | `src/app/signin/SignUpForm.tsx` (one form, two steps), `src/app/signin/name/page.tsx`, `globals.css` (`.su-1`, `.su-2`, `#choices:target`) |
| Cancel asks (A20) | `src/components/aangan/signin/StopAsk.tsx`, `SignInBar.tsx` (`cancel="ask"`), `cancelSignIn` and `neverAgreed` (unchanged rules; `src/lib/auth/never-agreed.test.ts`) |
| Trial sheet (A6) | `src/components/aangan/trials/TrialSheet.tsx`, `BottomSheet.tsx` (`tall`) |
| Empty screens (A9) | `src/components/aangan/EmptyState.tsx`, `discover/Nobody.tsx`, `discover/HostRow.tsx` (the ideas line) |
| Self-repair (A29) | `src/lib/repair/inline.ts`, first thing in `<body>` in `src/app/layout.tsx` |
| Vercel guard (PR #68) | `scripts/check-traced-links.mjs`, a step in every phone-test part of `ci.yml` |

## How the two joining screens work (read before touching them)
- It is ONE `<form>`. `<span id="choices">` stands first in `<main>`; CSS shows step 2 when the address ends in `#choices` (`#choices:target ~ form .su-2`). So **Next is a plain link** and works before the page's scripts arrive, the phone's Back returns to step 1 with every box as it was, and a reload or "Read in Hindi" keeps what was typed and ticked.
- `history.replaceState` does not change what `:target` matches. Going back to step 1 without history uses `location.replace("#")` and then cleans the address (`toFirst()`).
- Name and the three consent rows are saved together by `saveSignUp` (with scripts) or `postSignUp` (plain form post), only with both required ticks. Test F3-40 watches the network and the database: nothing goes out on Next.
- In tests use `toChoices(page)` or `nameAndConsent()` from `tests/e2e/helpers.ts`. A control of step 2 is hidden on step 1, so `getByRole` doesn't find it there. After a reload at `#choices` the name box may be empty again: the screen then returns to step 1 by itself.

## The sign squares (one commit; how to take them out)
- Commit **`d637543`**, "F3 Home: the small painted sign in the rows". It touches `FeedList.tsx`, `ListingCardView.tsx`, adds `f3-squares.spec.ts` and two pictures. Nothing after it touches those lines.
- To take them out: `git revert d637543` on a branch, run `f3-home` and `phone-layout`, open a pull request. Home is then exactly as the commits before it built it: rows without a square. **Tried here in a separate copy:** `git revert --no-commit d637543` applied with no conflict; typecheck and lint clean; the app built; Home 160.779 KB; `f3-home`, `phone-layout`, `r5b-home`, `s9c-home` whole on both phone engines: 28 passed each. (`f3-squares.spec.ts` and the two pictures go with the commit.)
- Two pages of one kind share colour and drawing and differ by their two letters and by one of four frames.
- A row with a square and no price line is 116 px tall (90 without a square), so Save never sits on the square. That costs one listing on the first screen at 390 px (5 without squares, 4 with; 3 before this run).

## Dish search, in short
- `search_dishes(words)` gives, for each live, FSSAI-checked kitchen with a matching dish that is switched on, the feed's own card and the name of ONE dish. A special menu's dishes count only while it is open. Matching is by word start after folding (lower case, Hindi and Latin spellings brought together in `dish_fold`), so "raj" finds "Rajma" and "ajma" finds nothing.
- The app adds the spellings people type (`dishes.ts`: rajma / राजमा / rajmah …) and drops filler words ("food", "khana", "and").
- A signed-out person learns only what the public page shows. pgTAP: `f3_dish_search.test.sql`, 38 checks.

## Tests
- New files: `f3-words` (A27), `f3-home` (F3-20 to F3-25), `f3-squares` (F3-26), `f3-search` (setup, F3-30, F3-31, all `@critical`), `f3-join` (F3-40 to F3-45, all `@critical`), `f3-repair` (F3-70 to F3-73). Database: `f3_dish_search.test.sql`.
- Counts: 1,672 phone tests (836 per phone; 1,620 before), 764 block a merge (746 before).
- **Run here before the push, on the final build with the strict security policy on, each part on a fresh database:** lint, typecheck · unit 1,261 passed · database rules 71 files, 4,317 checks · blocking parts 134 · 168 · 186 · 266 passed, 0 failed, 10 skipped (5.1 · 5.4 · 6.9 · 7.1 minutes) · touched files whole with `phone-layout` and `r5-lines`: iPhone engine 241 passed, 2 skipped; Android engine 243 passed. Two test-only lines changed after those two runs (F3-45 rounds a height, F3-72 waits for the visible search box); both files then passed three times on each engine.
- **Each new guard was taken out once and its test seen red:** words (A27), dish search's locks, "nothing saved before the yes", "Stop and delete never touches a real account", and the self-repair (limits out: F3-71 and F3-72 red; repair out: all four red).
- Not run here: the full suite. That is CI's job after the merge.

## Changed `@critical` tests: what each checked, what it checks now
| Test | Before | Now |
|---|---|---|
| R3a-2, R3a-3, R3a-4, R3a-5, R3a-7 (`r3a-signup`) | name, tower and ticks on one screen | the same checks; the test taps **Next** between name and ticks. R3a-3 also checks that a refused save stays on step 2 |
| R3a2-1, R3a2-3, R3a2-11 (`r3a-trial`) | the trial's sign-up on one screen | the same checks through two screens; R3a2-3 types the name and taps Next before it reads "Agree and send request" |
| R4a-20 (`r4a-live`) | a new host is live in 27 taps | 28 taps: the one more is **Next** |
| "4 · declining 18" (`signin`) | declining keeps her on the name screen | the same, on step 2 (`/signin/name#choices`) |
| "consent screen links" (`legal`) | the legal links on the consent part | the same, after Next |
| D2 (`phone-signin`) | Cancel deletes a half-made account | Cancel → "Stop signing in?" → **Stop and delete** deletes it |
| 136 (`s13g1-cancelled-trials`) | a cancelled trial through sign-up | the same through two screens; after a reload in Hindi it types the name again if the screen went back to step 1 |
| S13c helper (`s13c-waitlist-pause`) | the privacy check reads every script file name | the same; it knows the shorter fingerprints of on-tap files (point 1) |
Not `@critical`, changed the same way: R3a-1 (5 → 6 taps), R3a-11, R3a-13, the Cancel test in `paste`, R5b-1 and R5b-2 (the strip's colour; the walker opens "More" before it reads a page), S9c and S9 discovery tests that named the old quick chips.
New `@critical`: F3-40 to F3-45 (`f3-join`), the setup, F3-30 and F3-31 (`f3-search`).

## Page sizes (KB gz, first load, to the byte)
| Page | Start of run 2 | Now | Limit |
|---|---|---|---|
| Home `/` | 161.047 | **160.796** (160.779 without the squares) | 161.003 |
| Mark attendance | 161.142 | **160.842** | 161.100 |
| host Today | not noted | 159.411 | 170 (soft 155) |
| Page behind a link | 158.208 | 157.920 | 170 |
| `/signin` | 163.049 | 163.129 | 170 |
| `/signin/name` (two screens, Cancel question) | not noted | 162.943 | 170 |
| `/search` | not noted | 156.741 | 170 |
| Largest: `/admin/drafts/[id]` | not noted | 166.843 | 170 |

No part that loads on a tap is over 30 KB. The self-repair is text inside the page (556 characters, 0.4 KB gzipped), not a script file.
Page text of the first opening (gzip), before → after A27: Home 82.3 → 30.8 KB (English), 95.4 → 33.9 (Hindi) · a page behind a link 66.1 → 19.9, 78.5 → 22.5 · Today 67.4 → 24.2, 79.9 → 27.2.

## Traps this run met
- **A setup step without the `@critical` tag is left out of the merge-blocking run.** F3-30 was red in part 1 here because its kitchens were never made. Tag the setup of every file that has a `@critical` test.
- **`tests/unit/no-fixed-sleeps.test.ts` allows no new `waitForTimeout`.** To prove "nothing happens", wait for the page's `load` and one frame, then count (see `calm()` in `f3-repair.spec.ts`).
- **A positioned element inside a row lies on top of the row's link** (`after:absolute inset-0`) and swallows the tap. Give it `pointer-events-none`. That is how the photo tap was lost.
- **`.sign` sets `--sign-u` itself,** so a class on the same element can't shrink the square; sign.css is not in a layer.
- **`:has(:placeholder-shown)` flips at the first typed letter.** Don't switch screens with it.
- Playwright: `check({ force: true })` fails on `display: none`; `waitForURL("**/signin/name")` doesn't match `…/name#choices`.
- `git stash push -- <paths>` refuses when one path is untracked; save a patch instead.
- **An iPhone doesn't ask for a failed script file again on a fresh load.** Only `fetch(src, { cache: "reload" })` makes it forget. And it stops the files of a page that is being left, which fires `error` on the old page: never start a load from an error handler.
- **A test page's name must not hold a surname a privacy test watches** ("Sharma", "Gupta": `phone-resident` R9 reads a guest's Home for them).
- **On a full Home the list sits in a hidden part of the page for one frame after `domcontentloaded`.** A test that types then types into nothing: wait for the visible box.
- **A height read while a sheet slides in can be 43.99997.** Round it.
- **"no email code arrived" in the first test after a database start** means the sign-in service missed an email page (see `docker logs supabase_auth_aangan-haat | grep templatemailer_template_body_http_error`). The start script now repairs that by itself.
- Older traps still hold (one phone engine per database, stale `next-server` on 3100, random ids that contain "1507").

## Decisions I made (not in the brief)
1. **Home:** the app's name in the top bar; the greeting one step smaller; the bunting slim, and hidden on short screens and with Bigger text; a guest's line about the place moved below the list; "Showing everything" is only read aloud until something is chosen; Filters stands first in the chip row; the quick-filter chips (with "Clear" and the hiding of empty ones) are gone, every filter is in the sheet; rows on Search, Saved and Trending too; a word for the kind starts the second line; price and time come only from batches.
2. **Dish search:** matching by word start; FSSAI-checked as a second lock besides "live"; a special menu's dishes only while it is open; the spellings list and the filler words live in the app; one dish is named per kitchen.
3. **Joining:** the step is in the address (`#choices`); one more tap than before (Next); Enter in a name box is Next; Cancel asks only where it deletes (a new person who agreed to nothing) and stays a plain Cancel for an account that agreed; the mobile screen has no Cancel where "Skip for now" stands; the trial's and the host's mobile step keep their Cancel (R3a2-7 unchanged); the question needs the page's scripts (before them a tap on Cancel does nothing and deletes nothing); the first name is no longer marked `required` for the browser (the link, the button and the server check it).
4. **Trial sheet:** a taller sheet, day and age chips in one sideways row each, "For my child" only read aloud when there is no saved child, and "More below" where the tick can't be in view without small print (360 × 640 and smaller, and Bigger text).
5. **Empty screens:** the second and third sentence wait behind "More" instead of being deleted; the drawing is the screen's line icon, larger, on a marigold line.
6. **Self-repair repairs in place, it does not load the page again.** The first build did load again (as ★ R5b-d proposed). On the iPhone engine that was wrong twice: a fresh load doesn't ask for the failed file again, so the page stayed dead, and it pulled people back who were leaving a half-loaded page (R3a-12 went red). Now the lines fetch the lost file afresh (`cache: "reload"`, which makes the browser forget the failure) and add it to the page. The page's own code is not told about the failure unless the second try fails too. Each file once, at most three files, never after a typed letter, never offline; parts that load on a tap are left to "Something went wrong". **Limit:** the page's script tags stand in the `<head>`, before these lines, and the lines run only when the style sheets are there; a file that fails before that is not noticed. On a real bad connection a file fails after seconds, not in the first instant. The tests lose the file just after the page has begun to show (`lose()` in `f3-repair.spec.ts`).
7. **A tap on a photo opens the page** (found while testing the squares; repaired in its own commit).
8. **Point 1 (bytes):** shorter fingerprints for on-tap files. **Point 2:** a layout without words of its own carries no list.
9. **GitHub's parts:** blocking `142:169:187:266` (was `163:162:187:234`), full nine parts, `167:175:167:146:181:215:250:157:214` (eight before). Blocking part 1 took 11.3 minutes of tests in run #441 and three full parts 12.0 to 12.5 in run #442; by the minutes of those runs each part should now stay near 10. **Look at the real minutes of this merge first.** Every test stands in exactly one part (lists compared before and after).
10. **`scripts/ci-supabase.sh` starts the sign-in service once more** when it started before the gateway and missed an email page (the first admin test then says "no email code arrived"; seen twice in a row here).

## Waiting for a yes (`PLAN.md` part 13)
★ F2-d (still open: no "yes to F2-d" came in this session) · ★ F3-a Cancel on the first sign-in screen asks too when a trial waits · ★ F3-b the question works before scripts · ★ F3-c a price on a kitchen's row · ★ F3-d single sentences instead of groups · ★ F3-e a fifth blocking part · ★ F3-f Home shows the first 60 listings, then "Show more". Older: ★ F2-a, F2-b, F2-c.

## Motion and "break it" checks
- **Motion (`animation-performance`, from the code, not recorded on a phone):** this run added no new animation. What moves is what moved before: the first six rows step in (CSS, transform and opacity), a sheet slides (the Cancel question uses the existing `.quick-sheet`), "More below" scrolls the sheet smoothly and not at all with reduced motion.
- **Break it (`break-ui`, looked at by eye and in tests):** Home with 0, 1, 3, 30 and 300 invented listings at 390 px, at 320 px in Hindi with Bigger text, and at 1280 px: nothing sideways, no cut word except a long name after two lines (its full name is on the page). A 60-character name takes two lines; a row without price or time leaves those lines out and invents nothing; a row with a square and no price has air under its one line (the square and Save decide its height). 0 listings: the light empty screen. 300 listings: all 300 rows are drawn at once, 0.7 s here, 2.3 MB of page text before compression: **fragile, not broken** (★ F3-f). Held up: one-letter and Hindi names in the square's two letters, 0 and 1 counts, the Filters button's number, long Hindi chips in the sheet. With 3 or fewer listings the Filters button is not shown (nothing to filter), as before.

## Not done, said plainly
- **★ F2-d** (the sentence "why sign in" before a trial request): no "yes to F2-d" came, so it is not built.
- **Trial sheet (A6) is PARTIAL by the brief's own measure:** the tick is in view at 390 × 844 in both languages; at 360 × 640 and smaller, and with Bigger text, it is not, and the sheet says "More below" (one tap brings the tick up, ticks nothing).
- **Self-repair (A29) has a limit:** a file that fails in the very first instant (before the style sheets are there) is not noticed. Moving the lines in front of the page's script tags needs a way into the `<head>` that Next.js doesn't offer today.
- **Not looked at on a real phone.** Everything was seen in the two phone engines here, at 320 px, in Hindi, with Bigger text and at computer width. Motion was read from the code, not recorded.
- `MISSING_MESSAGE: hostCategories.home_food (en)` in the server log of the page behind a link is older than this run and still there (rule 14, run 3).
- The full suite was not run here.

## Run 3 (from DECISIONS.md)
Fees, Students, Message, attendance and its "done" stamp, Extra tools. Not started. First: Vercel's status on this run's merge, then the minutes of all GitHub parts.
