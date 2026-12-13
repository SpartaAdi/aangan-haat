# S9d · Bundle diet — measurement report and plan (§A + §B)

Status: **built** (12 Dec 2026) to Aditya's custom plan after §A stopped at the Q5 rule; final numbers in **Build result** at the end.
§A–§B below are kept as written when the session stopped.
Paid cost of everything below: **₹0**.

## How it was measured
- Build = `main` at `0b04456` (S9c merged), `next build --webpack`, local, same env as CI (no PostHog / Sentry / Firebase keys).
  Same code as Production; local numbers reproduce STATE's S9c table to the decimal (Mark attendance 160.4 · 170.3).
- Phone: Playwright Pixel 5, every same-origin script fetched (a) until the network is idle + 1.5 s, (b) after the first tap;
  gzip -9 (`scripts/measure-js.mjs` guest, `scripts/measure-signed-in.mjs` resident/host, both from S7/S8).
- Modules: `@next/bundle-analyzer` JSON (Next 16.4.6 docs: the webpack analyzer). Static per-route report:
  `ANALYZE=true pnpm build && node scripts/perf/bundle-report.mjs` (matches the phone numbers within 0.2 KB).
- **Production itself:** this session can't open `vercel.app` in a browser (network policy). Via the Vercel connector I could
  read single files: the Production layout chunk (PostHog **on**, see F4) and Vercel's Speed Insights script (live, ≈ 5 KB gz,
  estimate from its ~14 KB raw size). Production per-route numbers were not re-measured; local `main` stands in (same code).
- The S9b timing script (`scripts/perf/measure.mjs`) wasn't run: nothing changed, so there's no before/after to compare.

## Hypothesis check
"Most of each route is the shared base" — **true**. "Supabase client and sign-in code are in that base" — **false**:
- Shared base on every route ≈ 150–155 KB. Of that, **~139 KB is Next.js + React itself** (router 67.0 + `react-dom` 62.4 +
  link 3.2 + runtime 2.4 + others). Nothing to remove there without leaving Next.js/React.
- The only optional thing left in the base is **i18n (`use-intl`), 12.2 KB**, mostly the ICU message *parser*.
- Supabase browser client: **0 KB** (all Supabase calls are server-side). Firebase + reCAPTCHA: **0 KB** on every route; they
  load only on the phone sign-in screen after the number box is touched (22.4 + 8.9 KB). Passkey helpers: lazy (1.3–4.4 KB
  chunks). Sonner, Vaul, PostHog, Sentry: lazy (S1 work holds). Icons: per-icon (`lucide-react` is optimised by Next 16.4 by
  default). No date library. Serwist registration 1.5 KB. Polyfills chunk is `nomodule` (modern phones skip it).
  No duplicate package copies in any client chunk.

