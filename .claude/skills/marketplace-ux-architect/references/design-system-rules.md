# Complete Marketplace UI/UX Design Specification
*(Consolidated from all 12 @uxpeak Senior/Staff UX/UI Principle, Psychology, Redesign, and Mobile Navigation Frameworks)*

---

## 1. Mobile Ergonomics & Bottom Navigation

### 1.1 Thumb-Zone & Touch Targets
- **Thumb-Zone Placement:** Position primary CTAs, bottom navigation, and high-frequency controls in the lower third of the viewport for effortless one-handed thumb reach.
- **Minimum 44×44 px Tap Areas:** Enforce at least `44×44 px` interactive hit targets on every button, tab, chip, and icon—never shrink the touch box down to a `24×24 px` visual icon boundary.
- **OS Safe-Area Clearance:** Respect the iOS/Android bottom safe area (`~34 px` for the home indicator). Never overlap, crowd, or hide the system home indicator; test spacing on real mobile viewports rather than desktop previews alone.

### 1.2 Bottom Navigation Structure (3–5 Tabs, Max 6)
- **Strict Destination Filtering:** Include only top-level, high-frequency destinations (e.g., *Home/Explore, Search, Create/Sell CTA, Messages, Profile*).
- **Jakob's Law Compliance:** NEVER place low-frequency or top-bar items in the bottom navigation bar (*Help/FAQ, Logout, Legal/Privacy, Back/Forward buttons, or Brand Logos*).
- **Icon & Label Sizing:** Keep icons at `~24 px` and labels at `10–12 px` on a **single line** (never wrap labels onto two lines). Always display text labels beneath icons unless the audience is strictly young and tech-savvy.
- **Elevated Center CTA (Optional):** Place a primary marketplace action (e.g., `"Post Listing"` or `"Create"`) in the center slot for prominence and thumb accessibility.

### 1.3 Active States, Contrast & Bar Hygiene
- **Two-Cue Active Differentiation:** Differentiate the active tab using **at least two simultaneous visual changes** (e.g., outline-to-filled icon morph + primary brand accent color + bolder/darker label text). Never rely on text color alone.
- **Inactive Tab Contrast:** Keep inactive tabs accessible at a minimum **3:1 WCAG contrast ratio** for UI components—use controlled opacity rather than faint, unreadable gray.
- **Content Separation:** Visually separate the bottom bar from scrolling content using a subtle `1 px` top border, a contrasting neutral background tint (e.g., light gray bar on a white screen), or a soft upward shadow.
- **Neutral Color Discipline:** Keep top and bottom navigation bars neutral (white, gray, or dark) and color-consistent with each other. Never assign different rainbow colors to individual tabs.
- **Icon & Badge Discipline:**
  - Avoid unnecessary boxes around individual tabs.
  - Use universally recognized icons (e.g., magnifying glass for Search) from a single icon family with uniform stroke weight and visual complexity.
  - Place notification badges at the top-right corner of icons with legible numerals and a subtle outline matching the bar background. Reserve badges strictly for essential alerts to prevent notification fatigue.

---

## 2. Visual Hierarchy, Typography, Layout & Resilient Media

### 2.1 Grid Discipline & Spatial Balance
- **Strict Layout Grid & Margins:** Snap all text, icons, cards, and buttons to a consistent horizontal margin (`16–24 px`) and vertical alignment grid. Off-grid elements subconsciously erode user trust.
- **Unified Shape Language:** Use a single consistent border-radius scale across the entire interface (e.g., `8 px` badges/inputs, `12–16 px` cards, `24 px` bottom sheets)—never arbitrarily mix sharp `4 px` corners with circular thumbnails.
- **Stop Cramming Above the Fold:** Users scroll naturally. Give hero imagery and listing cards generous breathing room so the first visible item earns the scroll, rather than shrinking thumbnails (e.g., `56 px`) to force more rows above the fold.
- **Soft Dividers & Proximity Grouping:** Soften divider lines (`1 px` low-opacity hairlines) so screens feel cohesive rather than chopped into harsh blocks, and balance whitespace so related decision controls stay tightly grouped.

