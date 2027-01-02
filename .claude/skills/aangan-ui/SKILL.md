---
name: aangan-ui
description: Design, UI/UX and motion rules for Aangan (society home-business PWA, Next.js). Use for ANY screen, component, flow, layout, animation, copy-on-screen, or UI review/audit of Aangan — and when planning or critiquing Aangan designs. Overrides generic marketplace/e-commerce patterns.
---

# Aangan UI/UX & Motion Rules

Aangan is a free PWA for ONE society (Tulip Violet, ~850 flats, ~30–60 home businesses). Two very different users:
- **Residents/parents** — browse and join. Marketplace patterns apply, adapted below.
- **Hosts** — run their business. May never have used anything beyond WhatsApp. Simplicity beats every conversion rule.

When a rule here conflicts with a generic UX framework (uxpeak, Baymard, Dribbble patterns), **this file wins**.

## 0. Non-negotiables (product + legal — never trade for conversion)
1. **Facts only on badges/chips.** Never "verified", "safe", "certified", "trusted", "approved", "compliant", "Top Rated", "Bestseller". Allowed: "Society permission on file — 12 Oct 2026", "FSSAI reg. no. on file", "Host states: CCTV in class area — yes".
2. **Only real numbers.** Every count shown is computed from data ("14 interested · 9 going · 7 paid"). No "100+", no velocity claims we can't compute, no invented reference prices, no earnings figures.
3. **No ranking of hosts.** Only: "Trending this week" (top 3 by growth, per category), "Featured" (always visibly labelled). No "Most loved" or other rating badge. Stars are one plain fact, "4.6 ★ from 12 parents", only from 5 ratings, and never change the order.
4. **Children.** Public views: tower-level counts only. Batch-mates (opt-in): first name + tower. Never flat + child name + schedule together. No child photos on public surfaces.
5. **Money.** Platform never holds money → never show "Buyer Protection", "Guarantee", "Refund by Aangan". Risk-reversal copy may only state facts ("Trial is free", "Pay the host directly by UPI or cash", host's own stated cancellation policy).
6. **Free in V1.** No paywalls, trial timelines, upgrade prompts, "free for now" banners, loss-aversion upsells.
7. **No dark patterns.** No pre-selected upsells, fake scarcity, confirm-shaming. "Seats left" only when computed from capacity.

## 1. Host surfaces (simplicity first)
- Host home (Today) = **3 large actions only: Mark attendance · Fees · Message.** The host bar has **four tabs**: Today · Students (or Orders, Jobs, People) · My page · More (Aditya, 24 Dec 2026). What belongs to a person or an order is on the second tab, what neighbours see on My page, the rest under More.
- One primary action per screen; core flows ≤3 taps.
- Hindi/English toggle always reachable. Body ≥16px, primary buttons ≥48px tall, tap targets ≥44×44.
- Templates over blank forms. Smart defaults pre-filled.
- **Copy** and **Share to WhatsApp** on every message/poster. After a message to a whole batch, "Share to the class group" comes first; after one to a single parent or a few, the group is never offered. Nothing meant for a group holds a child's name, a fee or a flat (F4).
- **A finished job says so (F4):** the green stamp (a tick that lands once), one sentence, the next step as a button. Never while something isn't saved. **One Undo**, where the last change is confirmed (the pinned bar), never over a name, and it stays until the next change.
- **The payment note is never a receipt** ("रसीद"): "Send a note on WhatsApp", sent by the host herself.
- **Extra tools are switches** that stay on the list. Never "locked", "unlock", "upgrade".
- **Lists in groups:** Fees and Students stand batch by batch; what is true for many ("3 parents haven't joined") is said once per group, and a row carries only what is special about that child.
- Test for every host screen: *could someone who only uses WhatsApp do this without help?* If not, simplify the screen, not the instructions.
- Marketplace conversion patterns (histograms, tier cards, anchoring) do NOT apply to host screens.

## 2. Resident discovery (adapted marketplace rules)
- **Search focus is never blank:** show recent searches + "What parents are asking for" (real demand-box data) + category chips. No "personalized recommendations" until real data exists; never derived from children's data.
- Placeholder names searchable things: "Search dance, tiffin, tuition, tailoring…".
- Home order (F3, 2 Jan 2027): small header → search → ONE row: **Filters** first, then the chips **Learn & Play · Food · Services & Made at home** → the list. Listings come before controls: signed out, in Hindi with Bigger text at 320 × 568, at least one whole listing is on the first screen. No shelves.
- All filters (age band, day, time, price band, open seats) in ONE bottom sheet behind the **Filters** button, which says how many are on. No quick-filter chips above results. CTA shows live count: "Show 12 classes". Skip price histograms (too few listings to be meaningful).
- Hide filter options with zero matches rather than showing "(0)".
- **Lists are rows (F3):** on Home, Search, Saved and Trending a listing is a row on a hairline, every row the same shape: name · what, for whom and when · who and where · price and seats; a line the host gave nothing for is left out. One photo thumbnail on the right; no photo → the page's small painted sign in that place (decoration, not a button). A tap anywhere on the row opens the page.
- **Cards** (host preview, claim): title/price/rating in a container BELOW the photo, never overlaid. Overlay icons (save/share/back) inside a contrast pill with 1px border.
- Card content: activity, host name, tower or clubhouse, age band, timings, price or "Free", seats left, rating as one fact ("4.6 ★ from 12 parents", only from 5), interested/going/paid, "Children from your tower" count, chips (facts only).
- Category tiles: unified icon set on soft tints. No stock photos of smiling children — real photos of the actual space only.
- One radius scale everywhere: 8px chips/inputs · 14px cards · 24px sheets.

## 3. Listing / host profile page
- **On top: the page's painted sign** (kind, name, "by Priya", tower or clubhouse, a drawing; `docs/DESIGN.md` › The sign; Aditya, 1 Jan 2027, built in F2). It is a board, not a button: nothing on it is tappable. The five kind colours are full surfaces there, with white letters; marigold only for lines and drawings, never text.
- Photos **directly under the sign**: a band of about a fifth of the screen (photos of the space, never children), counter pill "1 / 6"; a tap opens them all, full size. No photo: no band and no placeholder. Not 40–50%: which batch, when, how much and is there a seat come first (Aditya, 24 Dec 2026; built in R3a).
- Rating as one fact beside the title ("4.6 ★ from 12 parents"), rounded down. Below 5 ratings show nothing: no count, no "new".
- Safety attributes rendered as "Host states: …" — attribution visible.
- Sticky bottom bar: price + one CTA with specifics: "Book free trial · Thu 4:30 PM", "Pay ₹1,500 to Priya by UPI", "Order on WhatsApp". Never bare "Book"/"Submit".
- Under CTA: one factual reassurance line ("Free trial · no payment now", "Money goes directly to the host").
- Humanised dates: "Thu, 23 Oct · 4:30–5:30 PM · 1 hr". Never raw ISO dates.
- Discounts: only real per-student discounts, shown on that parent's dues ("₹1,500 → ₹1,350 · 10% sibling discount"). No strikethrough "reference prices".
- Food: veg/egg/non-veg mark and host-declared allergens visible on every item, not behind a tap.

## 4. Onboarding, empty states, status
- Progress bars start at step 1 complete (goal gradient). Host profile is pre-built by concierge → host *corrects*, not fills.
- Let residents browse real listings before login; gate only at book/pay/order.
- Tap-to-select cards for categorical choices, with "Other".
- **Every empty state (F3, A9):** one drawing + one sentence + one next step, on the page itself (no box). Anything more goes behind "More". Never an invented number. E.g. no results → "Tell us what you need" (feeds demand box).
- **Joining (F3, A7/A20):** name and tower on one short screen, the choices on the next; nothing is saved before the last button; Cancel asks first where it would delete.
- Status screens (attendance marked, order ready, paid) lead with a plain sentence and a simple timeline, with WhatsApp/call to the host — no raw IDs. On a host's screens that sentence stands beside the stamp (§1).

## 5. Visual system
- One font family (Inter or similar; must render Devanagari well — pair with Noto Sans Devanagari). Hierarchy via size/weight/colour.
- Value > label: "₹1,500" big, "per month" small. Drop redundant labels ("Price:").
- Body line-height 1.5–1.6, muted charcoal. Uppercase micro-labels +0.05em tracking.
- 16px outer margins on mobile. Hairline dividers rgba(0,0,0,0.06). Soft, layered, tinted shadows — never harsh black.
- Colour tokens with dark mode. Contrast AA minimum (outdoor Gurugram sun, low-end screens).
- Resident bottom nav: **three tabs** (Home · My classes · Profile); Saved is a chip on Home, `/saved` still works (Aditya, 24 Dec 2026; built in R3b). Active tab = filled icon + brand colour + bold label. Respect safe-area insets.

## 6. Motion (performance budget: ₹12k Android, 4G, sub-2s paint)
- Stack: **Motion** (`motion` package, `import { motion } from "motion/react"`; formerly framer-motion) with `LazyMotion` + `m` components to keep bundle small. **No GSAP in app routes** (only for a future marketing page, if ever).
- Animate only `transform` and `opacity`. Never width/height/top/left/box-shadow on frequently repeated elements.
- Easing: enter = ease-out; exit = ease-in (shorter); movement on screen = ease-in-out. Durations: micro 120–200ms, sheets/modals 250–350ms. Nothing over 400ms in-app.
- Motion must carry meaning: confirm an action (attendance tick, "Marked paid"), show where something went (sheet in/out, item added to prep list), or orient (tab/page change). No decorative loops, no parallax, no scroll-jacking.
- Press feedback on every tappable: scale 0.97 on press.
- Optimistic UI + skeletons; no blocking spinners.
- Always respect `prefers-reduced-motion` (fade only).
- Use proven primitives instead of hand-rolling: shadcn/ui, Sonner (toasts), Vaul (bottom sheets/drawers).
- If Emil Kowalski's skills are installed (emil-design-eng, animate, review-animations, animation-performance, mobile-native, break-ui), apply them for motion and mobile polish; this file wins on product/legal conflicts.

## 7. Pre-output self-audit (run before finishing any UI task)
1. Non-negotiables §0 all hold? (badge wording, real numbers, children, money, no ranking, no paywall)
2. Host screen: ≤3 primary actions, ≤3 taps, Hindi/English, large targets?
3. No dead ends: search focus, filters, empty states all offer a next step?
4. CTAs specific (what + when/how much), with a factual reassurance line?
5. Card text/icons legible on a pure-white and a pure-black photo?
6. Value > label hierarchy; one radius scale; one font family?
7. Motion: transform/opacity only, correct easing, ≤400ms, reduced-motion handled?
8. Break it: very long names, 0 and 999 counts, empty lists, Hindi strings 30% longer.
9. Copy is lean (Aditya, 13 Dec 2026): every new line is short, one idea; detail goes behind a "More" link. A new line over ~12 words → shorten it or move the detail behind "More".

## 8. UI review mode
When asked to review/audit UI ("/ui-review", "audit this screen"):
1. Default to **audit-only**. Output: scorecard (sections 0–6 pass/fail), violations grouped **CRITICAL** (any §0 breach, trust/legal) · **HIGH** (interaction cost, host complexity) · **MEDIUM** (hierarchy, polish), each with file:line and the fix.
2. Refactor only when explicitly told, only within the current segment's files, preserving business logic. If a pattern needs data not yet available, add optional props with safe fallbacks and `// TODO(ux-data): …` — never fake the data.
