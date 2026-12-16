# V2 visual polish — plan only (S10e Part E)

**Written:** 16 Dec 2026 (S10e). **Built:** not yet. Decided (Aditya, 16 Dec 2026): its own segment **after S13a**, once the food and services screens exist, so every screen is polished once.
**Order:** S10e → S11a → S11b → S13a → **V2 polish** → RLS clean-up → S12 → full phone test → audit → launch.

**Rules that don't move:** colours, fonts and tone come only from `docs/DESIGN.md` (Tulip Violet `#5B2EE0`, Mukta + Baloo 2). Animate only transform and opacity, ≤ 400 ms, `prefers-reduced-motion` → fade only. Page budget unchanged: first load ≤ 170 KB gz, on-tap ≤ 30 KB, **Mark attendance must not grow**. No new screens, no new features. Badges state facts only.

**Tags:** **EXISTS** = already right, leave it. **WEAKER** = exists but below DESIGN.md, polish it. **NEW** = a small visual piece that isn't there yet (no new feature).

## Paid costs
| Item | Cost | Why / when |
|---|---|---|
| Fonts (Mukta, Baloo 2) | ₹0 | Already self-hosted (Google Fonts licence). |
| Icons (lucide) | ₹0 | Already in the app. |
| Motion (`motion` + LazyMotion, CSS) | ₹0 | Already in the app. |
| Mobbin (reference screens) | ₹0 planned | Only if stuck on one screen; one month of Pro would be the only spend, and only with Aditya's OK first. |
| **Total expected** | **₹0** | |

## Per screen

| Screen | Colour | Type | Motion |
|---|---|---|---|
| Language + Welcome (3 cards) | EXISTS (cream bg, violet CTA) | EXISTS | WEAKER: card swipe has no snap feel; add a 220 ms ease-out settle (transform only) |
| Home (search, chips, cards) | WEAKER: category tints used on chips only; use the tint on the card's category line too | EXISTS | WEAKER: cards pop in with no stagger; a 30 ms stagger on the first 6, opacity + 8 px |
| Compact ListingCard | WEAKER: facts row all grey; ink-2 for values, ink-3 for labels (value > label) | WEAKER: price not in H2 | EXISTS (press scale 0.97) |
| Class page `/p/…` | EXISTS | WEAKER: name wraps badly in Hindi at 320 px; check line-height 32 holds | NEW: gallery dots animate width (transform scaleX), not jump |
| Trial booking sheet | EXISTS | EXISTS | EXISTS (sheet 300/220 ms) |
| My activities (cards, Absent today) | WEAKER: sent state is plain text; success-ink on the pale success chip | EXISTS | NEW: sent ↔ Undo crossfade 160 ms |
| Parent class page (attendance, fees, notices) | WEAKER: month strip uses three greys; use success / warn / danger tokens only | WEAKER: big numbers not in Baloo 2 | EXISTS |
| Fees + UPI (parent) | EXISTS | WEAKER: amount not in Display | NEW: "Paid" success tick spring (500/30), once |
| Updates | WEAKER: unread dot is brand; marigold reads as "new" | EXISTS | EXISTS |
| Profile + Settings | EXISTS | EXISTS | EXISTS (SeeMore chevron) |
| Saved | WEAKER: empty state has no illustration tint | EXISTS | EXISTS |
| Host Today (3 tiles, Your classes) | EXISTS | WEAKER: tile numbers not Display | EXISTS — **do not add motion code to Today if it grows first load** |
| Mark attendance | EXISTS | EXISTS | **EXISTS, frozen** (+0 KB rule) |
| Your page / photos / publish | WEAKER: "You're live!" screen is plain; marigold accent on the heading | EXISTS | NEW: one confetti-free success tick (CSS, no library) |
| Roster, invite, fees (host) | EXISTS | WEAKER: fee lines mix sizes | EXISTS |
| Food menu + order (S11a) | NEW (screens built in S11a): Food tint `#FFF0D4` / ink `#9A4A00` | per DESIGN.md | per DESIGN.md |
| Services + made at home (S11b) | NEW (built in S11b): Services / Made at home tints | per DESIGN.md | per DESIGN.md |
| Host helpers (S13a) | NEW (built in S13a) | per DESIGN.md | per DESIGN.md |
| Toasts (Sonner) | EXISTS | EXISTS | EXISTS (lifts above bottom bars; S10e) |
| Loading skeletons | EXISTS | — | EXISTS (shimmer is opacity only) |
| Dark mode | — | — | Out: V1.1 |

## How V2 polish will be checked
- `aangan-ui` §7 self-audit, then `animation-performance` and `break-ui` on every changed screen.
- Screenshots at 320 px, in Hindi, and with Bigger text.
- `node scripts/perf/bundle-report.mjs` before/after; Mark attendance +0 KB.