### 2.2 Typography & Value-First Hierarchy
- **Single Font Family:** Stick to one strong UI font family; establish hierarchy strictly through size, weight, color contrast, and line-height.
- **Values Over Labels:** Make key metrics and numbers (`591`, `8 hrs`, `$6.20`) significantly larger, bolder, and higher-contrast than their field labels (`Sales`, `Great`).
- **Strip Redundant Labels:** Remove labels when context is self-evident—never write `Price: $6.20` when the currency symbol already communicates price, and never write `20% Off Discount` with an icon when a clean `20% OFF` badge suffices.
- **Headline vs. Body Contrast:** Give body paragraphs generous line-height (`1.5–1.6`) and slightly softer text contrast than headlines (*"headlines attract attention; paragraphs support understanding"*).
- **Micro-Labels & Button Case:** Add slight letter-spacing (`0.04–0.06em`) to small uppercase labels. Use refined title or sentence case on primary buttons—avoid aggressive, oversized `ALL-CAPS` CTAs.
- **F-Pattern Control Alignment:** Place selection controls (radio buttons, checkboxes) on the left side of rows to align with natural reading order.

### 2.3 Color, Tinted Shadows & Dynamic Media Resilience
- **Restrained Palette:** Use calm, neutral surfaces so UI chrome supports listing content and photography rather than overpowering it.
- **Background-Tinted Shadows:** Avoid harsh black or muddy gray drop shadows. Use soft, diffuse shadows tinted with the hue of the background surface behind them (e.g., a subtle purple-tinted shadow on a light purple surface).
- **Overlay Icon Protection:** NEVER place bare icons or text directly over dynamic photos (they disappear on bright or busy seller uploads). Wrap overlay icons (`Save/Heart`, `Share`, `Back`) in a subtle contrasting pill/circle container with a thin `1 px` outline.
- **Card Metadata Below Media:** Place listing titles, ratings, and pricing in a dedicated container **below** the photo rather than overlaid on top of it so cards stay uniform regardless of uploaded imagery.
- **Unified Catalog & Category Visuals:** Keep category rows and catalog tiles stylistically unified (clean isolated items on soft solid color-coded cards, or a custom icon set for category headers so they do not visually compete with real listing photos underneath).
- **Bridge the "Imagination Gap":** Show products in real-world use/context or display actual previews of digital content—never rely on generic decorative illustrations.

---

## 3. UX Psychology & Marketplace Conversion Frameworks

### 3.1 Cognitive Ease & Momentum
- **Smart Defaults (Eliminate Blank Forms):** Pre-fill forms, booking widgets, and search filters with the most common choices so users scan and adjust rather than starting from scratch. Display live result counts inside submit buttons (`Search · 12 results`).
- **Goal Gradient Effect (Never Start at 0%):** Start onboarding checklists, seller listing wizards, and progress bars with built-in momentum (e.g., `20% complete` with `"Account created"` already checked off).
- **Reciprocity (Value Before Ask):** Deliver genuinely useful output, search results, or tool insights *before* asking for sign-up or payment. Never blur/lock a user's result behind a surprise account wall—show meaningful core insights upfront, then invite them to save or unlock the full breakdown.
- **IKEA & Endowment Effect:** Let users customize or build something (set goals, theme, preferences, or draft their first item/listing) *before* creating an account. Label the button `Continue` rather than `Sign Up` so leaving feels like abandoning something they own.

### 3.2 Paywalls, Trials & Retention Framing
- **Safety-Net Paywalls (Transparency Bias):**
  - Frame trial paywalls around *"How your free trial works"* using a **3-step visual timeline** (*Today: Full access → Day 5: Reminder before billing → Day 7: First charge, cancel anytime*) rather than pitching feature bullets to brand-new users.
  - Use low-commitment, ownership CTA copy (`Start my free trial`, never `Subscribe`), state concrete effort (`Start in 2 taps`, not `Quick setup`), and answer the #1 objection directly beneath the CTA (`Free cancellation before Mar 26`).
