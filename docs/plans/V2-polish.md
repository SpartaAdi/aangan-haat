# V2 visual polish — plan

**Written:** 16 Dec 2026 (S10e). **Extended:** 18 Dec 2026 (V2a Part 1), from 59 "before" screenshots at 320 px (`docs/plans/v2-shots/before/`, made by `node scripts/ui-audit.mjs <url> <dir> --envs=en-320 --flat`) and a read of the shared components.
**Runs:** **V2a** (this PR) = shared pieces + entry and resident screens. **V2b** (next brief) = host screens, from the host rows below.
**Order:** … S13a → **V2a → V2b** → RLS clean-up → S12 → full phone test → audit → launch.

**Rules that don't move:** colours, fonts and tone only from `docs/DESIGN.md` (Tulip Violet `#5B2EE0`, Mukta + Baloo 2). Animate only transform and opacity, ≤ 400 ms, `prefers-reduced-motion` → fade only. First load ≤ 170 KB gz, on-tap ≤ 30 KB, **Mark attendance must not grow**. No new screens, features, flows or copy. Badges state facts only. Tower, never flat, on public screens.

**Tags:** **EXISTS** = already right, leave it. **WEAKER** = exists but below DESIGN.md, polish it. **NEW** = a small visual piece that isn't there yet (no new feature, no new words).

