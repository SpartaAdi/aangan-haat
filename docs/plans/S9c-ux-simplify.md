# S9c · UX simplify — plan (approved 12 Dec 2026; final, as built)

Written 12 Dec 2026 from the S9c brief (audit §2, IDs A-, V-, H-, P-, T-, E-, M-, Y-, C-, X-). **Only remove, merge, move, reorder, re-word.** No new features, no restyle, no database change.

- Branch `seg/s9c` from `origin/main` `ab5e15e` (S9b merged, CI ✓, Database migrations ✓).
- **Paid cost: ₹0.** Speed Insights has a free tier (Vercel docs: "downgrade to the Speed Insights free tier"; "Plus" is the paid add-on). The exact Hobby quota could not be read from this session (vercel.com is blocked here): I re-check it in Part 0 before adding the package; if anything needs a paid plan, I stop and ask.
- **Migrations: none.** Two brief items would need one (photo count pill, true one-off class): both are left out (Q3, Q6).

## Aditya's answers (12 Dec 2026)
**"Defaults for all."** Plus: (1) the search input uses `enterkeyhint="search"` so the keyboard's Search key submits (already true since S9; S9c-1 now asserts it); (2) Speed Insights stays **off** Today, Mark attendance, Fees and Message now; **S9d** turns it on there if the bundle diet frees the room.

## Questions asked (defaults chosen)