- **Loss Aversion & Status Quo Bias:** For retention or critical upgrade prompts, frame specifically what the user risks losing (named files, active listings, saved alerts, or countdown timers) paired with a high-friction dismiss option (`I'll risk it`) rather than generic gains and `Maybe later`.

### 3.3 Pricing Psychology, Anchoring & Authentic Social Proof
- **Price Anchoring & Contrast Effect:**
  - Never show a cost in isolation—anchor discounts against a crossed-out original price with a `% off` badge (`~~$129~~ $89` + `-31%`), or present add-ons/warranties directly beneath the primary item as a small percentage of the total (`$18 protection · Just 2.4%`).
- **Eliminate Price Ranges (Evaluative Ease):** Display a single definite price (`$15`) rather than an ambiguous range (`$13–$17`); users anchor on the worst-case upper bound and hesitate. Pair options with convenience cues (`2 mins away`) and a 1-word guidance badge (`Cheapest` or `Fastest`).
- **Total-Price CTAs:** Display the exact calculated total directly inside the primary CTA (`Add to Cart · $12.40`, `Reserve · $445 total`) to eliminate hidden-fee anxiety, with risk-reversal micro-copy directly below.
- **Specificity & Authentic Social Proof:** Use exact, non-rounded numbers (`4.9 ★ · 221 reviews`, `500+ sold this week`, `2 mins away`) rather than suspiciously round estimates (`100+`). Pair with scannable status badges (`Best Match`, `Bestseller`) and domain-specific trust proofs rather than generic cliches.

---

## 4. Inputs, Search, Filtering & Core Marketplace Flows

### 4.1 Context-Matched Input Controls
- **One-Time, Bounded Setup Inputs (age, height, weight, sleep/mood):** Use interactive sliders, swipeable curved pickers, or scroll wheels with live visual and comparative feedback (`+2 hrs more than yesterday`).
- **Frequent, Precise, Repetitive Entries (logging exact quantities/macros, financial amounts):** Use direct numeric text fields (and reserve `+ / -` steppers strictly for small nudges like cart item quantity).
- **Common Predefined Options (roles, package sizes like `500g / 1kg / 2kg`, flavors):** Replace dropdowns and blank text inputs with one-tap selectable chips, cards, or visual swatches (with an `Other` / custom fallback).

### 4.2 Minimizing Interaction Cost & Progressive Disclosure
- **Expose Curated Content Directly:** Render curated/recommended listings immediately on the home screen instead of hiding them behind `"Tap to explore"` promotional banners.
- **Combine Coupled Actions:** Merge related actions onto one surface (e.g., display *Recent Recipients* directly above the search/transfer bar instead of a separate `"Choose from History"` button; tuck secondary selectors like currency inside the corner of the primary amount input).
- **Adjacent Coupled Controls:** Place tightly coupled controls immediately next to each other (e.g., quantity selector with explicit unit label `kg` right beside `Add to Cart`).
- **Sticky Detail Context:** On long listing detail pages, house content in a rounded scrollable sheet that slides over the hero media, transition the listing title into a sticky top header on scroll, and pin the purchase bar (`quantity + total-price CTA`) as a sticky bottom bar.
- **Guided Tier Cards & Progressive Disclosure:** Replace flat stacked radio buttons with side-by-side selectable cards. Pre-select the best-value option with a tinted surface, badge (`Most Popular`), and inline reassurance copy (`Save 15% · Cancel anytime`); expand secondary options (such as tiered multi-pack bundles) only when tapped.
- **Inline Hesitation Relief:** Place subtle tooltips or micro-notes right at decision hesitation points (e.g., flavor, fit, or tier details on hover/tap).