**What the screenshots showed overall:** the token system is already locked (Tailwind's own colours, radii and shadows are removed, so nothing off-palette can ship). What's weak is *how* the tokens are used: (1) prices and counts mostly in Body bold, not Baloo; (2) category colour only on card thumbnails, never on the words; (3) a few status pieces borrow the wrong colour (Food tint for "time changed", red for "unread", solid violet for a selected chip); (4) "No photo yet" is a flat grey box; (5) almost no motion beyond press and page fade.

**How motion is built:** the `motion` library is not loaded on any production screen today (only `/dev/ui`). So every V2 motion is **CSS only** (keyframes / transitions on transform + opacity), **+0 KB JavaScript**. The spring tick is a CSS keyframe that overshoots like stiffness 500 / damping 30.

## Paid costs
| Item | Cost | Why / when |
|---|---|---|
| Fonts (Mukta, Baloo 2) | ₹0 | Already self-hosted. |
| Icons (lucide) | ₹0 | Already in the app. Empty-state icons come from the same set. |
| Motion | ₹0 | CSS only; no library added. |
| Mobbin | ₹0 | Not used (Aditya, Q3). |
| Screenshots / checks | ₹0 | Local Playwright + `ui-audit.mjs`. |
| **Total** | **₹0** | |

## Shared pieces (fix once here; every screen picks it up)

| Piece | Now | Tag | V2a change |
|---|---|---|---|
| **Button** (`ui/button.tsx`) | 52 px, press 0.97 / 120 ms, tinted shadow, 6 variants | EXISTS | none |
| **Chip** (`Chip.tsx`) | selected = brand-tint + brand border; check pops 160 ms | EXISTS | none. Other hand-made chips copy it (below). |
| Hand-made "pick one" chips (trial sheet class + day, tiffin plan days) | selected = **solid violet + white**, unlike Chip | WEAKER | same look as Chip (brand-tint, brand border, brand text) + 160 ms colour-free select (transform pop on the check only). Class names only; test ids unchanged. |
| **Category line** (card, class page, food / service / made page) | grey `ink-3` text + grey icon | WEAKER | category icon + word in that category's **ink** (`cat-*-ink`); text stays Small. |
| **Category chips on Home** (Learn & Play · Food · Services & Made) | neutral white with grey icon | WEAKER | unselected: icon in category ink; selected: category tint + ink (the S9c chip shape stays, ≥ 44 px). |
| **ListingCard** (compact) | price Body bold; "Free" Body bold green; no category word | WEAKER | price in **Baloo 2, H2** (`font-display text-h2 tabular-nums`), unit Small `ink-3`; "Free" same size in `success-ink`; seats left Small (warn-ink at ≤ 2). Card height must not grow > 8 px (3 cards per 320 px screen stays). |
| **Big number / price** (one small helper class, not a component) | mixed: some Baloo (Fees ₹85,000), most Body bold (batch fee ₹1,00,000, "15 of 17", menu stepper totals) | WEAKER | one CSS utility `.num-value` = Baloo 2 + tabular figures, sized by the caller (H2 in cards, Display for the one hero number on a screen); label beside it Small `ink-3`. |
| **StatTile** | Baloo H1, label Small `ink-3` | EXISTS | none |
| **EmptyState** | icon always in a **brand-tint** circle; marigold tip dots | WEAKER | new optional `category` prop → icon circle in that category's tint + ink (Q4). No category (Saved, Updates, search) keeps brand-tint. Marigold dots stay (festive accent, not a warning). |
| **"No photo yet"** hero on `/p/…` | flat grey box + crossed-image icon + "No photo yet" | WEAKER | the category tint + a large category icon in its ink (the card thumbnail already does this); the words stay for screen readers and as a small caption. |
| **FactChip** | neutral grey, banned-word guard | EXISTS | none |
| **Status pills** (Present, Not paid, Says paid, In stock…) | mostly right (`success/10` + `success-ink`) | EXISTS / WEAKER | 23 places use `text-success` / `text-warn` on a pale tint (contrast ~4.0) → switch to `*-ink` (AA). |
| **Time-changed chip** (class page, Updates, host Today) | **Food tint** (`cat-food-tint`) used as a warning | WEAKER | `bg-warn/10 text-warn-ink`; categories never stand in for status. |
| **Unread dot** (Updates rows, bell) | **danger red** | WEAKER | brand violet (red is for overdue / destructive only). |
| **Sheet** (Vaul) | 300 ms in / 220 ms out, shadow-sheet | EXISTS | none |
| **Toast** (Sonner) | lifts above bars; action button marigold | EXISTS | none |
| **Skeleton** | shaped per screen; shimmer is opacity only | EXISTS | none |
| **Page enter** `.step-enter` | 220 ms fade + 8 px, reduced = fade | EXISTS | none |
| **List stagger** | none | NEW | `.stagger-in` (CSS): first 6 feed cards fade + 8 px, 30 ms apart (max 150 ms delay, 220 ms each); reduced motion = plain fade, no delay. Only if Home stays ≤ 170 KB (Q5); it's CSS, so +0 KB JS. |
| **Success tick** | `.pop-in` 200 ms ease-out on the code screen only | NEW | `.tick-in` CSS spring (overshoot ≈ 500/30, 380 ms) for "Paid" / "Sent" / "Saved" ticks where a tick already shows. Reduced motion = fade. |
| **Sent ↔ Undo** (My activities Absent today) | instant swap | NEW | 160 ms crossfade (opacity only). |
| **Gallery dots** (`/p/…`) | jump | NEW | active dot grows with `scaleX` (transform), 200 ms. |

## Entry screens (V2a)

| Screen | Colour | Type | Motion |
|---|---|---|---|
| Language | EXISTS | EXISTS | EXISTS |
| Welcome (3 cards) | WEAKER: card icons all brand-tint; card 2 (run a business) and 3 (free) could carry Food / Services tints for warmth | EXISTS | EXISTS (CSS snap); dots: NEW active dot `scaleX` 200 ms |
| What brings you here? | EXISTS | EXISTS | EXISTS |
| Resident onboarding (tower, wants, ages) | EXISTS | EXISTS | EXISTS (progress fill) |
| Host onboarding: What do you run? | WEAKER: icons differ from the app's category set (cake, sparkles, graduation cap vs `CategoryIcon`'s pot, gift, palette) | EXISTS | EXISTS |
| Sign in · mobile · email · code · name · consent | EXISTS | EXISTS | EXISTS (code tick pop) |
| Offline page | EXISTS | EXISTS | EXISTS |
| Join (class invite) · Claim (your page is waiting) | EXISTS | EXISTS | EXISTS |
| Public tiffin invite `/tiffin/…` | WEAKER: icon circle brand-tint; it's a Food screen → Food tint + ink | EXISTS | EXISTS |
| Privacy · Terms · Contact | EXISTS (marigold bullets = festive accent, fine) | EXISTS | EXISTS |

## Resident screens (V2a)