| # | Question | My default |
|---|---|---|
| **Q-A** | **The "Showing…" line is not a filter today.** "Showing Food, Learn & Play for 5–7 near B2" repeats what you answered in the welcome steps, but the feed below shows *everything* (those answers don't filter it). Moving it to the top (A-1) would put a sentence that isn't true at the top of Home. | The line at the top describes **what is actually on screen**: "Showing everything · your tower (B2) first" → "Showing Food" → "Showing Learn & Play · Movement · ages 5–7"; "Change" opens the filters. Your saved welcome answers stay in your account but stop being shown as if they filter. (Alternative: make the welcome answers really pre-filter the feed — that's new behaviour, so not S9c.) |
| **Q-B** | **"Typing searches live"** (A-2). Live as-you-type means new code on Home and a request to the server on every pause in typing. Today search works with zero JS: type, press Search/Enter, results page. | Keep **search on Enter/Search button** (no live typing). One box only; the old "What are you looking for?" box goes; no results → "Didn't find it? Tell neighbours…" + one button that sends the typed words (same rules, same privacy hint). Keeps Home light. |
| **Q2** | Listing cards (V-2). A "1/3" photo-count pill needs the feed to return how many photos a page has; today it returns only the first photo, so a count needs a database change. | **One thumbnail on the right, no count pill, no swipe** in S9c. Cards without a photo show the category icon tile. Count pill can ride along with S10's migration if you want it. |
| **Q-D** | Speed Insights (Part 0) goes in the shared layout, so it would add a small script (~1–2 KB) to **every** screen, including Mark attendance and Today, which have a +0 KB rule. | Speed Insights on **resident screens, Your page, sign-in and admin**; **off on the 4 host daily screens** (Today, Mark attendance, Fees, Message) until you say yes to the extra KB there. |
| **Q1** | Profile: rarely used rows one tap down under one **"Settings ›"** row? | **Yes.** Settings = Alerts (both controls), Face ID devices, Admin console (admin only), See the welcome screens again. Bigger text and the host/resident switch stay on Profile. Sign out stays at the bottom of Profile. |

**Defaults I'll use unless you say otherwise:** Q3 time chips fill Start and set Ends = Start + 1 hr (one source of truth) · Q4 "Remove us from this class" only at the bottom of the class page, behind a confirm · Q5 Food empty state: one "Tell neighbours what you need" button + text link "Invite someone who runs one" · Q6 "Add a class today" = shortcut to an existing batch only, no one-off class (no migration) · **H-3** the "Your page" card leaves Home entirely (hosts reach it from Profile's Your page card and the host bar).

## New Home order (H-1, V-1) — 320 px, signed in

```
[ toran ]                                   [bell] [EN|हि]
Hello Aditya                                ← one greeting line (no hero card)
[ 🔍 Search dance, tiffin, tuition…   🎤 → ]   ← the only search box
Showing everything · B2 first      Change     ← A-1 (Q-A)
[🎨 Learn & Play] [🍲 Food] [✂ Services…]     ← V-13: one row of small chips (≥ 44 px)
┌────────────────────────────┬──────┐
│ Aditya's Chess class       │ img  │       ← V-2 compact card, ~3 per screen
│ Aditya · B2                │ or   │
│ 5–7 · Thu 4:30 PM          │ icon │
│ ₹1,500/month · 3 seats left│  ♡   │
└────────────────────────────┴──────┘
… feed …
(Install card, once, dismissible)            ← V-4/H-7
[ Need help? ]  → sheet: WhatsApp Aditya · Email us   ← V-3 (no email line)
```
No results / empty category: "Didn't find it?…" + one button · "Invite someone who runs one" link · "Start one yourself: ideas and kits" link (A-4b).

## New Profile order (V-5 + P-8) — fits ~1.5 screens at 320 px

```
Profile  ✓ Flat confirmed                   ← A-3/V-5 (unconfirmed: the Confirm-your-flat card stays)
Aditya Singh                   Edit profile › ← phone/email move inside Edit profile
[⇄ Switch to resident view]                 ← first row (hosts) (A-5)
┌ Your page: Aditya's Chess class · Live  ┐ ← V-6/P-1: one card
│ Switch page · Make another (up to 3)    │
└─────────────────────────────────────────┘
Tower B2 · Change                           ← one line
[💡 Want to start something from home? See ideas and starter kits]   ← V-8 (residents; hosts get it on Your page)
Bigger text                          [○]
Settings ›                                  ← Q1: alerts, Face ID, admin, welcome screens
Help, complaints & terms ›                  ← P-4 (one row; Help links to Terms/Privacy)
[ Need help? ]                              ← V-3 sheet
Sign out
```
Language row removed (P-3/V-14); EN/हि toggle stays in the top bar.

## Screen-by-screen

| Screen | Tag | Audit IDs | What changes | Main files | JS (gzip) |
|---|---|---|---|---|---|
| Root layout | NEW | Part 0 | `<SpeedInsights />` (async, after paint), route patterns only, no custom events; off on host daily screens (Q-D) | `src/app/layout.tsx` or group layouts | +~1–2 KB where on; **0** on Today/Mark/Fees/Message |
| Home `/` | WEAKER | V-1, A-2, A-1, H-1, V-13, V-2/H-2, H-3, H-4, V-3, V-4/H-7, A-4b | greeting line; DemandBox removed from Home; summary of the real view under search; chips row; compact cards; Your page card removed; help sheet; install card once | `(resident)/page.tsx`, `discover/*`, `ListingCardView.tsx`, `PrefsSummary.tsx`, `InstallPrompt.tsx` | ≈ 0 to +1 (help sheet button is client; DemandBox/SearchBox were already 0-JS server parts). Budget ≤ 170 |
| Search `/search` | WEAKER | A-2 | no results → "Didn't find it?…" + one send button (demand flow, ≤ 5/day, scrubbed, privacy hint) + ideas link | `search/page.tsx`, `DemandBox.tsx` (slimmed to "send these words") | ≈ 0 |
| Listing card (all lists) | WEAKER | V-2, H-2 | text left, thumbnail/icon right (~96 px), save in contrast pill, text never on photo | `ListingCardView.tsx`, `FeedList.tsx` | 0 (server) |
| Profile | WEAKER | V-5, A-3, A-5, V-6/P-1, P-2, P-3, P-4, P-5, V-7, V-8, V-3 | order above; new `/profile/settings` page holds alerts (toggle + this phone), Face ID, admin, welcome-again | `profile/page.tsx`, new `profile/settings/page.tsx`, `MyPageRow.tsx`, `PasskeyManager.tsx`, `profile/name` (shows phone/email) | ≈ −1 (alerts switch + passkey manager move off Profile) |
| Face ID | WEAKER | V-7 | "Add this device" hidden when **this phone** is in the list: the phone remembers its own passkey id when it adds one or signs in with one; an older registration that the phone doesn't know yet → tapping Add says "This phone is already set up" (WebAuthn refuses a duplicate) and remembers it | `PasskeyManager.tsx`, passkey sign-in | 0 on Profile (lives in Settings) |
| Host Today | WEAKER (empty state only) | V-9, T-1 | "No classes today" empty state button = **Add a class today** → pick a batch → that batch's "Change time for one day" (today is a batch day) or Edit batch with today ticked; "Mark another day" becomes a text link. No 4th tile | `host/today/page.tsx` | must be **+0**; measured |
| Edit batch | WEAKER | E-1, E-2, V-10, E-3 | name = filled field + "Ideas: …" chips that fill it; time chips set Start, Ends = Start + 1 hr, chip lit only when it equals the picker; **Every day** chip; Weekdays + Weekends together = every day, chips follow the days; > 3 hr soft check "This class runs 10 hrs. Right?" Yes / Fix | `batches/BatchForm.tsx` | +~0.3 (batch route 164.4 → ≤ 170) |
| Batch page | WEAKER | E-4 | three links → rows with icons (≥ 44 px); Archive last, muted | `batches/[id]/page.tsx`, `RosterView.tsx` | 0 |
| Mark attendance | WEAKER | M-1, V-11 | nobody to add → no sheet: link disabled + the sentence under it; renamed "Add a child from another day" + "For a child making up a missed class."; toasts never over a sheet | `attendance/[batch]/[date]/MarkSheet.tsx`, `MakeupSheet.tsx` | must be **+0**; measured; if a few bytes appear, I report and ask |
| Your page `/host` | WEAKER | V-8, V-12, Y-1, H-3 | ideas card at the top; filled rows show their value (first line of About you etc.); "Class times" row just opens Batches | `host/page.tsx` | ≈ 0 |
| Parent class list / class page | WEAKER | C-1 | remove link only at the bottom of the class page, behind the existing confirm | `activities/MyClasses.tsx`, `activities/[enrollment]/ParentClass.tsx` | ≈ 0 |
| Food / category empty | WEAKER | H-4, A-4b | one primary button + invite link + ideas link | `discover/Nobody.tsx` | 0 |

**i18n:** new keys only (EN + HI), old keys retired in a follow-up. Hindi checked at 320 px + Bigger text.

## Order of work (one green commit per part)
0. Speed Insights (Q-D) + KB before/after table.
A. Home + search + cards. B. Profile + Settings + Face ID. C. Host (Today, Edit batch, batch page, Mark attendance, Your page). D. Parent. E. Report-only: X-1 (admin code: checked by Supabase's own MFA, not our code; I report the likely cause), X-2 (re-measure with `scripts/perf/measure.mjs`), X-3 (list test pages on Production, delete nothing). Then docs (+ Sentry pre-M2 line), tests S9c-1…15, 320 px screenshots EN/HI/Bigger text.

## Stop conditions (from the brief)
Home > 170 KB · Today or Mark attendance grows without your yes · a migration needed · a privacy/RLS/money test fails · 3rd flake.


## As built (final, 12 Dec 2026)

**Audit IDs done:** A-1, A-2 (+ `enterKeyHint="search"`), A-3, A-4 (as V-8 card + Home empty-state link), A-5, V-1 … V-14 (V-2 without the count pill: Q2), H-1, H-2, H-3 (dropped from Home), H-4, H-7, P-1 … P-8 (Settings one tap down: Q1), E-1, E-2, E-3, E-4, M-1, Y-1, C-1. **Kept as is (EXISTS):** H-5, H-6, T-1, M-2, C-2, V-15. **Skipped:** photo count pill (Q2, needs a photo count on each listing) · true one-off classes (Q6, needs a data change) · admin console cleanup (later). **Report only:** X-1, X-2, X-3 (findings in STATE.md › S9c).

**Speed Insights (Part 0), changed from the plan:** not the npm package. Its React component landed in the root layout's shared chunk (+1.4 KB on every screen, Today included), so the layout prints two small server-rendered script tags instead (queue + privacy filter, then Vercel's own deferred `/_vercel/speed-insights/script.js`), only on Vercel (or `SPEED_INSIGHTS=1`). App JS +0 on every route. Today, Mark attendance, Fees and Message print nothing, and the filter drops them after a tap. Every data point's URL is its route pattern (no query, hash, ids or tokens). Privacy page unchanged: Vercel's docs (Speed Insights drain format) list only the metric, its value, the page path, an anonymous device number and the country. Cost ₹0: Speed Insights has a free tier; the exact Hobby quota couldn't be read from this session (vercel.com blocked), so Aditya checks the Enable screen.

**JS (gzip KB, Pixel 5) before → after:** Home guest 163.1 → 160.2 · Home signed in 167.9 → 165.1 · Profile 166.9 → 162.9 · Settings (new) 167.5 · My activities 157.9 → 156.1 · class page 165.2 → 165.5 · **Today 156.063 → 156.063 (+0)** · **Mark attendance 160.383 → 160.398 until idle, 170.332 → 170.348 after the first tap (+16 bytes; shown as 160.4 / 170.3 both times)** · Add a class today (new) 154.3 · `/host` 167.8 → 168.0 · Edit batch 161.0 (S7) → 163.2 · batch 164.4 → 164.4 · time 161.8 → 161.8 · Fees 160.4 → 160.3 · Message 162.1 → 162.1 · Search 156.0.

**Mark attendance, how it stayed at +16 bytes:** the new label, its hint and the "nothing to add" line are rendered on the server and passed in; the hint swaps by CSS alone (`[:disabled~&]`), so the only client change is `disabled` on the button. A first version cost +85 bytes.