### 4.3 High-Usability Search & Single-Scroll Filtering
- **Zero-Click Smarter Search:** Never show a blank screen when focusing the search bar—immediately display *Recent Searches*, *Popular/Trending items*, and *Personalized suggestions*. Write explicit placeholders (`Search places, dishes, or cuisines`).
- **Single-Scroll Filter Bottom Sheet:** Open filters as a bottom sheet overlay (preserving visual context of the results behind it) with all controls in **one continuous scroll**—never split connected filters across separate drill-down sub-pages.
- **Quick-Filter Bar & View Switcher:** Surface quick-filter chips, explicit `Filter` and `Sort` buttons, total result count (`640 places`), and a view switcher (`rich cards` vs. `compact list`) when users have different scanning habits.
- **Pre-Click Match Counts & Live CTA:** Display live match counts directly inside the apply button (`Show 41 homes`) and on individual filter pills (`3+ beds (459)`) so users see trade-offs before tapping.
- **Histogram Range & User Mental Models:** Pair numeric range sliders (e.g., price) with a background inventory distribution histogram plus exact text inputs, and support user mental models (e.g., calculating max price from monthly budget/deposit). Use inclusive (`3+`) or bounded range (`2–4`) pill selectors instead of steppers.

### 4.4 Adaptive Lifecycle, Empty States & Post-Purchase Clarity
- **Lifecycle Personalization:** Adapt screens to user maturity—simple welcome + goal setup for new users; today's actionable plan/feed for repeat users; deeper analytics and optimization stats for power users.
- **Actionable Empty States:** Never render a dead-end `"No items found"`. Include an illustration/icon, a benefit-oriented headline, 1–2 starter tips, and a primary CTA button.
- **Recognition Over Recall & Zero Mental Math:** Display avatars/logos next to contacts/sellers; show both source and destination accounts on transfers; compute real-time impact inline (`New balance: $1,240`, `Fri Mar 28 – Wed Apr 2 · 5 nights`).
- **Post-Purchase & Order Tracking:** Lead with a clear, reassuring status headline (`Your order is on the way`), humanized seller/courier contact actions (photo + call/message buttons), and a visual step-by-step progress timeline instead of raw date/text logs.

---

## 5. Motion, Micro-Interactions & Reference Workflow

- **Immediate Tap Feedback:** Trigger instant visual confirmation on every tap (subtle scale, ripple, or color shift).
- **Connected Transitions:** Animate active tab indicators smoothly (sliding underline or outline-to-filled icon morph) and use soft fades or directional slides between views so navigation never feels abrupt or teleported.
- **Live Real-Time Updates:** Update icons, helper copy, and calculated totals dynamically as users drag sliders or toggle selections. Never sacrifice speed or clarity for decoration.
- **Live Pattern Reference Workflow:** Alongside these rules, if **Mobbin MCP** is connected to Claude Code, query it to inspect real shipped mobile flows (onboarding, filters, paywalls, checkouts) before finalizing complex screens.

---

## 6. Mandatory 8-Point Pre-Output Self-Audit

Before concluding any UI generation or refactoring task, verify all 8 checks:
1. [ ] **Zero Blank Dead-Ends:** Do focused search bars, empty states, and forms surface immediate suggestions, smart defaults, or actionable CTAs?
2. [ ] **No Lazy Dropdowns or Price Ranges:** Are `< 6` options exposed as tappable chips/cards, and are all prices shown as single definite numbers (no `$13–$17` ranges)?
3. [ ] **Live Counts & Total-Price CTAs:** Do filter CTAs display exact match counts (`Show 41 items`) and checkout CTAs display the exact total (`Reserve · $445 total`)?
4. [ ] **Value > Label Hierarchy:** Are metrics/prices visually dominant over labels, with redundant words (`Price:`) removed?
5. [ ] **Dynamic Media & Overlay Safety:** Is card metadata placed below photos, and are overlay icons protected inside high-contrast containers with `1 px` borders?
6. [ ] **Trust & Risk Reversal Proximity:** Are specific review counts (`4.9 ★ · 221 reviews`) beside the title, and is a risk-reversal guarantee placed directly beneath the primary CTA?
7. [ ] **Touch & Safe-Area Ergonomics:** Are all tap targets `>= 44×44 px`, bottom nav restricted to 3–5 neutral tabs with two-cue active states, and `~34 px` home-indicator safe area respected?
8. [ ] **Zero Mental Math:** Are date spans humanized with day names + duration (`Fri Mar 28 – Wed Apr 2 · 5 nights`) and post-action balances/totals computed inline?