## Table 1 · Per route (KB gz)
(a) until idle, (b) after first tap: measured on the phone. Shared / route-only / top modules: static report.
| Route | (a) idle | (b) first tap | Shared | Route-only | Biggest route-only modules |
|---|---|---|---|---|---|
| `/` Home, guest | 160.2 | — | 149.7 | 10.4 | page 5.4 (SearchExtras 1.2, InstallPrompt 1.1, HelpSheetButton 0.9), resident layout 2.3, icons |
| `/` Home, signed in | 165.0 | — | 149.7 | ~15 | as guest + IdeasCard/feed client parts |
| `/saved` | 154.6 | — | 149.7 | 4.9 | resident layout, icons |
| `/activities` | 156.1 | — | 149.7 | 6.4 | icons 3.2, HostNavLinks 0.9, MatchCards 0.8 |
| Profile | 162.9 | — | 149.7 | 13.1 | ProfileControls 1.0, onboarding/local 1.0, TowerPicker 0.7, Radix Slot 1.2 |
| Settings | 167.5 | — | 149.7 | ~17 | as Profile + PasskeyManager 2.1, passkey offer 3.5 |
| `/search?q=dance` | 156.0 | — | 149.7 | 6.3 | page + icons |
| `/p/[code]` | 156.0 (static) | — | 149.7 | 6.3 | icons 2.6, ShareButtons 0.9, Gallery 0.7 |
| Sign-in `/signin` | 168.6 | — | 149.7 | 4.0 | (a) includes Link prefetch of Profile (6.2+1.9) and PasskeySignIn 4.4 |
| host Today | 156.0 | — | 149.7 | 6.5 | Next helpers 2.7, icons 2.2, HostNavLinks 0.9 |
| **Mark attendance** | **160.4** | **170.3** | 149.7 | 10.8 | MarkSheet 3.3, icons 3.9, rules 0.5; **first tap +9.9 = Sonner 9.3 + Toaster 0.6 (the Undo bar)** |
| Your page `/host` | 168.0 | — | 149.7 | 13.4 | ShareButtons 0.9, HelpSheetButton 0.9, HidePage 0.6, passkey offer 3.5 |
| Fees | 160.3 | — | 149.7 | 10.8 | icons 4.3, FeesList 1.7, UpiCard 1.2 |
| Message | 162.1 | — | 149.7 | 12.5 | MessageFlow 3.6, icons 4.4 |
| Batch · time · edit | 164.4 · 161.8 · 163.2 | — | 149.7 | 12–15 | BatchForm 3.7, timings 1.2 |
| Class page (parent) | 165.5 | — | 149.7 | 15.7 | ParentClass 3.6, ParentFees 1.4, icons 4.3 |
| Offline page `/~offline` | 206.8 (static) | — | 146.5 | 60.2 | **both full dictionaries bundled** (opened only offline, from the service-worker cache) |
Every daily route ≤ 170 (a). Mark attendance (b) = 170.3 (the accepted exception).

## Table 2 · Shared base, top modules
| Module / package | KB gz | Routes | Why it's there | Candidate fix | Saved / route |
|---|---|---|---|---|---|
| Next.js app router + React (`7371`) | 67.0 | all | the framework | keep | 0 |
| `react-dom` client (`e574499b`) | 62.4 | all | the framework | keep | 0 |
| `use-intl` + ICU parser (`2516`) | 12.2 | all | `NextIntlClientProvider` in `src/app/layout.tsx:53`; `useTranslations` in client components | **precompile messages at build** (F1) | **5.0 measured** |
| `next/link` etc. (`8020`) | 3.2 | 63 of 72 | links | keep | 0 |
| Next helpers + clsx + icons base (`3840`) | 2.7 | most | shared UI | keep | 0 |
| Webpack runtime | 2.4 | all | the framework | keep | 0 |
| Root layout (analytics adapter 0.5, toast host 0.6) | 1.4 | all | `src/app/layout.tsx` | keep (already the lazy shells) | 0 |
| Resident / host bottom bar | 2.3 / 2.2 | own group | `ResidentNavLinks`, `HostNavLinks` | keep | 0 |
| `main-app` (privacy scrubber 0.6, Sentry starter 0.4) | 1.2 | all | `instrumentation-client.ts` | keep | 0 |
| Serwist registration | 1.5 (inside `7371`) | all | offline support | keep | 0 |
| Supabase / Firebase / reCAPTCHA / passkeys / Sonner / Vaul / PostHog / Sentry | 0 | — | already lazy or server-only | — | 0 |
(Fewer than 15 rows because the base only has these. Per-module sizes overcount: each is compressed on its own.)

**i18n questions from the prompt:** only the **active** language is sent, never both. But the **whole** dictionary (all 72
sections) is embedded in every full page load's HTML, not in the JS: Home HTML is 37.8 KB gz in English / 43.5 KB in Hindi, of
which the dictionary is ~27 / ~32 KB. It isn't resent on in-app navigation. Trimming it per screen is possible but any missed
key shows a raw key name on screen; it's HTML, not JS, so outside this budget → suggested for later (F6), not this segment.

