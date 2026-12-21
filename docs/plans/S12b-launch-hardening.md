# S12b · Launch hardening, run 2 of 2: plan

**Status:** DRAFT 21 Dec 2026, waiting for Aditya's answers to Q1–Q5 and "go".
**Branch:** `claude/vibrant-albattani-tc3wl7` (this cloud session can push only there; same pattern as S12a).
**Cost:** ₹0. No new paid service. Review agent = a Claude Code subagent inside this session. Lawyer hour stays in the pre-launch audit (not this segment).

## Step 0 · checked 21 Dec 2026
- S12a = PR #30, merge commit `e06aead` (19 Dec 2026).
- `main` on `e06aead`: **CI green** (run 50520430217, full suite + Merge gate), **Database migrations green** (run 50520430099), **nightly Database backup green twice** (20 Dec run 50554708720, 21 Dec run 50697928343).
- Watch items `s12a-privacy.spec.ts` and S9c-5 Profile length: inside that green full run, so passed on both phones. **Rule 14: nothing to fix.**

## Order of work (small commits, one push at the end)
1. Step 0 + **Part 0** (pilot-1 Privacy factual fix + 6 STATE lines, lawyer items listed). First commit.
2. **Part 1** security review (subagent, read-only) → `docs/SECURITY-REVIEW.md` → fixes + tests.
3. **Part 6** clean-up (VerifyNow, REVOKE the 2 aliases, `LAUNCH-CLEANUP.md`, dead code from the review).
4. **Part 3** `launch-1` legal pages + re-accept + Host Agreement tick (DB first, then screens).
5. **Part 2** CSP (after the legal pages, so the CSP test covers the new routes).
6. **Part 4** Hindi pass (last string change, so the glossary covers the new legal/consent strings).
7. **Part 5** speed measure + cheap fixes (last, on the final bundle).
8. Checks (lint, typecheck, unit, pgTAP, `@critical` + touched on WebKit and Pixel 5), shots, sizes, PR + auto-merge, handoff, end.

## Screens: EXISTS / WEAKER / NEW
| Screen | Status | Note |
|---|---|---|
| `/terms`, `/privacy`, `/contact` | EXISTS | Text switches to `launch-1`. Same layout. |
| `/host-agreement` | NEW | Same legal-page layout as `/terms` (EN full text + HI summary). |
| Ideas disclaimer | EXISTS (partial) | S9 `/ideas/[slug]` already ends with a disclaimer line (`src/lib/ideas/rules.ts`). Plan: new full page **`/ideas/disclaimer`**, and the existing card line gets a "Read more" link to it. No duplicate footer. |
| Re-accept "We've updated our terms" | NEW | One screen, 3–5 lines, links, **I agree** / **Not now → sign out**. Shown on any signed-in screen when the latest required consent is `draft-1` or `pilot-1`. |
| Host Agreement tick | NEW | One screen: 6-line summary, "Read the full agreement", 1 checkbox, Continue. Before first publish, and once for existing hosts on host screens only. Food §7A declaration stays separate. |
| Profile › Privacy & data, Help, public page footer, publish screen, consent screen | EXISTS | Only new links added (Host Agreement, Disclaimer). |
| `/admin` | EXISTS | One new line: CSP violation count (last 7 days, by directive + host). |
| Everything else | EXISTS | Hindi string changes only (Part 4). No layout or flow change. |
| WEAKER | none | Nothing gets weaker. |

## Database (additive only)
- `host_agreement_acceptance (profile_id, version, accepted_at)`: RLS on, owner reads own, write only via `host_agreement_accept(version)` (definer, `search_path ''`, caller checked). Logged-out RLS test.
- `csp_report_count (day, directive, blocked_host, count)`: private, no personal data; `csp_report_bump(...)` (service role from the route) and an admin read function.
- `legal_accept(version)`: logs `adult_declaration` + `terms_privacy` at `launch-1` in one step.
- `REVOKE EXECUTE` on `public.phone_event_bump` and 1-arg `photo_start(uuid)`, with "unused since S12b" comments; pgTAP proves anon/authenticated are refused and the real functions still work.
- No DROP, rename or NOT NULL. Every migration tested on a fresh local database before the push.

## Things I found that change the brief slightly (decide at the stop)
1. **Next.js 16 uses `src/proxy.ts`, not `middleware.ts`.** The CSP goes there.
2. **Nonce cost is likely small:** most pages are already rendered per request (the root layout reads a request header for Speed Insights). I will still measure every route before/after.
3. **`/~offline` is force-static** (the offline page the service worker keeps). A nonce can't work on a page built once. Plan: that page gets no nonce and a tight policy of its own (it runs no scripts of ours that need one; I'll check). Say if you'd rather I stop instead.
4. **Optional consents are not asked again.** Only `alerts` sits in the account consent list; child consents are per child (S10). I'll diff the wording at `launch-1`; if any changed, I'll tell you before building the re-accept rule.

## Paid costs
| Item | Cost |
|---|---|
| Security review (subagent) | ₹0 |
| CSP report route + table (Supabase, Vercel, existing plans) | ₹0 |
| Speed measurement (local Playwright) | ₹0 |
| **Total** | **₹0** |

## Out of scope (as the brief)
Deleting Production test data · retention changes · RWA report · S-TEST · new features · admin redesign · custom domain · Sentry · visual polish.
