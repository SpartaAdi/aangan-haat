# STATE

**Current segment:** S1 · Foundation + design system — **S1 done** (merged to `main` 25 Nov 2026, merge commit 353ef39)
**Last PASS:** S1 — Aditya, iPhone, 25 Nov 2026 (all 5 checks)
**Live preview:** each branch gets a Vercel preview automatically
**Production:** https://aangan-haat.vercel.app — Ready, serving 6ecda57 (S1 + PostHog lock-down) (checked: home 200, offline 200, manifest OK, noindex header, /dev/ui 404)

## Done (S1)
- Next.js 16.4 + TypeScript strict + Tailwind v4, pnpm, every version pinned exactly (picked ≥ 1 week old).
- Design tokens from DESIGN.md §2 in `src/app/globals.css` (Tailwind `@theme`) mirrored in `src/design/tokens.ts`; unit test checks they match and every text/background pair passes WCAG AA. Tailwind's default colours, radii and shadows are removed, so only our tokens exist. Dark tokens defined, switched off (V1.1).
- Fonts self-hosted via Fontsource: Mukta 400/500/600/700 (UI) + Baloo 2 700/800 (headlines, big numbers). Unicode-range subsets, so Devanagari downloads only when needed.
- Components (`src/components/aangan`, `src/components/ui`): Button (primary/secondary/ghost/whatsapp), Chip (single/multi), ChoiceCard, CategoryTile, ListingCard, StatTile, ProgressSteps, BottomSheet (Vaul), Toast (Sonner, lazy), EmptyState, FactChip (throws on banned words), LangToggle, OTPInput, TowerPicker, StickyCTA, TopBar, InstallPrompt.
- EN/HI via next-intl, locale in the `NEXT_LOCALE` cookie (no locale in URLs). Every string in `messages/en.json` + `messages/hi.json`; lint rule `react/jsx-no-literals` blocks hard-coded strings; a test checks both files have the same keys and placeholders.
- PWA via Serwist: manifest, icons (violet tile, marigold toran, "आ"), offline page `/~offline` (picks language from the cookie), install button (Android native prompt; iPhone gets a 3-step sheet).
- Motion presets (`src/lib/motion/presets.ts`); press = CSS scale 0.97 / 120 ms; reduced motion → fade only. Motion (`m.*`) only inside `<MotionProvider>` where springs are needed.
- Adapters with fakes (`src/lib/adapters`): auth, storage, messaging (WhatsApp link), push, analytics (PostHog, lazy, autocapture off), errors (Sentry, lazy). Shared privacy scrubber strips child/flat/phone/name fields.
- Pure rules (`src/lib/rules`): `waLink`, `upiLink`, `formatINR`, `humanDate`, badge-word guard. Tower list A1–A6, B1–B24 (`src/lib/society.ts`).
- `/dev/ui` gallery: every colour and component, SAMPLE/Worst-case toggle. Shown on previews, 404 on production (`VERCEL_ENV=production`).
- `noindex` on every page (meta + `X-Robots-Tag`), basic security headers.
- GitHub Actions: lint, typecheck, Vitest, Playwright on iPhone 13 (WebKit) + Pixel 5 (Chromium).
- Checks at hand-off: lint ✓ · typecheck ✓ · 124 unit tests ✓ · Playwright ✓ locally (24/24, Chromium) and in GitHub Actions CI run #2 (iPhone 13 on real WebKit + Pixel 5; offline test skipped on WebKit, see below).
- First-load JS (gzip, modern browsers): home 157 KB · offline 157 KB (budget 170). `/dev/ui` 227 KB (preview-only gallery, loads every component on purpose).

## Done after the PASS (same day)
- `vercel.json` (`framework: nextjs`), `engines.node` = 24.x, CI on Node 24, `@types/node` 24.
- Roomier Hindi: when `<html lang="hi">` body/small line-height 1.7, headlines 1.35, component leading raised, no letter-spacing on anything, +padding on buttons and chips, top-bar title wraps instead of truncating. New `tests/e2e/hindi.spec.ts` checks it on iPhone 13 + Pixel 5 in sample and worst-case data (no spilled or clipped labels). CI run #4 green (WebKit + Chromium).

## In progress
- Nothing. Waiting for the go-ahead on S2.

## Next
- S2 per docs/SEGMENTS.md — only when Aditya asks.
- Sentry DSN (optional) — after PostHog works.

## Open issues from Aditya's tests
- ~~PostHog key rejected~~ — fixed 25 Nov: two characters were swapped in the first key. Aditya replaced it; PostHog EU now accepts it (verified: one test `$pageview` → 200 from `eu.i.posthog.com/e/`).
- PostHog's dashboard was switching on extra remote scripts (dead-click tracking, web vitals, surveys). Branch `seg/S1-posthog` locks this down in code: `disable_external_dependency_loading`, every auto-capture off, and a `before_send` allowlist (`$pageview`, `app_installed`, `install_prompt`). Merged to `main` 25 Nov (6ecda57) with Aditya's OK; live — production loads no PostHog remote scripts.
- Note for testing: PostHog ignores automated/headless browsers by design, so CI never sends analytics.

## Decisions made during build (copy to ARCHITECTURE.md §9 when stable)
- 25 Nov 2026 · Brand colours stay DESIGN.md Tulip Violet (not the Minfy blue/yellow org theme) — Aditya's call: Aangan isn't a Minfy product.
- Service worker: `@serwist/next` webpack plugin, so `pnpm build` = `next build --webpack`. `next dev` stays on Turbopack with the service worker off.
- ESLint 9 (not 10): `eslint-plugin-react` doesn't support ESLint 10 yet. ESLint 9 is now marked unsupported upstream — revisit when the React plugin supports 10. TypeScript 5.9 (not 7) for lint-tooling support.
- `cn()` is clsx-only (no tailwind-merge) to save ~7 KB per route: a `className` prop adds classes, it doesn't override the component's own.
- Sonner, Vaul (on home), PostHog and Sentry all load lazily to stay under 170 KB. Use `notify()` from `src/lib/toast.ts` for toasts.
- Chip check and progress bar animate with CSS transitions (no Motion on routes that don't need it).
- New token `chip-neutral` #F1EFF5 for FactChip's "neutral grey" (DESIGN.md §3 asked for grey, §2 had none). AA-checked.
- Ratings round DOWN to one decimal (4.95 → 4.9), never up.
- Listing-card titles clamp to 2 lines; full title on the listing page (S4/S9).
- Hindi never gets letter-spacing (breaks Devanagari conjuncts).
- Toasts sit top-centre so they never cover the sticky action bar.
- Exit easing stays ease-in per aangan-ui §6 (Emil's review skill prefers ease-out everywhere; aangan-ui wins).
- Language cookie is `Secure` only when the request came over HTTPS. CI run #1 caught WebKit (Safari) silently dropping a Secure cookie on http://localhost, so EN/हिं didn't stick there.
- Offline Playwright test runs on Pixel 5 only: Playwright's WebKit can't emulate offline for service workers. iPhone offline = manual test step 4.
- CSP header deferred to S12 (needs nonces with Next.js streaming); basic security headers are on.