## Table 3 · On-tap candidates
| Screen · thing | KB gz on tap | How often (guess) | Today | Load-on-tap OK? |
|---|---|---|---|---|
| Mark attendance · Undo bar (Sonner + Toaster) | 9.9 | every session, first mark | loads **on the first mark**, so the first Undo bar of a visit waits for a 9.9 KB download | Q2 says must be instant → preload (F3) |
| Mark attendance · "Add a child from another day" | 4.2 + **19.3** (Vaul + Radix dialog, shared by all sheets) | weekly | lazy, **not preloaded**: first open downloads ~23.5 KB | yes, with preload (F3) |
| Mark attendance · time / pickers sheet | 2.8 + 19.3 | rare | lazy, not preloaded | yes, with preload |
| Mark attendance · leave / reason sheet | 1.6 + 19.3 | weekly | lazy, not preloaded | yes, with preload |
| host Today · alerts card | 3.2–4.2 | once | lazy | yes (already) |
| Home · Need help sheet | 2.0 + 19.3 | rare | lazy | yes (already) |
| Home · Filters sheet | ~2 + 19.3 | weekly | lazy | yes (already) |
| Home · voice search | small | rare | lazy | yes (already) |
No on-tap chunk is over 30 KB. Biggest: any first sheet ≈ 23.5 KB (the shared Vaul chunk).