| Screen | Colour | Type | Motion |
|---|---|---|---|
| Home (search, "Showing…", chips, feed) | WEAKER: category chips neutral (shared piece) | WEAKER: card price (shared piece) | NEW: first-6 stagger (shared piece) |
| Search results | same as Home (shared) | same (shared) | same stagger |
| Filters sheet | EXISTS | EXISTS ("Clear all" sits on its own line; leave, no layout change asked) | EXISTS |
| Class page `/p/…` | WEAKER: category line grey; "No photo yet" grey box (shared) | WEAKER: batch fee "₹1,00,000 per month" in Body bold → `.num-value` H2 + Small label; "Free" same size in success-ink | NEW: gallery dots (shared) |
| Trial sheet | WEAKER: class + day chips solid violet (shared) | EXISTS | EXISTS (sheet) |
| Food page `/p/…` (menu, FSSAI chip, follow, drop banner) | WEAKER: category line + no-photo hero (shared) | EXISTS (₹600 already Baloo) | EXISTS |
| Food order sheet | EXISTS | WEAKER: total on the button only; leave (button text) | EXISTS |
| Service / made page `/p/…` (catalogue, Where, Away) | WEAKER: category line + no-photo hero (shared) | EXISTS | EXISTS |
| Request / order sheet (services, made) | EXISTS | EXISTS | EXISTS |
| My activities (cards, Absent today, tiffin card) | EXISTS (consent card is long because of the test's long names; copy is out of scope) | EXISTS | NEW: Sent ↔ Undo crossfade (shared) |
| One activity (parent class page) | WEAKER: time-change chips use Food tint (shared) | WEAKER: "Came to 15 of 17" → "15 of 17" in `.num-value` H2, rest Small `ink-3` | EXISTS |
| Parent fees (on the class page) | EXISTS (₹85,000 Baloo) | EXISTS | NEW: "Paid" tick spring (shared), only where a tick already shows |
| Updates | WEAKER: unread dot red; time-change icon circle Food tint (shared) | EXISTS | EXISTS |
| Saved | EXISTS (empty state brand-tint: Saved spans every category) | EXISTS | EXISTS |
| Ideas list · one idea | WEAKER: rows have no category cue; add the icon of the idea's type (class, food, service, made, event: every idea has one) in its category tint circle; no new words | EXISTS | EXISTS |
| Profile (+ How it's going / Tips card for hosts) | EXISTS | EXISTS | EXISTS |
| Settings · Phone alerts · Your flat · Your name · Help · Terms, privacy & complaints | EXISTS | EXISTS | EXISTS (switch thumb) |

## Host screens (V2b — planned here, built in V2b)
Shared-piece changes above will already show on these after V2a (chips, category line, status pills, unread dot, time-change chip). V2b polishes the rest screen by screen.

| Screen | Colour | Type | Motion |
|---|---|---|---|
| Host Today (class) | WEAKER: "Time changed today" chip Food tint (fixed by shared piece) | EXISTS (tiles carry no number) | EXISTS — **no new motion code on Today** |
| Food Today (Log orders · Payments · Message) | EXISTS | WEAKER: "3 today" / "2 due" under the tile names are Small text → number in Baloo, word Small | EXISTS |
| Service / made Today | EXISTS | WEAKER: same as Food Today | EXISTS |
| **Mark attendance** | EXISTS | WEAKER: "14 present · 0 absent · 16 not marked" plain → numbers Baloo (CSS class only) | **frozen: +0.0 KB**, no motion code |
| Tell parents | EXISTS | EXISTS | EXISTS |
| Your page | EXISTS (ideas card marigold = festive) | WEAKER: "You're on this page · you have 2" wraps oddly at 320 px (layout fix only) | NEW: "Your page is live" tick (CSS, shared) |
| Your pages · Publish · Bio · When · Photos · Host states · Trial switch | EXISTS | EXISTS | EXISTS |
| Batches · one batch · add students · edit · time · new | EXISTS | WEAKER: batch fee in Body bold → `.num-value` H2 | EXISTS |
| Fees (host) | EXISTS | EXISTS (StatTiles) | NEW: "Marked paid" tick (shared) |
| Message | EXISTS | EXISTS | EXISTS |
| Trial requests · Extra class · Add to today | EXISTS | EXISTS | EXISTS |
| Poster | EXISTS | EXISTS | EXISTS |
| Food: menu · item · FSSAI · declaration | EXISTS (Veg / egg marks, Food tint where named) | EXISTS (₹ in Baloo) | EXISTS |
| Food: orders (prep list) · new order | EXISTS | WEAKER: quantities bold Mukta → Baloo | EXISTS |
| Food: payments · message · drop · tiffin roster | WEAKER: tiffin day chips solid-violet look (shared) | EXISTS | EXISTS |
| Catalogue · item · Away · Where | EXISTS | EXISTS | EXISTS |
| Jobs · new job · payments · share | EXISTS | WEAKER: totals Body bold → Baloo | EXISTS |
| How it's going · Tips · Price sheet · Poster prompts | EXISTS (tip bulb in tint circle) | EXISTS (insight numbers Baloo) | EXISTS |
| Admin console | out: V1.1 | | |
| Dark mode | out: V1.1 | | |

## How V2a is checked
- `aangan-ui` §7 self-audit, `animation-performance` and `break-ui` on every changed screen (longest real names, 0 and 999 counts, Hindi ~30% longer).
- After shots at 320 px in English, Hindi and Bigger text (`ui-audit.mjs --envs=en-320,hi-320,en-big-320 --flat`) into `docs/plans/v2-shots/after/`, with `INDEX.md` pairing before / after; Today and Mark attendance included.
- `node scripts/perf/bundle-report.mjs` before / after on every route; Mark attendance +0.0 KB (Part 0 already added 73 B for the host-bar fix; V2a adds no JS there).
- Tests keep every test id and accessible name; any test that asserts a class or colour is updated in the same commit and listed.

## V2a as built (18 Dec 2026)
Approved by Aditya ("Go with defaults"). Built as planned, with these differences:
- **Gallery dots:** the `/p/…` gallery has a "1 / 6" counter pill, not dots, so nothing to animate there. The welcome screen's dots got the `scaleX` growth instead (`.dot-grow`).
- **Welcome card tints:** already Learn / Food / Services tints (EXISTS, not WEAKER).
- **Tiffin plan days:** native checkboxes on a host screen, not hand-made chips → V2b.
- **Hand-made chips** fixed in V2a: trial sheet (class + day), parent leave sheet, absence reason on one activity. Host forms with the same solid-violet chip (When, Host states, Message, Add students, Student sheet, Time change, Batch form, Trial setting, food orders day pills) → V2b.
- **Status `*-ink`:** every text use outside admin (~30 places, host screens included); icons keep plain `success` / `warn` (graphics need 3:1, not 4.5:1). StatTile keeps plain colours (large text).
- **EmptyState category:** CSS class `empty-cat-<key>` on the section instead of a prop, so EmptyState (also loaded on Mark attendance) gains 0 bytes. Used on the 5 food host screens now; catalogue screens in V2b (their category depends on the page).
- **Fees "Paid" tick:** no spring. The chip shows on every page load, so a spring would be decoration, not a confirmation.
- **Found, not fixed:** `text-body-strong` (≈ 98 uses) has no CSS rule (it exists only in `src/design/tokens.ts`), so those texts fall back to Body. V2b: add the utility or swap the class.

## V2b as built (18 Dec 2026)
Aditya: "Go with defaults" (Q1–Q5 and the V2b delta). Built as planned, with these differences:
- **`text-body-strong`** (Q2): the rule is in `globals.css` `@theme` (16 / 24 / 600; Hindi line height 1.7). The ~100 uses are semi-bold now; none looked wrong at 320 px / Hindi / Bigger text, so none was switched to `text-body`. A grep of every `text-*` class in `src/` found one more class with no rule: `text-h3` (Fees amount) → `.num-value text-h2`. Admin's `font-mono` has none either (admin = V1.1).
- **"Unpaid"** (Q1): How it's going's current card reads `food_unpaid` + `tiffin_dues` / `catalog_unpaid` (what Payments lists, last 30 days, upcoming pre-orders included) → "Not marked paid, last 30 days · N on Payments". The Today tile already counted those rows. Monthly summary keeps the month's own figure. No SQL change.
- **Prep-list quantities and food Payments / menu prices** were already Baloo (S11a): EXISTS, not WEAKER. They now use `.num-value` (adds tabular figures). Newly Baloo: tile-note counts (food / service / made Today), batch fee on Batches + one batch ("Free" in `success-ink`), job totals, food order totals, festive-menu prices, Fees amount.
- **Mark attendance counts** (Q4): left in Mukta. The counter is one translated sentence inside a client component; numbers in Baloo would need `t.rich` there, which adds JavaScript to a frozen screen. It is semi-bold now through `text-body-strong` (CSS only).
- **"Your page is live" tick:** no spring. That card shows on every visit; the moment right after publishing already pops (`PublishButton`). Same reasoning as V2a's Fees "Paid".
- **Fees:** the "Paid" chip of the row just marked springs (`.tick-in`) once; a reload shows it still.
- **Hand-made chips:** also Extra class (day + time chips) and food orders day pills. Mark attendance's date picker and the Poster language switch stay solid (a "current" marker and a segmented switch, not pick chips). Checks that appear only when a chip is on pop in with `.chip-pop` (`@starting-style`); on an edit form a pre-picked chip's check also pops once as the page opens.
- **Tiffin plan days** (Q3): the native checkbox is drawn as the Chip's check circle (`appearance-none`, `:checked + .chip-check`); the whole chip (label) is the ≥ 44 px tap area. `ui-audit.mjs` now measures the label for an input inside one.
- **Your page "You're on this page · you have 2":** `text-wrap: balance`, no wording change.
