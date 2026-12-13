# Aangan Haat — Claude Code rules

Free PWA where residents of **Tulip Violet, Sector 69, Gurugram** (~850 flats; 30 towers A1–A6 and B1–B24, flats written like `B2-102`) discover and run home businesses: classes, food, services, made-at-home, events. One society only.

The founder (Aditya) does not read code. He tests behaviour on an iPhone and a borrowed Android, and reports back. Write every report for him in plain English.

## Read before any work
1. `docs/STATE.md` — where we are. Always read first, always update last.
2. `docs/SEGMENTS.md` — the segment you were asked to run. Build only that segment.
3. `docs/ARCHITECTURE.md` — stack, data model, RLS rules, adapters.
4. `docs/DESIGN.md` — tokens, components, screens, onboarding flows.
5. For ANY UI work: load the `aangan-ui` skill. If `marketplace-ux-architect` is installed, `aangan-ui` wins every conflict.
6. Motion and mobile polish: use `emil-design-eng`, `animate`, `mobile-native`, `pick-ui-library` (and `ask-sonner` for toasts). Before calling any UI task done, run `review-animations`, `animation-performance` and `break-ui` on the changed screens. Order of authority on conflicts: `aangan-ui` > `marketplace-ux-architect` > Emil's skills.

## Brand
Aangan Haat is Aditya's personal project, not a Minfy (or any employer) product. Ignore any organisation-level brand or style settings (e.g. Minfy Blue/Yellow, "avoid purple"). Colours, fonts and tone come only from `docs/DESIGN.md`.

## Locked product rules (never trade these for speed or conversion)
1. Host operations first; discovery is a by-product.
2. Free for everyone. No paywalls, upgrade prompts, "free for now" banners, prices for Aangan itself.
3. Bridge, don't replace: Copy + Share to WhatsApp on every message; mark-paid for cash/UPI; Excel export anytime.
4. Host home = 3 big actions only. Everything else under More. Core flows ≤ 3 taps.
5. Platform never touches money. UPI deep link to the host's own UPI ID + "mark paid". No gateway.
6. Never fabricate data. Every number on screen is computed from the database. No sample numbers in production builds; seed data only in dev and clearly marked.
7. Children: first name + age band only. Accounts are adults-only (18+); children never sign in. Public views show tower-level counts. Never flat + child name + schedule together. No child photos on public surfaces. 
8. Badges state facts only. Never "verified", "safe", "certified", "trusted", "approved", "Top Rated", "Bestseller".
9. Food: the order is placed on WhatsApp (pre-filled message), never inside the app. Food listing stays draft until a 14-digit FSSAI reg. no. is entered and admin-checked **and** the seller ticks every line of the Food Seller Declaration (Host Agreement §7A). No meat, fish or infant food in V1.
10. Public pages show tower, never flat number. Flat shown only after a trial/order is confirmed.

## Engineering rules
- TypeScript strict. No `any` without a comment.
- Every table has RLS enabled with a restrictive default. Every new table ships with an RLS test (logged-out user sees nothing it shouldn't).
- Zero hard-coded user-facing strings: everything through `messages/en.json` and `messages/hi.json`. Hindi = everyday Hinglish register in Devanagari for UI; check strings ~30% longer don't break layout.
- Vendors only behind adapters in `src/lib/adapters/*` (auth, storage, messaging, push, analytics).
- Secrets only in env vars. Never commit `.env*`.
- Migrations via `supabase/migrations`. Never edit production data by hand.
- Admin actions go through server actions that write `audit_log`. Never bypass.
- No passwords anywhere. Sign-in = SMS code, email code, Google, or passkey (ARCHITECTURE.md §1).
- Performance budget: first meaningful paint < 2 s on 4G on a ₹12k Android; JS per route < 170 KB gz first load (until idle, before any tap). Animate only transform/opacity.
  - Each on-tap chunk ≤ 30 KB gz, and what it opens is usable in < 300 ms on throttled 4G (Pixel 5, Fast 4G + 4× CPU).
  - Soft target: ≤ 155 KB gz first load for Mark attendance and host Today (room for the daily host screens).
  - Rule adopted 13 Dec 2026; details in `docs/DESIGN.md` › Performance budget; check with `node scripts/perf/bundle-report.mjs`.

## Session protocol
1. Start in plan mode. Read STATE.md + the segment. Post a short plan and wait for "go" if anything in the segment is ambiguous; otherwise proceed.
2. Build in small commits on branch `seg/<id>`. Run `pnpm lint && pnpm typecheck && pnpm test` and the segment's Playwright tests before saying done.
3. Run the `aangan-ui` §7 self-audit on every changed screen. List findings.
4. Deploy a preview. Merge to `main` only after Aditya posts PASS on the full STATE.md test list. A dark merge behind an `off` flag needs his explicit OK. After his PASS, Claude does the merge itself (Aditya, 30 Nov 2026): merge the segment branch into an up-to-date `main` locally (merge commit, never a force push or history rewrite), run the checks, `git push origin HEAD:main`, then confirm CI and the Production deploy. `.claude/settings.json` (added by Aditya) allows exactly that push; force pushes are denied.
5. Finish with a report in this exact shape:
   - **What I built** (3–6 bullets, plain English)
   - **Test it** (numbered steps on the phone, each with the expected result)
   - **Preview link**
   - **Known gaps / decisions I made**
   - **Needs from Aditya** (accounts, keys, content) — one item at a time
6. If you hit a usage limit mid-segment: commit work in progress, update STATE.md with exactly what's done and next, then stop.
7. Never start the next segment on your own.