## Ranked fixes
| # | Fix | Route · EXISTS/WEAKER/NEW | What moves | Files | Saves | Risk | Test | Confidence |
|---|---|---|---|---|---|---|---|---|
| F1 | next-intl **precompile** (`experimental.messages.precompile`, same library, build-time ICU) | every route · EXISTS | ICU parser out of the base; messages compiled at build | `next.config.ts`; the 9 app files that import `messages/*.json` directly (search page, admin actions + concierge actions, admin demand, admin `t.ts` + `client-t.ts`, categories, poster, offline page) must read text through next-intl or a raw import, because precompile also rewrites those imports (unit tests run under Vitest, outside webpack: unaffected) | **−5.0 on every route** (measured): Mark attendance 160.4 → **155.4**, first tap 170.3 → **165.4**; Today 156.0 → 150.9; Home 160.2 → 155.2 | medium: it's flagged "experimental" in next-intl 4.15; touches how every string is formatted (plurals, Hindi, `t.rich`) | full e2e incl. Hindi + Bigger text, unit tests that read the JSON, S9d-5 | size 9/10 (measured); no-visible-change 7/10 until the full suite runs |
| F2 | Offline page: use the precompiled/active dictionary instead of bundling both | `/~offline` · EXISTS | ~50 KB out of the service-worker precache | `src/app/~offline/OfflineContent.tsx` | ~50 KB once per install (not a daily route) | low–medium (offline path) | S9d-6 offline | 6/10 |
| F3 | Preload on intent: Sonner on Mark attendance at first pointer-down on a row; Vaul + sheet chunk when its button scrolls into view / pointer-down | Mark attendance · EXISTS (faster first open) | nothing moves; fetch starts earlier | `MarkSheet.tsx`, `toast.ts` | 0 KB (it's a speed fix, not a size fix) | low | S9d-2/3/4 | 7/10 |
| F4 | PostHog **slim build** (`posthog-js/dist/module.slim`, same library) | every route, **after idle** · EXISTS | 118.7 → ~54 KB (gzip of the dist files: 123.9 vs 54.0) | `src/lib/adapters/analytics/index.ts` | ~−65 KB once per phone (cached after); 0 on the 170 rule | low–medium: must confirm `capture` + `before_send` + persistence behave the same (our config already turns off everything slim drops) | unit (scrubber), an events check with a test key | size 8/10; behaviour 6/10 until checked |
| F5 | Speed Insights on Today / Mark attendance / Fees / Message | those 4 · NEW measurement | Vercel's deferred script (≈ 5 KB gz, not app JS) | `SpeedInsightsTags` placement | +≈5 KB after paint | low | S9c tests | only if F1 ships (F1 frees 5.0 there ≈ the script) |
| F6 | Per-screen dictionary (HTML) | all · EXISTS | ~20 KB of HTML per full load | provider per route group | HTML only | **high** (missing key = raw key on screen) | full suite | not for S9d |
| — | Supabase / Firebase / passkey / icon / date / polyfill / duplicate fixes | — | already done or nothing there | — | 0 | — | — | 9/10 |

**Realistically freeable on Mark attendance first load: 5.0 KB (F1 only).** That is below the Q5 threshold (10 KB), so per the
prompt I stopped here.

## Steelman against doing F1 at all
5 KB is ~3 % of Mark attendance, roughly 40 ms on 4G and a little parse time. In exchange, every string on every screen goes
through a build-time compiler marked "experimental", and 9 app files that read the message files directly must change. If a
plural or a Hindi string formats differently, it's a visible bug on the one screen hosts use daily. Doing nothing keeps
Mark attendance at 160.4 (≤ 170) and S10 still has ~10 KB of room on most screens.

## Questions for Aditya (defaults in bold)
- **Q5 · Stop or go?** Under 10 KB is freeable on Mark attendance (5.0 KB). Options: **(A) stop here, record the numbers**
  (prompt's default) · (B) small diet: F1 + F4 (+ F2), then F5 if F1 lands · (C) B + F3 (faster first Undo / first sheet).
  My pick: **B** (6/10): it's cheap, ₹0, gives every screen 5 KB room before S10, and F4 is the biggest real download on a
  phone's first visit. A is the safer default.
- **Q1 · Budget rule:** adopt "first load (until idle, before any tap) ≤ 170 KB gz per route; each on-tap chunk ≤ 30 KB gz and
  usable < 300 ms on throttled 4G" **yes**, soft target ≤ 155 for Mark attendance and Today. Note: with F1, Mark attendance
  lands at 155.4 (0.4 over the soft target); Today 150.9.
- **Q2 · Undo bar:** today it is **not** in the first load (Sonner arrives with the first mark). Moving it into the first
  load costs +9.9 (160.4 → 170.3 until idle; with F1 165.4). Default **preload at first touch of a row (F3), not first load**.
  "Preload on idle" would count in the until-idle number, so the sheets would also preload on intent, not idle.
- **Q3 · Library swaps:** none proposed. F1 and F4 use other builds of the **same** libraries (next-intl, posthog-js). OK? **yes**.
- **Q4 · Sign-in split:** already the case (Firebase/reCAPTCHA/passkey 0 KB outside sign-in). Nothing to do.
- **Speed Insights (standing rule):** only if F1 ships: it frees 5.0 KB on Today / Mark / Fees / Message ≈ Vercel's ~5 KB
  script. **Ask again with the exact numbers after F1.**

## If approved (B): build order
1. Part 1 · F1 precompile + move the 9 direct importers; re-measure all routes; full e2e (both phones), Hindi + Bigger text screenshots before/after at 320 px.
2. Part 2 · F4 PostHog slim; check events reach PostHog's format with the scrubber (unit) and a test key (no real data).
3. Part 3 · F2 offline page; S9d-6 airplane-mode test.
4. (C only) Part 4 · F3 preload on intent; S9d-2/3/4.
5. Docs + budget rule (if Q1 yes) + `docs/PRODUCT.md` (standing rule).

## Build result (Aditya's custom plan, 12 Dec 2026)
**Aditya's answer:** "1. PostHog slim build. 2. Lighter offline page. 3. Preload sheets + Undo bar on touch/visibility.
4. Skip the i18n precompile. 5. Turn Speed Insights ON for all screens, including Today, Mark attendance, Fees and Message.
Keep it loading after the page appears, and send route patterns only, never names or IDs. Report the KB change; I accept it.
6. FYI: Speed Insights is already enabled in the Vercel dashboard. Vercel's bot PR #10 was closed unmerged; don't recreate it.
Keep the report script and plan doc. Run lint + typecheck + unit before every push. Merge on green."
Q1 (new budget rule): **adopted by Aditya on 13 Dec 2026 with the defaults** ("Yes, adopt the budget rule with the defaults"): first load ≤ 170 KB, on-tap chunk ≤ 30 KB and usable < 300 ms, soft target ≤ 155 KB for Mark attendance and host Today. Written into DESIGN.md and SEGMENTS.md; `bundle-report.mjs` flags it. Paid cost: ₹0.

| Fix | Status | Result |
|---|---|---|
| F1 precompile messages | **skipped** (Aditya) | would have been −5.0 KB per route |
| F4 PostHog slim | done | analytics download after idle 118.7 → **52.2 KB gz** (once per phone, then cached); same events (`scripts/perf/posthog-check.mjs`), only `$recording_status` no longer sent |
| F2 offline page | done | **206.8 → 150.9 KB** (words come from the server, not both dictionaries in its code) |
| F3 preload on intent | done, trimmed | first open of a preloaded sheet **~305 → 4–12 ms**; Undo bar 73–77 ms on slow 4G; cost **+25 bytes** on Mark attendance (see below) |
| F5 Speed Insights everywhere | done | **0 bytes of app JS**; Vercel's own script (≈ 5 KB gz, estimate from its ~14 KB raw size) loads with `defer` after the page appears, on every screen now incl. Today, Mark attendance, Fees, Message; route patterns only |
| F6 per-screen dictionary | not in S9d | — |

**Preload, honestly:** the first version (shared listener helper, "came into view" trigger, toast code imported from the
screen) cost +0.4 KB until idle and pushed Mark attendance after the first tap to 170.7, then 171.0 KB (webpack made a second
copy of the toast host). Trimmed to plain press handlers (the pattern the sign-in screen already used), the Undo bar warmed
through the app's own toast host, and the invisible placeholder icon on unmarked rows replaced by an empty box of the same
size. "Came into view" and focus triggers dropped: their bytes didn't pay off on this screen. Exact: Mark attendance
174,123 → 174,148 bytes gz after the first tap (+25); every page without a sheet button −16 bytes.

### Table 1 · after (Pixel 5, gzip -9, local builds of `main` `0b04456` and `seg/s9d`, same machine and database)
| Route | `main` (a) idle | S9d (a) idle | Change |
|---|---|---|---|
| Home, guest · signed in | 160.2 · 165.1 | 160.2 · 165.1 | 0 |
| Saved · My activities | 154.6 · 156.1 | 154.6 · 156.1 | 0 |
| Profile · Settings | 162.9 · 167.5 | 162.9 · 167.5 | 0 |
| Search | 156.0 | 156.0 | 0 |
| Sign-in | 168.6 | 168.7 | +0.1 (cause not traced; under 0.1 KB, could be rounding) |
| host Today | 156.1 | 156.0 | −16 bytes |
| **Mark attendance** (a) · (b) after first tap | 160.4 · 170.3 | 160.4 · 170.4 | **+25 bytes** (170.332 → 170.356, rounds up) |
| Class page (parent) | 165.5 | 165.5 | 0 |
| Batch · time | 164.4 · 161.8 | 164.4 · 161.8 | 0 |
| Your page · Fees · Message | 168.0 · 160.3 · 162.1 | 168.0 · 160.3 · 162.1 | 0 |
| **Offline page** | 206.8 | **150.9** | **−55.9** |
| PostHog (after idle, once) | 118.7 | **52.2** | **−66.5** |
Every route ≤ 170 until idle. Mark attendance after the first tap: 170.4 displayed (+25 bytes over the 170.3 Aditya accepted once).

**Timing (S9b script, local, 5 runs):** TTFB medians within ±2 ms on every route, same database calls and waves. Production
couldn't be timed from this session (network policy).
**Pixels:** 24 before/after pairs (Home, Profile, sign-in, Today, Mark attendance plain / with Undo bar / with a sheet open,
parent class page × English, Hindi, Bigger text at 320 px) are pixel-identical.
**Tests:** S9d-1 … S9d-6 on both phones; full local suite 643 passed in one run plus 30 re-run after the run hit local
limits (IST midnight guard, local SMS cap); PR CI full suite green on both parts.
