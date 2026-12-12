# Segment prompts

The briefs Aditya pasted to start each segment, kept word for word. Earlier segments' briefs were not saved here.

## S9b

S9b · Speed + mode switch: Claude Code prompt
Paste into: DESKTOP Claude Code (Aditya's main account). Not the browser account (it built S9; alternate accounts, never two segments at once). Start a new session in the `aangan-haat` repo. Paste everything below the line. Written 12 Dec 2026, from Aditya's iPhone feedback on prod after S9. Fix segment: must land before S10.
You are continuing Aangan Haat (repo `SpartaAdi/aangan-haat`, live at aangan-haat.vercel.app; Next.js App Router on Vercel + Supabase, one database shared by Production and previews). Production = S1–S9 on `main` (`8735654`, S9 = PR #7). This segment is S9b · Speed + mode switch: a fix segment, no new features.
How this session runs

* Mode: measure → plan → auto-proceed. Do §1 (measure) first and post the numbers and the plan. Then build without waiting, except the items marked ASK (§3.4): those need Aditya's yes. When something else is unclear, pick the option that changes less and is easier to undo, list it under "Decisions I made", and carry on.
* Order: Part 0 (docs fix) → Part A (mode switch bug) → Part B (speed) → Part C (privacy hint). One green commit per part. One branch `seg/s9b` from the latest `origin/main`, one PR. Never commit to `main` directly.
* If the session runs out of room, stop at a green commit and write in `docs/STATE.md` exactly where you are, so a new session can finish.
* No guessing on speed. Every speed change must name the measured cause it fixes and show the before/after number. A change with no measured cause doesn't ship.

0. Before you write code

1. Pre-flight (stop if it fails): `git fetch origin`. Check `git merge-base --is-ancestor 8735654 origin/main`. Check the latest `main` checks ("CI" and "Database migrations") are green (if running, re-check every 5 min, up to 30 min). If red, stop and tell Aditya which check/test and the run link.
2. Branch `seg/s9b` from latest `origin/main`.
3. Read `docs/STATE.md`, `docs/SEGMENTS.md` (S9 entry + standing rules), `docs/ARCHITECTURE.md` (§1 stack, decision log), `docs/DESIGN.md`, `docs/PRODUCT.md` (if present), `docs/PHONE-TESTS-MAP.md`, the `aangan-ui` skill, and the Next.js docs for the installed version in `node_modules/next/dist/docs/` (caching, `loading.tsx`, prefetching, `staleTimes`, `revalidatePath`/`router.refresh`, middleware). Don't rely on remembered Next.js behaviour; it changed across 14 → 15 → 16.
4. Conventions as before: writes only through security-definer functions, migrations only via the "Database migrations" Action, never edit a pushed migration, never overwrite an i18n key, step IDs at the start of e2e titles, flaky-test rule from S9 §1 (>45 min → CI-only skip + STATE "Known flakes", max 2, never privacy/RLS/money).

Part 0 · Fix STATE.md first (own commit)
`docs/STATE.md` still says S9 is "merge on green". S9 merged as PR #7, prod `8735654`, 12 Dec 2026 ~15:50 IST. Update: S9 status = merged, merge commit, CI minutes now (full suite on PRs ~21 min, push ~4 min), and add S9b as "in progress". Keep the rest as is.
Part A · Bottom bar doesn't follow the Host/Resident switch (bug)
What Aditya saw (iPhone, installed app, 12 Dec): In Profile (under More) he switched Host → Resident. The bottom bar stayed the host bar (Today · Your page · More). Tapping Today opened Mark attendance; Your page opened My page. Only a full app refresh showed the resident bar (Home · Saved · My activities · Profile).
Do:

1. Reproduce first in a failing Playwright test on both phones (`S9b-1`), before any fix. Then find the cause; write it in one line in the PR. Likely suspects to check, in this order: the bar is rendered in a shared layout that doesn't re-render on client navigation (layouts persist); the mode lives in a cookie that's set but the server tree isn't refreshed (`router.push` without `router.refresh()` / no `revalidatePath(..., 'layout')` in the action); the client Router Cache serving the old tree; the service worker serving a cached shell.
2. Fix so the bar changes instantly on switch, both directions (Resident → Host too), with no refresh, and the first tap after switching goes to a screen of the new mode. Prefer the fix that removes the stale state at the source (e.g. the switch is a server action that sets the mode and revalidates the layout, or the bar reads mode from one client source that the switch updates), not a `window.location.reload()`.
3. Guard the routes too: if someone in resident mode lands on a host-only route via a stale link or back button, they get the resident version or a redirect to Home, never a host screen in resident chrome (and the reverse). Back button after switching must not resurrect the old bar.
4. Keep the switch where it is (Profile / More). Principle 4: no new nav item, no extra bottom-bar tab. Allowed: make the switch row the first row of Profile/More and one tap (no confirm dialog) if it isn't already. Label in plain words: "Switch to resident view" / "Switch to host view" (Hindi in i18n).
5. Tests (both phones): `S9b-1` Host → Resident: bar shows Home · Saved · My activities · Profile immediately; tapping each opens a resident screen. `S9b-2` Resident → Host: host bar immediately; Today opens host Today. `S9b-3` After switching, back button + a direct host URL in resident mode never show host chrome. `S9b-4` Mode survives a full reload and a cold app start (installed-PWA path if testable; else note it for the phone walk). Unit test for whatever holds the mode.

Part B · Speed
What Aditya felt (iPhone, prod, 12 Dec): tab to tab (Home → Saved → My activities → Profile) lags on every tap; Profile → Home took ~7–8 s; a full refresh is slow. Noticeable since S9 (Home moved to server rendering: feed, chips, tower counts, demand terms). Target: a tab tap feels instant (visible response < 100 ms, skeleton or content), content on screen < 1 s for warm navigations, and Home TTFB measured before/after.
B.1 Measure first (post these numbers before changing anything)
Measure on Production (`8735654`) and on the `seg/s9b` preview, signed in (resident with a tower, and host) and signed out. Use a script you commit under `scripts/perf/` so it can be re-run later.

1. Regions: Vercel function region for this project (project settings / `vercel.json` / build output) vs the Supabase project's region. Also where Firebase/other auth calls go. Write both. (If functions run in e.g. `iad1` Washington and Supabase is in Mumbai, every DB round trip crosses the world; that alone can explain seconds.)
2. TTFB and total server time per route, 5 runs each, median + worst, cold vs warm: `/`, `/saved`, `/activities`, `/profile` (or whatever the resident Profile route is), `/search?q=dance`, `/host/today`, Mark attendance, `/p/[code]`. Measure from where you are and note your location; also use Vercel's own function duration (logs/observability) so the number isn't just your network.
3. Inside the server render: add temporary `Server-Timing` headers (or structured timing logs) per route: auth/session check, each Supabase call (count + ms each), render. List every DB call Home makes, sequential vs parallel, and flag N+1 patterns (e.g. one RPC per listing card for seats/next time/price/tower count).
4. Middleware: what runs on every request (e.g. `supabase.auth.getUser()` = a network call to Supabase Auth on every navigation, including prefetches), and its ms.
5. Caching / rendering mode: for each route, is it fully dynamic (`cookies()`/headers read at the top), static, or partially cached? Does a client tab switch refetch the whole RSC payload every time? Any `loading.tsx` per route group? Are bottom-bar links `<Link>` with prefetch, and does prefetch actually happen for dynamic routes in this Next.js version?
6. Client side: JS per route (gzip, until idle + after first tap) as in S9; long tasks on tab switch (Pixel 5 profile, 4× CPU throttle); hydration cost; anything the service worker does on navigation (network-first vs cache).
7. DB: `EXPLAIN ANALYZE` the slowest 3 queries/functions from step 3; missing indexes; `get_advisors` performance warnings if available.
8. Cold starts: how often a navigation hits a cold function (Vercel logs), and the cold vs warm difference.

Post a table: route · TTFB median/worst · server ms · DB calls (count, sequential) · middleware ms · JS gz · cause(s). Then a ranked list of causes by ms saved.
B.2 Fix the measured causes (ranked by ms saved)
Apply only what the numbers support. Candidates you'll likely need, each only if measured:

* Instant feedback: `loading.tsx` skeletons for each tab route (Home, Saved, My activities, Profile, host Today, Your page), sized to the real layout (no jump), so a tap paints immediately. Bottom bar shows the tapped tab as active at once (optimistic), with no spinner on the bar itself.
* Fewer, parallel DB calls: collapse Home's feed into one security-definer RPC returning cards with seats/next time/price/tower count computed in SQL (no per-card calls); run independent calls with `Promise.all`; dedupe the session/profile read per request (React `cache()`).
* Middleware: don't make a network auth call on every request if a local JWT/cookie check is enough for routing; skip middleware for static assets and prefetch requests where safe. Security must not weaken: RLS and server-side checks stay the source of truth.
* Cache what's public: parts identical for everyone (category chips, bucket list, "What neighbours are asking for" terms, signed-out feed) can be cached with short revalidation (e.g. 60 s) and tag invalidation on publish/pause. Never cache anything per-person in a shared cache (tower counts, saved hearts, mode, names). Write which data is cached, for how long, and what invalidates it.
* Router cache / prefetch: make tab switches reuse recent payloads where the installed Next.js version allows (e.g. `staleTimes`), as long as data the person just changed (save, mode switch, mark attendance) is still fresh right after the change.
* Service worker: navigations network-first with a fast fallback; never serve a stale HTML shell that carries the wrong mode (ties to Part A).
* Indexes for the slow queries found in B.1.7 (additive migration only).

B.3 Region or paid settings: ASK (stop and wait for Aditya)
If B.1 shows a region mismatch, or a fix needs a paid setting (Pro plan, Fluid/always-warm options with cost, a Supabase add-on, a different Supabase region = project migration), don't change it. Write to Aditya: the measured ms it would save, the exact setting and where it is, the monthly cost in ₹ (from the official pricing page, with link), whether it can be undone, and your recommendation. Continue with everything else meanwhile. A free setting change on Vercel (e.g. function region on the current plan) still needs his yes, because it affects Production for all users; give him the one-click path.
B.4 Budgets (hold or improve)

* Home ≤ 170 KB gzip (until idle + after first tap). Mark attendance: add 0 KB (it's at the limit). `/host/today`: add 0 KB. Every other route ≤ 170.
* Before/after table in the PR and STATE.md: JS sizes and the B.1 timing table re-run on the `seg/s9b` preview.

B.5 Tests

* `S9b-5` Each tab route has a `loading.tsx`; tapping a tab shows the skeleton or content within 100 ms (Playwright timing on the preview, generous CI tolerance; log the real number).
* `S9b-6` Home makes ≤ N DB round trips (N from your fix; assert via the timing header or a test hook, not by reading prod logs).
* `S9b-7` After save/unsave, mode switch and mark attendance, the next view shows the fresh state (no stale cache).
* `S9b-8` Signed-out cached Home never contains per-person data (privacy guard: run as resident A, then signed-out, then resident B of another tower; no tower count or heart state leaks). Add `/`, `/saved` to the `phone-resident` privacy guard if not already.
* pgTAP for any new/changed RPC (live pages only, public fields only, tower count rules from S9 unchanged: signed-in, own tower, ≥ 2).
* A committed perf script (`scripts/perf/`) that prints the B.1 table, documented in STATE.md. Not a CI gate (network noise); run it manually.

Part C · Privacy hint under the demand box
Under "What are you looking for?" add one muted line: "Please don't add children's names or flat numbers." (Hindi in i18n; DESIGN §8 copy rules, no new i18n key overwritten). No other change to the demand box. Test `S9b-9`: the hint shows in EN and HI at 320 px with Bigger text, no clipping. (Background: demand texts are free text and may hold names; raw texts stay admin-only as built in S9.)
Admin: make ideas/kits publishing findable
Aditya didn't know how to publish the S9 idea and kit drafts. Don't build anything new for this. In your final report, give him the exact URL of the admin screen where drafts are published (e.g. `/admin/ideas`), what to tap, and confirm it works on a phone browser. If there's no publish control at all, stop and say so instead of building one.
7. Stop conditions

* Pre-flight fails.
* Any ASK item (§B.3).
* A fix would weaken RLS, put per-person data in a shared cache, or skip a server-side auth check.
* Home over 170 KB, or Mark attendance / Today would grow.
* A migration can't be additive (Production runs on the same DB the moment you push).
* A privacy/RLS/money test fails and you can't fix it, or a 3rd known flake.
* Measurements show the slowness is mostly outside the app (e.g. Aditya's network or device): report the numbers and stop before refactoring.

8. Out of scope
New features of any kind · S10 (trials/booking) · visual redesign (V2 polish) · moving the mode switch out of Profile or adding a nav item · changing the host's 3-tile Today · a different hosting or DB provider · paid plans or region changes without Aditya's yes.
10. Done means

* Every check green on the S9b PR (CI full suite + "Database migrations"); PR body has the cause of the bar bug, the B.1 before/after timing table, the JS size table, and "Decisions I made".
* Merge on green (phone steps deferred to after S10, as for S9): merge commit, no squash, no force push. Confirm Vercel Production deployed it and post-merge `main` checks are green. Re-run the perf script against Production after deploy and paste the numbers.
* Docs: `docs/STATE.md` (S9 merged fix from Part 0, S9b built, timing + size tables, known flakes, perf script usage), `docs/SEGMENTS.md` (S9b entry, In/Out), `docs/ARCHITECTURE.md` (decision log: mode-switch mechanism, what's cached and for how long, middleware auth approach, any new RPC/index, regions as measured), `docs/PRODUCT.md` (mode switch flow; skeletons on tab routes), `docs/PHONE-TESTS-MAP.md`, this prompt in `PROMPTS.md` under S9b.
* UI self-QA: `aangan-ui` checklist + screenshots at 320 px, Hindi and Bigger text, for Profile (switch row), both bottom bars, each skeleton, and the demand hint. Fix and re-verify before reporting done.
* Final report to Aditya: what was slow and why (numbers), what changed, any ASK items with cost, the admin URL for publishing ideas/kits, and the manual phone steps below.
* Manual phone steps (real iPhone, installed app, after S10 with the retests; add to `docs/PHONE-TESTS.md`):
   1. S9b-M1 Profile → Switch to resident view → bar changes at once to Home · Saved · My activities · Profile; tap each, all resident screens. Switch back → host bar at once; Today opens host Today.
   2. S9b-M2 Close the app fully, reopen: same mode as you left it, correct bar.
   3. S9b-M3 Tap Home → Saved → My activities → Profile → Home: each tap responds at once (skeleton or content), content within ~1 s on 4G. Note any tap over 2 s with the time of day.
   4. S9b-M4 Pull to refresh / reopen from the Home Screen: Home shows content in under ~2 s on 4G.
   5. S9b-M5 Demand box shows "Please don't add children's names or flat numbers." in English and Hindi.
