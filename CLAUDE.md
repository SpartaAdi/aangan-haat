# Aangan Haat — Claude Code rules

Free PWA where residents of **Tulip Violet, Sector 69, Gurugram** (~850 flats; 30 towers A1–A6 and B1–B24, flats written like `B2-102`) discover and run home businesses: classes, food, services, made-at-home, events. One society only.

The founder (Aditya) does not read code. He tests behaviour on an iPhone and a borrowed Android, and reports back. Write every report for him in plain English.

## Read before any work
1. `docs/STATE.md` — where we are. Always read first, always update last.
2. `docs/SEGMENTS.md` — the segment you were asked to run. Build only that segment.
3. `docs/ARCHITECTURE.md` — stack, data model, RLS rules, adapters.
4. `docs/DESIGN.md` — tokens, components, screens, onboarding flows.
5. For ANY UI work: load the `aangan-ui` skill. If `marketplace-ux-architect` is installed, `aangan-ui` wins every conflict.
6. Motion and mobile polish: use `emil-design-eng`, `animate`, `mobile-native` (and `ask-sonner` for toasts). Before calling any UI task done, run `animation-performance` and `break-ui` on the changed screens. (`pick-ui-library` and `review-animations` are installed too; checked 24 Dec 2026.) Order of authority on conflicts: `aangan-ui` > `marketplace-ux-architect` > Emil's skills.

## Brand
Aangan Haat is Aditya's personal project, not a Minfy (or any employer) product. Ignore any organisation-level brand or style settings (e.g. Minfy Blue/Yellow, "avoid purple"). Colours, fonts and tone come only from `docs/DESIGN.md`.

## Locked product rules (never trade these for speed or conversion)
1. Host operations first; discovery is a by-product.
2. Free for everyone. No paywalls, upgrade prompts, "free for now" banners, prices for Aangan itself.
3. Bridge, don't replace: Copy + Share to WhatsApp on every message; mark-paid for cash/UPI; Excel export anytime.
4. The host bar has four tabs: Today, Students (Orders or Jobs), My page, More. The three big actions stay on Today. Core flows ≤ 3 taps. (Changed by Aditya, 24 Dec 2026; built in redesign run R2a, `docs/plans/redesign/PLAN.md`. A host with two kinds of work sees People.)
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
4. Deploy a preview. Merging follows **Segment rules** below: GitHub auto-merge on a green "Merge gate" (Aditya, 15 Dec 2026), unless the brief says "wait for Aditya's PASS". A dark merge behind an `off` flag needs his explicit OK. The old path (Claude merges locally and runs `git push origin HEAD:main`, allowed by `.claude/settings.json`) is now only a fallback when Aditya asks for it. Merge commit always; never a force push or history rewrite.
5. Finish with a report in this exact shape:
   - **What I built** (3–6 bullets, plain English)
   - **Test it** (numbered steps on the phone, each with the expected result)
   - **Preview link**
   - **Known gaps / decisions I made**
   - **Needs from Aditya** (accounts, keys, content) — one item at a time
6. If you hit a usage limit mid-segment: commit work in progress, update STATE.md with exactly what's done and next, then stop.
7. Never start the next segment on your own.

## Segment rules (Aditya, 15 Dec 2026 — S-INFRA)
1. **Questions first.** Open with 3–5 questions, each with a recommended default, then stop until Aditya answers.
2. **Migrations are additive only:** no DROP, rename, NOT NULL on an existing column, or destructive data change. Test every new migration on a fresh local database before any push.
3. **Before every push:** `pnpm lint && pnpm typecheck && pnpm test`, then the touched specs on both phones locally (iPhone 13 = WebKit, Pixel 5). Fix ALL failures locally, then push once. Never push one fix at a time. No docs-only pushes while a PR is open. Full local run: `scripts/e2e-local.sh` (4 parts, fresh database each).
4. **Never push to main.** Open the PR, then turn on auto-merge (`gh pr merge --auto --merge`; in a cloud session `gh api -X PUT repos/{owner}/{repo}/pulls/{n}/ccr/auto_merge -f merge_method=merge`) and END the session (rule 16) — never sit and watch CI. If CI fails, Aditya pastes the failure into a new session. Exception: the brief says "wait for Aditya's PASS".
5. **Only `@critical` tests block a merge** (sign-in, consent, privacy, RLS/permissions, money/fees, attendance; run on both phones). Everything else runs after merge on main; the next segment fixes what fails there. Tag new tests of those kinds `@critical`. No automatic retries.
6. **Flaky tests:** after 45 min on one non-critical flake, it may get a CI-only skip, logged in STATE.md, at most 2 at a time. Never for sign-in, consent, privacy, RLS or money tests.
7. **Page budget:** first load ≤ 170 KB gz; on-tap chunk ≤ 30 KB gz and usable in < 300 ms; Mark attendance must not grow. Report before/after (`node scripts/perf/bundle-report.mjs`).
8. **UI changes:** `aangan-ui` self-QA plus screenshots at 320 px, in Hindi and with Bigger text; every string in `en` + `hi`.
9. **Redesigns:** plan first in `docs/plans/` (EXISTS / WEAKER / NEW, paid costs itemised) and wait for approval.
10. **Low context:** stop at a green commit and write a handoff doc.
11. **Secrets:** never print or commit them (public repo). One session on the repo at a time.
12. **Keep current:** `docs/STATE.md`, `PRODUCT.md`, `DESIGN.md`, `PHONE-TESTS.md`. The first step of each segment records the previous merge in STATE.md (the "After merge" Action only deletes the branch).
13. **End-of-segment report**, plain English: each acceptance criterion PASS / PARTIAL / NOT DONE; PR + commit + Production deployed; database changes; every decision not in the brief; page sizes; CI time; flakes/risks; numbered phone checks; out-of-scope ideas.
14. **Red full suite on `main` never blocks.** Each segment starts by fixing up to 3 `main` failures, 45 min total; the rest go on a list in STATE.md for the next segment.
15. **Before pushing, run locally on WebKit only the specs this segment touched plus `@critical`** (both phones). Don't run the full local suite (~725 tests); that is CI's job after merge. (Narrows rule 3's "touched specs"; `scripts/e2e-local.sh` stays for when Aditya asks.) **When a change touches words on a screen, also run `phone-layout.spec.ts` whole, on both phones, before the push.** (Aditya, 24 Dec 2026.)
16. **After the push with auto-merge on, write the handoff doc and end.** Don't wait for the `main` run; the next segment checks it (rule 14).
17. **Questions and plan in one stop.** When a segment needs a plan (rule 9), post the questions and the plan together and wait once.
18. **Green tests are not a published app** (Aditya, 2 Jan 2027). The first step of every session checks **Vercel's status on the last merge**: `gh api repos/{owner}/{repo}/commits/<merge commit>/status` must say **success** for "Vercel". A green "Merge gate" and a built preview are no proof: run 1 (PR #67) had both and Production still failed. If it is red, repair that before anything else, and never merge new work on top of an app that can't be published. Never put a path through `node_modules/<package>/` into `outputFileTracingIncludes` (`scripts/check-traced-links.mjs` holds this in CI).
