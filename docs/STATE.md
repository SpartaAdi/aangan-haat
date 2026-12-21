**Current segment:** **S-IA · Navigation and screens re-plan (PLAN ONLY)**: started 21 Dec 2026 (brief "S-IA", FINAL 21 Dec 2026). **Status: plan posted with Q1–Q5, waiting for Aditya's approval.** No app code, migration or string change. Branch `claude/festive-ride-paqqmv` (cloud session can only push its own `claude/*` branch). Nothing pushed yet: after approval, one docs-only PR with auto-merge, then the handoff doc.
**Step 0 · last merges.** PR #33 (S-TEST) `3781573`, 21 Dec 2026 18:35 IST: already recorded by S-DOMAIN (CI green run 50806954405, 10 min; migrations green run 50806954602). **PR #34 (S-DOMAIN) merged 21 Dec 2026 16:49 UTC (22:19 IST) as merge commit `2b2477f`** (merged after the S-IA brief was written). Post-merge `main`: **CI full suite green** (run 50850469790, **10 min**), **Database migrations green** (run 50850470056). Nightly Database backup: last green 21 Dec 00:00 UTC (run 50697928343, before both merges); the 22 Dec run had not started yet → next segment checks it. Rule 14: nothing to fix.
**Plan:** `docs/plans/IA-replan.md` (one-screen summary on top): 126 existing routes tagged (17 WEAKER, 109 EXISTS) + 28 NEW + 5 lawyer-gated reserved lines; new trees (host, resident, parent, admin); host More → own grouped screen `/host/more` (basic host 16 rows vs 20 today); More tools screen with one switch per group, all Off; 6 one-time offers; tap counts (only "turn a tool on" gets longer, 2 → 3, rare); page budgets; data per tool; 3.3 design note; road map (2 adjustments). Before shots `docs/plans/ia-shots/before/` (27, en / hi / Bigger text, 0 sideways scroll); sketches `docs/plans/ia-shots/after/` (10). PRODUCT.md drift fixed (food host screens, privacy screens, downloads, redirects, admin fssai/tips).
**Found while planning (decide at approval):** (1) 3.3's real blocker is `attendance` unique `(enrollment_id, session_date)`, not only `batch_extra_session`; recommended fix is additive (`batch_extra_slot` + `attendance_extra` + one `attendance_all` view). (2) New tool switches can't go in `profile_feature` without dropping its `check` list → recommended new table `host_tool`. (3) `/activities/[enrollment]` is 168.4 KB of 170: Progress and Rate must add no client code.
**Page sizes (`2b2477f`, local build, gzip):** shared 149.9 · Mark attendance 161.3 · host Today 160.3 · `/profile` 163.1 · `/host` 163.9 · `/activities/[enrollment]` 168.4 (largest).

**Previous segment:** **S-DOMAIN · Move the app to aanganhaat.com**: started 21 Dec 2026 (brief "S-DOMAIN", FINAL 21 Dec 2026). Aditya: **"Go with defaults"** for Q1–Q4 (Q1 main address `aanganhaat.com`, www → apex · Q2 code fallback = the new domain · Q3 contact email stays aanganhaat.app@gmail.com · **Q4 (new, the brief's stop-and-ask):** `launch-2` would force re-accept in today's code (`CONSENT_VERSION` and `HOST_AGREEMENT_VERSION` follow `LEGAL_VERSION`; `private.host_agreement_version()` returns 'launch-1'), so the wording changes in place as a non-material fix to `launch-1`, no re-accept, no DB change). Branch `claude/beautiful-mccarthy-8ac8j9` (cloud session can only push its own branch).
**Step 0 · PR #33 (S-TEST) merged to `main` 21 Dec 2026 (13:05 UTC = 18:35 IST) as merge commit `3781573`.** Post-merge `main`: **CI full suite green** (run 50806954405, 10 min), **Database migrations green** (run 50806954602). Nightly Database backup: last green 21 Dec 00:00 UTC (run 50697928343, before the merge). Rule 14: nothing to fix.
**Built (21 Dec 2026):** Part A `src/lib/origin.ts` fallback `https://aanganhaat.com` (`CANONICAL_DOMAIN_ORIGIN`); env still wins when a clean https origin. Comments/tests off the old address (`passkey.ts`, `rules.ts`, `supabase/config.toml`). Part B `src/lib/old-host.ts` + `src/proxy.ts`: `aangan-haat.vercel.app` → 308 to the domain, same path + query; Production only, exact host, GET/HEAD only, never `/api/` or `/auth/callback`; **off switch `OLD_HOST_REDIRECT=off`** (Vercel docs show only a config redirect for a `.vercel.app` name, so the dashboard can't do it). Part C no code: passkey sign-in origin comes from Supabase/the request; a dead passkey shows "Face ID sign-in didn't work. Use a code instead." with every code option still on screen. Part D no code: a browser keeps one alert subscription per address, so the new domain reads Off (e2e S-DOMAIN-1, localhost vs 127.0.0.1). Part E CSP unchanged (`'self'`, report path relative, Firebase auth domain from env). Part F legal: {{SITE}} token (= `aanganhaat.com`, fixed, never env) in Terms/Privacy/Host Agreement first lines + Contact "App" row; Terms s1 + Privacy s1 summaries en + hi; row 45 "may pause the page while we check" everywhere the child-safety pause is promised (pages, host s6, `report.childNote`, `reaccept.l4`, en + hi); CHANGES-launch-1 › S-DOMAIN; LAWYER-CHECKS 45 updated, 46 new. Part G docs: custom-domain plan statuses, ARCHITECTURE §1 + decision log, SEGMENTS (domain is V1.0), PHONE-TESTS step 0. CI + Playwright now build/serve with `NEXT_PUBLIC_SITE_ORIGIN=https://aanganhaat.com` (VERCEL_ENV unset → proves local/preview keep their own host).
**Checks (local, CI image `playwright:v1.63.0-noble`, `CSP_ENFORCE=1`, 21 Dec 2026):** lint ✓ · typecheck ✓ · unit ✓ (new `@critical`: origin 5, old-host 6; legal +5) · **all `@critical` on both phones, 3 parts, fresh DB each: 338 passed, 0 failed, 10 skipped** · touched specs (s-domain, host-page, poster, legal, s12a-privacy) both phones: 94 passed, 4 skipped. Page sizes: no route grew (every route reads ~0.5 KB smaller, a path artefact of building `main` in a longer folder; treat as unchanged). Mark attendance 161.8 → 161.3. Screenshots 320 px Hindi + Bigger text: `docs/plans/s-domain-shots/` (no sideways scroll).
**CSP note:** the `CSP_ENFORCE` 7-day zero-violation clock restarts on aanganhaat.com (daily counts, so the first day after the switch counts). Blocking can't start before ~9–10 Jan; launch runs Report-Only.
**Needs from Aditya:** dashboard Steps 1–8 before the merge reaches Production, because the old-address redirect starts with the first Production deploy (if not ready: Vercel → Production env `OLD_HOST_REDIRECT=off`, redeploy). `BUILD-SUMMARY` §4.5 and the phone-test checklist Part 0 live in his project files, not the repo: paste lines from the handoff.

**Previous segment:** **S-TEST · Fewer UI sign-ins + no fixed sleeps**: started 21 Dec 2026 (brief "S-TEST", FINAL 21 Dec 2026). Aditya: **"Go with defaults"** for Q1–Q6 (Q1 a fresh account per call · Q2 keep-list + 2 smoke tests · Q3 `@critical` set-up only · Q4 test code only · Q5 full suite on both phones in parts + `--repeat-each=3` on Part B files; the 30 s resend stays, it is the server's rule · **Q6 option A**: the 5 "no alert was sent" checks keep a fixed wait through one marked helper; with the 30 s resend that is 2 marked `waitForTimeout` lines, 6 places that wait on a fixed time). Plan: `docs/plans/S-TEST.md`. Branch `claude/charming-volta-wu31kj` (this cloud session can push only its own `claude/*` branch, not `seg/s-test`). Test-only: **no file in `src/`, `supabase/` or `messages/` changed**; no migration; ₹0.
**Step 0 · PR #32 (S12c) merged to `main` 21 Dec 2026 (10:25 UTC = 15:55 IST) as merge commit `cdb229e`.** Post-merge `main`: **CI full suite green** (run 50779966437, 12 min; the **first full run with `CSP_ENFORCE=1`: 0 CSP failures**), **Database migrations green** (run 50779966483). Nightly Database backup: last green 21 Dec 00:00 UTC (run 50697928343, before the merge); the first after the merge runs 22 Dec 00:00 UTC (next segment checks it). Rule 14: nothing to fix.
**Built (21 Dec 2026):** Part A `tests/e2e/fast-signin.ts` · `fastSignIn(browser, baseURL, first, last, asHost, { locale, mobile })`, same arguments and result as `signedIn`: auth admin API creates the account (phone confirmed), a throwaway email mints a real session Node-side (magic-link token → `@supabase/ssr` cookies), then the email is removed and the session refreshed, so the account is phone-only, provider `phone`, sign-in method `otp`, exactly as SMS leaves it; name and consent (`launch-1`, 18+ + Terms/Privacy, alerts off) are written through the person's own session (RLS), as saveName / saveConsent do. Refuses any non-local `SUPABASE_URL` (`fast-signin-guard.ts`, unit test `tests/unit/fast-signin-guard.test.ts`). `fast-signin.spec.ts` (`@critical`): UI person vs fast person → same landing page, headings on Home / host start / Profile / host Today, same account rows; + the 2 UI smoke tests. Converted: every set-up sign-in, 65 `fastSignIn(` call sites in 39 spec files (shared-helper calls, 15 local copies of the sign-in steps rewritten, 3 inline). **Kept on the real screens:** signin, signin-shortcuts, phone-signin, passkeys, onboarding, legal, firebase-sms/live, s12c-csp, s12b-launch, admin + every admin person elsewhere (TOTP second step), "sign in, then land on X" steps (s9-discovery ×2, s10-trials, concierge claim), S9c-12 (passkey registration), s12a "same number again = new account". Part B: 19 `waitForTimeout` → 2 marked (`pushWindowPassed()` in helpers.ts: the server's 6 s alert delay; phone-signin: Supabase's 30 s resend rule); new helpers `animationsDone()`, `watchRequests()`; passkey offer sheet via `page.clock` (its 700 ms timer is browser-side); guard `tests/unit/no-fixed-sleeps.test.ts` (fails on an unmarked one or a third). Part C: LAWYER-CHECKS row 45 (`report.childNote` + `reaccept.l4` "pauses the page at once"). Vitest now also runs `tests/unit/**`.
**`@critical` tests touched (set-up only; no assertion removed, loosened or reworded, checked by diff):** sign-in set-up → fastSignIn in attendance › S6a · fees › S7 · parent-attendance › S6b (+ toast wait) · phone-fees · roster › S5 · s10-trials › S10 (set-up; S10 parent sign-in from the trial button stays UI) · s10e-resident › S10e ×2 (+ toast wait) · s11a-f-extras › S11a-F ×2 (+ alert wait helper, 10 → 9 s) · s11a-food › S11a gate · s11b-services › S11b · s12a-privacy › S12a (re-signup stays UI) · s12c-reports › S12c (admin stays UI) · s13a-helpers (admin Vik stays UI). Sleeps only: passkeys › S2b ×2 (6 sleeps → events; **added** a `data-state="open"` check on the stray-tap step) · phone-signin (the resend wait marked, unchanged). New: fast-signin.spec.ts.
**Decisions not in the brief:** (1) admins keep the real sign-in everywhere (the authenticator-app step is part of what they prove). (2) The 5 alert waits share one helper sized from the server's default (6 s + 3 s): s8 ×2 8 → 9 s, s8 9 → 9 s, s11a 10 → 9 s, **s10c 1.5 → 9 s** (1.5 s was shorter than the 6 s delay, so that check could never catch a wrong alert; now it can). (3) Account rows compared include auth provider, identities, profile fields and consent. (4) The helper's note lives at the top of `fast-signin.ts` and `phone-helpers.ts`.
**Checks (local, CI image `playwright:v1.63.0-noble`, `CSP_ENFORCE=1`, both phones, 6 parts, fresh database each):** lint ✓ · typecheck ✓ · unit ✓ (incl. 11 new) · **full suite before (unchanged `main`, `cdb229e`): 876 passed, 2 failed, 20 skipped, 33.8 min** (both failures = Pixel 5 service worker never ready on this container: foundation offline, S9d-6; pass on GitHub) · **after: 888 passed, 0 failed, 20 skipped, 30.9 min** (−2.9 min, −9 %) · `--repeat-each=3` on the 10 Part B files + fast-signin: **570 passed, 0 failed, 0 flaky** (18 skipped; 23.5 min, 2 parts). UI sign-ins per full run (auth log, both phones): SMS code requests 89 after (~45 per phone, 4 of them the new smoke tests) vs ~257 before (~128 per phone); 176 fast sign-ins. Page sizes: unchanged (no app code changed; route table identical).
**List for later (not S-TEST):** (1) Pyramid items 1, 3, 4 after launch. (2) A "decided, sent nothing" line in the fake push log (fake mode only) would let the 5 alert waits go (option C; needs `src/`). (3) Time saved locally is modest (−9 %): with the fake Firebase a UI sign-in costs ~2–3 s and runs in parallel; the bigger win is no SMS-limit pressure and fewer moving parts per test. CI time after merge: next segment measures (rule 16).

**Previous segment:** **S12c · Post-S12b fixes: report limits, CSP switch, leftovers**: started 21 Dec 2026 (brief "S12c", FINAL 21 Dec 2026). Aditya: **"Go with defaults"** for Q1–Q5 + Q2b (Q1 build the `CSP_ENFORCE` switch, off in Production, on in CI and Preview: this is his OK for the dark merge · Q2 nothing automatic at 6 h, the report turns "Overdue" · Q2b no new alert in S12c (on the list) · Q3 "no finding" = closed as Resumed or No action, rolling 30 days · Q4 the brief's limit wording · Q5 only Part D). Plan: `docs/plans/S12c-fixes.md`. Branch `claude/stoic-davinci-o3iywm` (this cloud session can push only there, not `seg/s12c`).
**Step 0 · PR #31 (S12b) merged to `main` 21 Dec 2026 (08:23 UTC = 13:53 IST) as merge commit `77a9da6`.** Post-merge `main`: **Database migrations green** (run 50759612945); **CI red on one test only**, `s9-ideas.spec.ts` › S9-17, both phones (run 50759612885); nightly **Database backup green** 21 Dec 00:00 UTC (run 50697928343, before the merge). `LEGAL_EFFECTIVE_FROM = "2026-12-21"` is correct (the merge landed 21 Dec IST): unchanged. Aditya's S12b dashboard steps are **done**: `MESSAGE_CENTRAL_*` deleted in Vercel (`PHONE_VERIFY_PROVIDER` was never set); Supabase Production phone code expiry 60 s. The preview Supabase project (`aangan-preview`) has no phone sign-in (Part C below).
**Part 0 (rule 14):** S9-17 failed on its **food** line, not the disclaimer: the test expected "Food pages can't go live yet." but the page already shows the `launch-1` line "Food pages need an FSSAI number." (`src/lib/ideas/rules.ts`, true since S11a). Test fixed (it now also checks the card never says "can't go live"); no legal or page text changed. No other `main` failures.
**Built (21 Dec 2026):** migration `20261230100000_s12c_report_limits` (additive: nullable `page_report.pause_skipped` (`page_hold` / `reporter_hold`); `page_report_open` replaced, same signature: **2 child-safety reports a day per account** (rolling 24 h, checked after the 5-a-day limit) → `limit_child`, nothing filed; **reporter hold**: 2 child-safety reports of this account closed Resumed / No action in the last 30 days → filed, 6-hour clock, page **not** paused, audit reason `child_safety_reporter_hold`; new `admin_page_reports_v2()` with `pause_skipped` + `overdue`; old `admin_page_reports()` execute **revoked**, not dropped). Report screen: `limit_child` (2-a-day line, **"If a child is in danger right now, call 112."**, Grievance Officer link) and `sentChild` ("We'll check it within 6 hours", no "paused" line; a held reporter is never told). `/admin › Reports` + `/admin` home: red "Not paused: reporter had 2 no-finding reports in 30 days." / page-hold line, red **Overdue** chip. **CSP switch:** `CSP_ENFORCE=1` → `Content-Security-Policy` (blocking, still reports to `/api/csp-report`); unset/`0` → Report-Only as before; read per request in `src/proxy.ts`, no rebuild needed. CI's phone tests run with `CSP_ENFORCE=1` on port 3100 (port 3101, flags off, stays Report-Only so both modes are covered). New `@critical` specs `s12c-reports.spec.ts` (5) and `s12c-csp.spec.ts` (header both modes; zero violations across Google button, SMS screen + code (fake adapter), email code, passkey (Chromium), photo upload, Fees UPI + Excel, jobs Excel, WhatsApp share, alerts opt-in, my-data Excel, admin); helper `tests/e2e/csp-helpers.ts`. `firebase-live.spec.ts` (manual, real Firebase) now fails on any CSP violation up to "code accepted by Firebase", `@critical`.
**CSP gate (Production, Aditya):** (1) W22 passes on the phone · (2) `/admin` CSP line 0 for the 7 days after · (3) Vercel → Production → `CSP_ENFORCE=1`, redeploy · (4) W23-M1 the same day. **Way back:** delete `CSP_ENFORCE`, redeploy (~2 min). Details: `docs/LAUNCH-CLEANUP.md` §7.
**Part C · preview without phone sign-in:** **CI: doesn't matter**: every CI part runs a fresh local Supabase (`scripts/ci-supabase.sh`) and the phone adapter picks the fake on a local Supabase (`src/lib/adapters/phone-verify/index.ts`); `aangan-preview` is never touched by tests. **Preview link on a phone: partly**: email code and Google work; SMS gets through reCAPTCHA and the Firebase code (the part CSP could break) and then fails at the Supabase step. A preview domain must also be in Firebase → Authentication → Authorized domains for reCAPTCHA to load. So the full SMS-under-blocking check is W23-M1 on **Production**. **Recommendation: don't enable phone sign-in on `aangan-preview`** (a second SMS hook URL + secret to keep in step, little gain). Run `firebase-live` against a preview with `FIREBASE_E2E_SUPABASE=0`. This cloud session could not reach `*.vercel.app` (blocked by its network), so it was not run here.
**Part D:** SECURITY-REVIEW F4 DECIDED → FIX (Part A) · F7 FIX (switch built; on in Production = Aditya after the gate) · F9 rechecked: firebase 13.5.1 fixes `@grpc/grpc-js` but grows 9 routes by 0.1 KB → not upgraded (unreachable: no Firestore); exceljs still 4.4.0 → ACCEPTED · F3: Supabase's docs don't say whether a send the hook refuses counts toward the hourly SMS limit (the Production checklist counts `/auth/v1/otp` requests) → stays a phone-test watch item · F5 unchanged.
**Checks (local, fresh database each part, 21 Dec 2026):** lint ✓ · typecheck ✓ · unit 589 ✓ · pgTAP 41 files ✓ (`s12c_report_limits` 36) · **all `@critical` on both phones with `CSP_ENFORCE=1`** (6 parts, Docker image as CI): **328 passed, 0 failed, 10 skipped** (passkey-off / Chromium-only) · touched non-critical `s9-ideas` both phones ✓. Page sizes: route table identical before/after (`ANALYZE=true` build + `bundle-report.mjs`); Mark attendance 155.1 KB unchanged; the new admin strings net 0 B gzip. Screenshots (320 px, Hindi + Bigger text for the report screens; admin is English-only): `docs/plans/s12c-shots/`.
**Decisions not in the brief:** port 3101 (flags off) always sends Report-Only, so the "unset" check runs in the same CI run while 3100 runs blocking; `sentChild` result for any child-safety report that didn't pause (also page hold), so the screen never claims a pause that didn't happen; two admin "Not paused" lines and the reports intro shortened so the English-only admin bundle stays the same size; no global CSP watcher on all ~725 tests (CI's blocking header makes any break fail its own test; the watcher runs in the new `@critical` spec); `admin_page_reports_v2` shows old open unpaused child-safety rows (before S12c) as `page_hold`.
**List for later (not S12c):** (1) Q2b: a second alert to Aditya when a report goes overdue (today: red "Overdue" on `/admin` only). (2) Upgrade `firebase` 13.4.0 → 13.5.1 (+0.1 KB on 9 routes; clears 2 grpc advisories). (3) Unused stale string `page.food` "Food pages open with FSSAI (coming in a later update)" in `messages/*.json`: delete. (4) Report screen `childNote` "A child-safety report pauses the page at once" is no longer always true (holds); kept on purpose so a held reporter can't tell, reword with the lawyer. (5) Old `admin_page_reports()` is revoked; drop it in a later cleanup migration if drops are ever allowed.

**Previous segment:** **S12b · Launch hardening, run 2 of 2: safe, lawful, readable, fast**: started 21 Dec 2026 (brief "S12b", FINAL 20 Dec 2026). Aditya: **"Go with defaults"** for Q1–Q5 (Q1 publish `launch-1` now with a re-accept screen; lawyer changes → `launch-2` · Q2 CSP Report-Only in S12b, enforced in the first fix segment once the count is 0 · Q3 separate one-time Host Agreement tick in its own table · Q4 no Production deletion, runbook only · Q5 glossary fix + Aditya skims the changed-strings table) and the plan's extra: `/~offline` (force-static) gets its own policy without a nonce. Plan: `docs/plans/S12b-launch-hardening.md`. Branch `claude/vibrant-albattani-tc3wl7` (this cloud session can push only there).
**Step 0 · PR #30 (S12a) merged to `main` 19 Dec 2026 (~23:25 IST) as merge commit `e06aead`.** Post-merge `main`: **CI green** (run 50520430217, full suite + Merge gate), **Database migrations green** (run 50520430099), nightly **Database backup green** on 20 Dec (run 50554708720) and 21 Dec (run 50697928343). S12a watch items `s12a-privacy.spec.ts` and S9c-5 Profile length passed in that full run on both phones. Rule 14: nothing to fix.
**Part 0 (21 Dec 2026):** `pilot-1` Privacy corrected (factual, no re-consent, as S11b's Alerts fix): §8 names Download my data / What you agreed to / Delete my account ("or ask us, 15 days" kept); §5 complaints 1 year after closing, page reports 1 year, child take-back keeps fees as "Removed student", deletion details; §2 page reports row; §8 child-safety pause + 6 h. Summary line s6 (EN + HI) updated. Lawyer items 28–33.
**Built (21 Dec 2026):** migration `20261229100000_s12b_launch` (additive: tables `host_agreement_acceptance`, `private.host_agreement_since`, `private.sms_expect`, `private.csp_report_count`; definer functions `host_agreement_accept/_done/_needed`, `legal_accept`, `sms_expect_put/_take`, `csp_report_bump`, `admin_csp_reports`; `business_publish` refuses without the tick (P0H01); REVOKE on `phone_event_bump(text)` and 1-arg `photo_start(uuid)`, comment "drop after launch"; CSP counts swept after 90 days). **Part 1** security review by a separate review agent → `docs/SECURITY-REVIEW.md`: 0 Critical/High open; FIX F1 open-redirect hardening, F2/F3 SMS hook only keeps codes Aangan asked for (30 s mark), F6 push endpoint allowlist, F7/F8 admin file open audits first, F9 dependency overrides (websocket-driver, semver, minimatch); ACCEPTED grpc/unzipper/uuid/glob (unreachable, reasons in the file). Dead code: none found beyond VerifyNow. **Part 2** nonce CSP, **Report-Only** (Q2), in `src/proxy.ts`; `/~offline` (static) gets its own no-nonce policy; `/api/csp-report` counts directive + blocked host only; one line on `/admin`. No route became dynamic (only `/~offline` is static, before and after); server time ±5 ms (noise, local). **Part 3** `launch-1`: Terms, Privacy, Contact, Host Agreement (`/host-agreement`), Ideas disclaimer (`/ideas/disclaimer`); `LEGAL_VERSION = launch-1`, `LEGAL_EFFECTIVE_FROM = 2026-12-21` (change to the merge day if it differs); re-accept screen `/signin/updated`; Host Agreement tick `/host/agreement`; `docs/legal/CHANGES-launch-1.md`; lawyer rows 34–44. **Part 4** `docs/HINDI-GLOSSARY.md` (64 rows) and 673 Hindi strings changed (`docs/plans/s12b-hindi-changes.md`); 320 px हिं + Bigger text shots of 42 screens in `docs/plans/s12b-shots/`, nothing sideways. **Part 5** speed table below; nothing over 2 s, so no speed changes made. **Part 6** VerifyNow removed; aliases revoked; `docs/LAUNCH-CLEANUP.md` with the zero-count query (tested locally: all 0).
**Speed (local production build, Playwright Pixel 5, Fast 4G 150 ms / 9 Mbit, CPU 6×, median of 3, `scripts/perf/speed.mjs`):** Home signed out FCP 696 / LCP 696 / TBT 222 ms · Home signed in 452 / 1036 / 277 · class page 664 / 664 / 240 · host Today 452 / 1084 / 178 · Mark attendance 508 / 796 / 215 · Fees 488 / 1456 / 481 · Profile 472 / 1060 / 360 · food page 684 / 684 / 265. All under 2 s. Caveat: local database (no Vercel↔Supabase round trip), so Production adds server time; M5 on the borrowed Android is the real check.
**Decisions not in the brief:** Host Agreement screen for existing hosts only for pages live **before** the migration (`private.host_agreement_since`); new pages meet it on the publish screen once the checklist is done (the database refuses anyway). Re-accept also guards `/host/*` and `/admin`. `consent.launch-1` alerts line narrowed to what is sent (optional-consent wording change, lawyer row 43). Old agreed Hindi wordings (`consent.draft-1`, `pilot-1`, `consentChild.box*`) not touched by the Hindi pass. `messages.test` placeholder check now walks ICU (a one-word option body is text). WebKit installed in the cloud container for the iPhone runs.
**Checks (local, fresh database):** lint ✓ · typecheck ✓ · unit 587 ✓ · pgTAP 40 files / 1,868 ✓ · `@critical` files + touched specs on iPhone 13 (WebKit) and Pixel 5: 556 passed, 8 failed on old Hindi text → tests updated → those 9 files re-run on both phones 162 passed / 0 failed (12 long-standing skips). **Page sizes (KB gz, `main` e06aead → this branch):** shared 150.4 → 149.9; `/` 161.4 → 160.8; Mark attendance 161.8 → 161.3; host Today 160.9 → 160.3; Fees 161.8 → 161.2; `/profile` 163.7 → 163.1; `/p/…` 159.5 → 158.9; largest 168.4 (unchanged). New: `/signin/updated` 152.4, `/host/agreement` 154.8, `/host-agreement` 149.0, `/ideas/disclaimer` 154.9. No route grew.
**Needs from Aditya (after merge):** (1) Vercel: remove env vars `MESSAGE_CENTRAL_CUSTOMER_ID`, `MESSAGE_CENTRAL_PASSWORD`, `MESSAGE_CENTRAL_KEY`, and `PHONE_VERIFY_PROVIDER` if it says verifynow. (2) Supabase › Auth: phone code expiry 60 s (SECURITY-REVIEW F2). (3) Decide F4 (any signed-in account can pause a page with a child-safety report). (4) Phone test W22 M1–M6; skim the Hindi table. (5) Lawyer hour: `launch-1` + rows 28–44. (6) After the phone test: `docs/LAUNCH-CLEANUP.md`, start deletions by ~29 Dec. Next: CSP enforced in the first fix segment once `/admin` shows 0.

**Previous segment:** **S12a · Launch hardening, run 1 of 2: your data, your choice**: started 19 Dec 2026 (brief "S12a", FINAL 19 Dec 2026). Aditya: **"Go with defaults"** for Q1–Q6 (Q1 split S12, RWA PDF report → V1.1 · Q2 delete after a 7-day wait, host pages close at once · Q3 take-back deletes the child's name, attendance and notices; fee rows stay as "Removed student"; host sees a count, never a name · Q4 any signed-in resident can trigger the child-safety pause, once per page; paused twice in 30 days with no finding → Aditya decides before the next auto-pause · Q5 S-TEST later, items 2 + 5 only · Q6 resolved complaints / closed help requests / closed reports deleted 1 year after closing). Plan: `docs/plans/S12a-privacy.md`. Branch `claude/keen-gauss-ioabhr` (this cloud session can push only there).
**Step 0 · PR #29 (S-RLS) merged to `main` 19 Dec 2026 as merge commit `239e35b`.** Post-merge `main`: **CI green** (full suite + Merge gate) and **Database migrations green**. Rule 14: nothing to fix.
**Built (19 Dec 2026):** migration `20261228100000_s12a_privacy` (additive: tables `account_deletion`, `page_report`; definer functions `my_consents`, `child_data_withdraw`, `host_children_removed`, `account_delete_request/_cancel/_state`, `system_account_delete_due`, `system_account_deleted`, `page_report_open`, `page_report_hold`, `admin_page_reports`, `admin_page_report_decide`, `my_data_export`, `system_purge_closed_records`, `private.purge_cron_history`; `fees_month` re-created with one change (Removed student rows); cron `aangan-cron-history` daily, `aangan-sms-challenge-expiry` every 5 min). Profile (= host More) grouped **Account · Privacy & data · Help**; **Download my data** (one Excel, server-built), **What you agreed to** (Take back alerts / a child), **Delete my account** (7-day wait, Keep my account on Profile); nightly cron deletes due accounts (files → sign-in user → cascade) and closed records after 1 year. **Report this page** link at the foot of every public page → `/report/<code>` (sign in, 4 reasons, scrubbed note, R-ref); child safety pauses at once; host sees "Paused while we check a report"; `/admin/reports` (Resume / Keep paused / Pause / Unpublish / Close) + red 6-hour item on admin home. `docs/RETENTION.md` (one row per table).
**Decisions not in the brief:** reports are a new `page_report` table, not `grievance` (reasons in ARCHITECTURE decision log). Profile length check in `s9c-profile` S9c-5 raised from 1.6 to 2.4 screens at 320 px (the Privacy group adds 4 rows + 3 headings; the privacy rows are one line each to keep it short). Admin accounts can't delete themselves (two FKs without `on delete`: `import_batch.uploaded_by`, `draft_contact.created_by`; change to `set null` if ever needed — Aditya's call). A removed child's student row is marked purged at once (the database requires a phone on a live row); Fees still lists its dues for 90 days via `fees_month`. Report limits: 5 reports a day per person; non-child reports get a 24-hour clock. Short top-bar titles on the three new screens (Hindi + Bigger text wrapped to 4 lines).
**Checks (local, fresh database):** lint ✓ · typecheck ✓ · unit 568 ✓ · pgTAP 39 files / 1,829 ✓ (`s12a_privacy` 87) · new `s12a-privacy.spec.ts` 6 `@critical` tests ✓ both phones · all `@critical`: iPhone 13 144 passed / 7 skipped, Pixel 5 151 passed · touched specs both phones 177 passed. **Page sizes (KB gz, `main` 239e35b → this branch):** Mark attendance 161.3 → 161.3, host Today 160.3 → 160.3, `/profile` 163.1 → 163.1, largest 168.4 (unchanged, ≤ 170); new `/profile/data` 155.0, `/profile/consents` 155.1, `/profile/delete` 155.0, `/report/[code]` 152.3, `/admin/reports` 154.6; admin pages +0.4 (nav strings). No new on-tap chunk. Shots: `docs/plans/s12a-shots/`. Phone checks: `docs/PHONE-TESTS.md` › W21. Handoff: `docs/handoff-S12a-2026-12-19.md`.
**For S12b's legal pages (new privacy lines; also lawyer items):** (1) **Privacy §6 line "There are no download, delete or withdraw buttons in the app yet" becomes wrong when this merges** → replace with: Download my data (Excel, 3 a day), What you agreed to (take back), Delete my account (7-day wait; pages close at once). (2) §5 "Complaints and help requests: until your account is deleted" → "deleted with your account, or 1 year after they are resolved / closed" (Q6). (3) New §5 row: page reports kept 1 year after closing; the host is never told who reported. (4) Taking back a child's details deletes name, attendance and notices at once; the host keeps fee amounts and paid dates as "Removed student". (5) Account deletion: 7-day wait, then deleted; admin log keeps ids only; encrypted backups roll off in 30 days; the same number later = a new account. (6) Child-safety report pauses a page at once; first reply within 6 hours.

**Previous segment:** **S-RLS · RLS clean-up + 2 CI fixes**: started 19 Dec 2026 (brief "S-RLS", FINAL 19 Dec 2026). Aditya: **"Go with defaults"** for Q1–Q5 (Q1 merge the 11 policy pairs, drop + create in one step, only after the equivalence test passes on `main`'s policies · Q2 tighten-only fixes here, anything a person would see → Aditya then S12 · Q3 Mailpit off for the database-only job, port 54334 for phone tests · Q4 midnight guard right before Playwright + "crossed midnight" message · Q5 index items after launch). Branch `claude/brave-pascal-bc9dj6` (this cloud session can push only there, as in V2a / V2b).
**Step 0 · PR #28 (V2b) merged to `main` 19 Dec 2026 (00:14 IST) as merge commit `5640824`.** Post-merge `main`: **CI green** (full suite, all 6 parts + "Merge gate"), **Database migrations green**, nightly **Database backup green**. The three V2b watch tests passed in that run: s13a "one meaning of Unpaid" (`@critical`), s11b "no-go words", phone-fees U3 / F11. Rule 14: nothing to fix except the S10-1 test bug (Part 0).
**Built (19 Dec 2026):** Part 0: `s10-trials.spec.ts` S10-1 accepts whole-hour times ("Sat 8 PM"; checked by forcing a batch to start on the hour, both phones). Part 1: `docs/RLS-AUDIT.md`: **0 FIX**, 9 ACCEPTED with reasons (49 tables, 22 server-only, 14 logged-out + 215 signed-in definer functions, grants). Part 2: pgTAP `rls_merge_equivalence` (7 people × 11 tables, 74 checks) committed first, green on the old policies; migration `20261227100000_rls_merge_policies` (one `DO` statement) merges the 11 pairs; same test green unchanged after; "multiple permissive policies" = **0**. Part 3: nothing to fix. Part 4: **the port that actually clashed was the database port 54322** (17 Dec, `main` run 50084793894, phone part 4: "failed to bind host port 0.0.0.0:54322", still held 6 s later at the retry), not Mailpit's 54324. Mailpit moved to **54334** (`supabase/config.toml`, tests read `MAILPIT_URL`, default 54334); "Lint · typecheck · unit · database rules" starts without Mailpit (`scripts/ci-supabase.sh mailpit`); `supabase-start-clean.sh` checks 54321 / 54322 / 25322 (+ 54334 when Mailpit runs), prints what holds a busy port (`ss -ltnp` + the container) and waits up to 30 s for ports before the retry. Part 5: midnight guard `scripts/ist-midnight-guard.sh` runs in each phone-test part right before Playwright (removed from "What changed?", whose limit drops 30 → 10 min); phone-test job limit 20 → 46 min (20 + the 25.5-min maximum wait); the Playwright step keeps its 15-min limit (and Playwright's 14-min global timeout), so a stuck test still stops inside 20 min. The 18 date-sensitive spec files add `test.afterEach(crossedMidnightCheck)`: a failure after India's date changed since set-up gets a second error "crossed midnight in India: re-run" (not a skip); unit test `src/test/midnight.test.ts` (4) shows it with a faked clock. `scripts/e2e-local.sh` had no guard of its own: unchanged.
**Decisions not in the brief:** Playwright step limit stays 15 min (the brief's "20-minute step" would loosen today's limit; 15 is inside the 20-min rule). The merge migration is one `DO` block, so it is atomic whatever transaction the migration runner uses. In the equivalence test the "owner-only drop" case is an ended drop (only one open drop per kitchen is allowed). Logged-out read rules on `catalog_item` / `menu_item` / `menu_drop` kept although the app never reads those tables directly (brief: keep anon exactly as today).
**Checks (local, fresh database):** lint ✓ · typecheck ✓ · unit 568 ✓ · pgTAP 38 files / 1,742 ✓ (incl. `rls_merge_equivalence` 74, also shown to fail when a rule is removed) · **all `@critical` on both phones: 283 passed, 0 failed, 7 skipped (passkeys flag off)**, email-code sign-in green on the new Mailpit port · S10 file 26/26 with a whole-hour batch. Page sizes (no app code changed): Mark attendance 161.3 KB (V2b 165,097 B ≈ 161.2 KB), host Today 163.9 KB, largest 168.4 KB (≤ 170); no new on-tap chunk. Phone checks: `docs/PHONE-TESTS.md` › W20. Handoff: `docs/handoff-S-RLS-2026-12-19.md`.

**Previous segment:** **V2b · Visual polish, run 2 of 2** (host screens): started 18 Dec 2026 (brief "V2b · Visual polish, run 2 of 2", FINAL 18 Dec 2026). Aditya: **"Go with defaults"** for Q1–Q5 and the V2b delta (Q1 "Unpaid" = what Payments lists, last 30 days, everywhere it shows now · Q2 add the `text-body-strong` rule · Q3 tiffin days = Chip look on the same checkboxes · Q4 Mark attendance counts in Baloo only if +0 B JS · Q5 every host screen, English + Hindi + Bigger text). Branch `claude/loving-thompson-4ztwq1` (this cloud session can push only there, as in V2a).
**Step 0 · PR #27 (V2a) merged to `main` 18 Dec 2026 (18:13 IST) as merge commit `178211b`.** Post-merge `main`: **CI #351 green** (full suite in 6 parts + "Merge gate") and **Database migrations #256 green**. The two V2a watch items passed in that run: the tiffin `@critical` (iPhone 13) and S9c-5 (both phones). Nothing to fix under rule 14.
**Built (18 Dec 2026), one PR from `claude/loving-thompson-4ztwq1` with auto-merge:** look and feel of the host screens per `docs/plans/V2-polish.md` › "V2b as built". `text-body-strong` now has its CSS rule (16/24/600; Hindi line height 1.7), so ~98 places are semi-bold as meant (resident screens too, "Now bold" strip in the shots INDEX). Host hand-made chips → Chip look (When, Host states, Message, Add students, Student sheet, Time change, Batch form, Trial setting, food order day pills, Extra class) with a 160 ms check pop (`.chip-pop`, transform/opacity). Tiffin plan days = Chip look on the same checkboxes (≥ 44 px label). Catalogue empty states in the Services / Made tint. Numbers in Baloo (`.num-value`): Food / Service / Made Today tile notes, batch fee, order and job totals, menu / catalogue / drop prices, Fees amounts. Fees "Marked paid" tick springs only right after the tap. Your page "working" line no longer leaves the count alone on a line (`text-balance`). **"Unpaid" = one rule (Q1):** what Payments lists (not marked paid, last 30 days incl. pre-orders, + tiffin dues on food pages); How it's going's card reads the same rows, labelled "last 30 days · N on Payments"; the monthly summary keeps the month. No database change, no new SQL.
**Decisions not in the brief:** Mark attendance counts stay in Mukta (semi-bold now): they are one sentence inside the client sheet, so Baloo numbers would add JavaScript (Q4 condition). No tick on "Your page is live" (it shows on every visit; Publish already pops). Attendance date picker and Poster language switch stay solid brand (they are a current-value switch, not a choice chip). `text-h3` (used once on Fees, no rule) → `text-h2` with `.num-value`. `font-mono` has no rule but is admin-only (3 places): left for the admin pass. ui-audit tap-target check now measures the label around a hidden checkbox. Test fix (not a skip): `s11b-services` "no-go words" `@critical` typed into the bio box before it had started; flaked 3 in 4 when run with the new Unpaid test, now waits with `untilLive` (3/3 iPhone, Pixel 5 ✓).
**Tests changed:** `phone-fees` U3 + F11 (amount selector `span.font-display` → `span.num-value`); `s11b-services` no-go bio step (`untilLive`); new `s13a-helpers` "V2b · one meaning of 'Unpaid'" `@critical` (Payments 3 rows = Today "3 not paid" = How it's going ₹600 · 3); new unit test `cards.test.ts` (`withPaymentsUnpaid`). `messages/en.baseline.json` regenerated for the `<num>` markup on 4 tile notes (same words).
**Checks (local):** lint ✓ · typecheck ✓ · unit 564 ✓ · `@critical` both phones (fresh database, `PASSKEYS=on`) all pass after the 2 selector fixes (7 skipped flag-off) · touched specs on WebKit 107 + the 3 food / services / helpers files in full 30/30 (also Pixel 5 30/30) · after shots 53 host screens × 3 (320 px, Hindi, Bigger text): 0 overflow, 0 errors, axe = the 2 known findings. **Page sizes (gzip bytes, `178211b` → V2b, same machine):** Mark attendance 165,132 → 165,097 (−35, +0 JS); host Today 164,147 → 164,155 (+8, identical modules, chunk-hash noise); Fees 165,086 → 165,105; largest `/activities/[enrollment]` 172,440 B = 168.4 KB (≤ 170); no new on-tap chunk. Handoff: `docs/handoff-V2b-2026-12-18.md`.

**Previous segment:** **V2a · Visual polish, run 1 of 2** (shared pieces + resident and entry screens): started 18 Dec 2026 (brief "V2a · Visual polish, run 1 of 2", FINAL 18 Dec 2026; Aditya's Q1–Q5 decided in the brief: two runs, auto-merge on green, ₹0 / no Mobbin, empty states = lucide icon in a category-tint circle, Home stagger only if Home stays ≤ 170 KB). Plan: `docs/plans/V2-polish.md` (extended in Part 1, waits for Aditya's "go" before any building).
**Part 0 · PR #26 (S13a) merged to `main` 18 Dec 2026 (09:01 IST) as merge commit `5282829`.** Full suite on `main` (CI run 50217841158) red in parts 3 and 6; "Merge gate" on `main` red because one failure is `@critical`. Rule 14:
1. `s11a-f-extras.spec.ts:209` **S11a-F tiffin roster** `@critical`, iPhone 13 ("Clicking the checkbox did not change its state"): **the app, not the test.** The tap was never "too early" (a probe with the page's scripts held back 2.5 s kept the tick). Cause: tapping a checkbox focuses it; the host bar's keyboard check saw "not a text field" and brought the bar back **at once** (the 0.3 s grace only covered leaving a field). The bar slid in under the finger within ~50 ms, so the finger lifted on the bar and the tick was lost. On the Tiffin form the day boxes sit right where the bar comes back after typing the plan name. Same risk on any host form for a real finger. Fix (`HostNavLinks.tsx`): after typing, the bar comes back 0.3 s after the finger lifts, never while it's down. Probe: 50 ms and 600 ms taps both tick on WebKit and Pixel 5 (before: both lost). Cost +73 bytes gz on every host screen (Mark attendance 165,016 → 165,089 B, shown as 161.1 → 161.2 KB).
2. `s9c-profile.spec.ts:54` **S9c-5 Profile order**, both phones (`toBeLessThanOrEqual`): **the test.** S13a's "How it's going + Tips" card (hosts with a page, under the page card) is the order S13a meant (Q2); the order check passed, only the "≤ 1.6 screens at 320 px" length check broke (1058 px vs 909). The test now lists `more-helpers` in the order and leaves that card's height out of the length budget (the rest of Profile didn't grow). PRODUCT.md › `/profile` row now spells out the order.
3. "Merge gate" (`@critical`, both phones, fresh local database): **281 passed, 7 skipped (flag-off), 0 failed** → it would pass. Touched specs (s11a-f-extras, s9c-profile, host-bar, s10d-host-home) 73/73 on both phones. Unit 563 ✓, lint ✓, typecheck ✓.

**Built (18 Dec 2026), Aditya "Go with defaults" (PR from `claude/happy-cray-xv4qxi`, +73 B on Mark attendance accepted, unread dot = brand violet):** shared pieces + resident and entry screens per `docs/plans/V2-polish.md`. CSS utilities `.num-value`, `.stagger-in`, `.tick-in`, `.swap-in`, `.dot-grow`, `.empty-cat-*` (reduced motion = 160 ms fade). Card price / "Free", class-page batch fee and "Came to 15 of 17" in Baloo; status text → `success-ink` / `warn-ink` in ~30 places (host screens included); time-changed chips + photo "pending" → warn (not Food tint); unread dot + bell → brand; trial / leave / absence chips → Chip look; Home chips in category colours; `/p` category line in category ink + "No photo yet" hero on the category tint; food host empty states Food tint; host onboarding uses the category icon set; tiffin invite Food tint; ideas rows with type icon; first-6 feed stagger; trial-sent tick spring; Sent ↔ Undo fade; welcome dots scaleX. No database change, no flow / copy change.
**Decisions not in the brief:** the `/p` gallery has a "1 / 6" counter, not dots, so the "gallery dots" item became the welcome dots; welcome card tints already existed; tiffin roster days are native checkboxes (left for V2b); no tick spring on fees "Paid" (it shows on every page load, so it would be decoration). `text-body-strong` is used ~98 times but no CSS defines it (only `tokens.ts`): out of scope, listed for V2b.
**Checks (local):** lint ✓ · typecheck ✓ · unit 563 ✓ · after shots 69 screens × 3 (320 px, Hindi, Bigger text): 0 overflow, 0 sideways scroll; axe findings unchanged from before (home quick filters `aria-allowed-attr`, Mark attendance `label-content-name-mismatch`, both pre-existing). **Page sizes (gzip bytes / KB):** Mark attendance 165,089 B (= Part 0, V2a +0 B; `main` 165,016); host Today 164,149 (= Part 0); `/` 160.8; `/activities/[enrollment]` 168.4 (largest, ≤ 170); `/p/…` 158.9; on-tap chunks > 30 KB: only the same Sentry / PostHog idle chunks. Shots + `INDEX.md`: `docs/plans/v2-shots/`.

**Previous segment:** **S13a · Host helpers**: started 17 Dec 2026 on branch `seg/s13a` (brief as pasted; Aditya "Defaults go" for Q1–Q5: no AI for the monthly summary · "How it's going" on Your page + a row in More, host home keeps 3 tiles · per-type cards as in the brief · no Advanced switch (poster prompts follow the Poster screen) · the session drafts 8 tips, Aditya publishes from admin).
**Part 0 · PR #25 (S11b) merged to `main` 17 Dec 2026 as merge commit `02d142e`.** Full suite on `main` (run 50084793894) red; "Merge gate" on `main` failed with it. Rule 14:
1. `s9-discovery.spec.ts:349` **S9-9b** (both phones, `locator.click: Test ended`): **the test broke, not the app.** It searched "Kurta stitching"; "kurta" and "stitching" map to the tailoring category (`src/lib/discovery/synonyms.ts`), and S11b's test (same database) leaves live "Sunita Tailoring" pages, so the search found them and the "Didn't find it? Tell neighbours" box never showed. Confirmed locally (5 live tailoring pages after the S11b spec). Fix: the test searches "Kite making". S9 file 16/16 on WebKit and Pixel 5.
2. `s11a-food.spec.ts:209` (Part 4 never ran on `main`, port clash): **passes locally on WebKit** (file 12/12). Check it on the next `main` run.
3. "Merge gate" = the `@critical` set: **281 passed, 7 skipped (flag-off), 0 failed** locally on both phones on this branch, so it would pass.

**Built (17 Dec 2026), one PR `seg/s13a` with auto-merge:** migration `20261226100000_s13a_host_helpers` (additive: `host_insights()` host-only function + `growth_tip` table with 8 drafts). **Same UPI chip** on Fees / food Payments / catalogue Payments ("Use the same as {page}", fills only). **How it's going** `/host/insights` (≤ 4 cards per page type, < 5 → count, empty → "after your first week", summary card 1st–7th with Copy / WhatsApp / Excel, one tip) from a card on Your page (live pages) + a row in More. **Tips** `/host/tips` + `/admin/tips` (publish / edit, audit-logged). **Help me set a price** sheet (batch fee, menu item, catalogue item; on tap). **Create with AI** prompts on the Poster screen (tower, never flat; copy only).
**Checks (local):** lint ✓ · typecheck ✓ · unit 563 ✓ · pgTAP fresh DB 37 files / 1,668 ✓ (`s13a_host_helpers` 63) · e2e `s13a-helpers` 7 × 2 phones ✓ · all `@critical` both phones 281 ✓ / 7 skipped · touched specs on WebKit (fees, phone-fees, poster, host-page, s10d-host-home, host-bar, class-times, phone-class-times, admin, s9-ideas, s11a-f-extras, phone-layout, s9-discovery, s11a-food, s11b-services) ✓. Two one-off local failures, both passed on rerun, neither touches S13a: S9-18 (WebKit "internal error" loading the home page) and S11b request test (a whole-table row count changed between two reads). Watch both on `main`.
**Page sizes (gzip KB, same machine, `main` 02d142e → `seg/s13a`):** max 168.8 → 168.2; Mark attendance 161.7 → 161.2; host Today 160.8 → 160.2; `/host` 164.4 → 163.8; `/profile` 163.6 → 163.0; menu item + catalogue item 155.3 → 157.0 (price link); new `/host/insights` 156.3, `/host/tips` 154.8, `/admin/tips` 154.6. Price sheet on tap 3.4 KB (+ shared sheet chunk 9.5 KB if not loaded yet). Screenshots 320 px / Hindi / Bigger text: `docs/plans/s13a-shots/`.
**Local setup note:** WebKit needed `playwright install webkit` (download falls back to an allowed host) + `playwright install-deps webkit` (apt).

**Previous segment:** **S11b · Services + made-at-home**: started 17 Dec 2026 on branch `seg/s11b` (brief as pasted; Q1–Q4 decided in the brief; Aditya "Defaults go" for Qa–Qg: photo = pick one of the page's approved photos · one `catalog_item` table (kind service | made) + one shared job log separate from food · stock goes down only when the host logs, restored on delete, over-stock refused · already-live pages with no items stay live ("Ask {host} on WhatsApp") · privacy line without re-consent · made-at-home refuses food words ("Food goes on a food page") · no-go list, whole words only, service + made pages only, checked on save).
**Part 0 · PR #24 (S11a Part F) merged to `main` 16 Dec 2026 as merge commit `2a261bf`.** Full suite on `main` (run 49919453868) **red in 2 tests, iPhone 13 only**; "Merge gate" on `main` failed with them. Both reproduced locally on WebKit (both pass locally, 3 of 3). Both causes were the **tests**, not the app; fixed without skips:
1. `admin.spec.ts:216` S3a 30-day expiry job (`@critical`): "socket hang up" on the third call to the cron route. The first two calls left a kept-alive connection in the test's pool; the sign-up in between takes longer than the server's 5 s keep-alive, and on the busy CI machine the third call went out on that connection just as the server closed it. Fix: every call in that test says "Connection: close", so each one opens a fresh connection (as Vercel's daily cron does).
2. `s11a-food.spec.ts:209` food Today (log 3 orders → … → Payments): ran out of its 30 s on CI with no request left open (15 page loads + 3 saves; 8.7 s locally). Fix: that one test asks for 60 s (S-INFRA allows a long test to ask). Not proven beyond doubt (the CI trace can't be downloaded from this session), so watch it on `main`.
**Branch `claude/festive-babbage-3891il`:** no longer on GitHub (17 Dec 2026). Nothing to delete.

**Built (17 Dec 2026), one PR `seg/s11b` with auto-merge:** Part 1 Privacy "Alerts" paragraph lists the alerts the code sends (+ one job-log line; `pilot-1` kept, lawyer items 26–27). Parts 2–5: migration `20261225100000_s11b_services` (additive): `catalog_item` (kind service | made; made = N in stock or made to order · ready in N days; one already-reviewed page photo), `business.serves_at`, `business.away_until`, `catalog_job` + `_line`, no-go + food-word guards (server; hint `nogo` / `made_food`, shown as a sentence in item form, bio and onboarding), publish gate (≥ 1 item on), 180-day purge in the nightly route. Screens: `/host/catalog` (list, Where, Away row), `/item`, `/away`, `/jobs`, `/jobs/new`, `/payments`, `/share`, Excel `POST /host/catalog/jobs/export`; Today for service / made pages = Log jobs / orders · Payments · Share my page (`CatalogToday`); public page catalogue + Where chips (tower only) + Away banner + "Ask {host} on WhatsApp" + Request / Order on WhatsApp sheet (own chunk, 5.0 KB, nothing stored). Your page: items row, Away row, checklist row; Publish lists "Add at least one service / item".
**Checks (local):** lint, typecheck, unit 537 ✓; pgTAP 36 files / 1605 ✓ (fresh DB, `s11b_services` 80); e2e `s11b-services` 10/10 on iPhone 13 and Pixel 5; all `@critical` on both phones 273 passed, 7 skipped, 0 failed; touched specs (food, food extras, legal, onboarding, host-page, admin) 67 passed on WebKit. Screenshots at 320 px / Hindi / Bigger text: `docs/plans/s11b-shots/`.
**Page sizes:** every route ≤ 170 KB (largest `/activities/[enrollment]` 168.2). Mark attendance 161.7 → 161.2, host Today 160.8 → 160.2 (class + food Today share the route), `/p/…` 159.5 → 159.1, `/onboarding/host` 163.9 → 164.4 (no-go words list), new `/host/catalog/*` 154.7–159.6. On-tap request sheet 5.0 KB.
**Production (read-only, 17 Dec):** 1 live service page and 1 service draft; 0 made-at-home. The live one has no items (the table is new) → it stays live and shows "Ask {host} on WhatsApp".

**Previous segment:** **S11a Part F · Food extras (tiffin, follow a kitchen, festive/weekly drops)**: started 16 Dec 2026 on branch `seg/s11a-f` (brief `prompts/S11a-F-food-extras.md` as pasted; Aditya: "Defaults go" for Q1–Q7: follow alerts only on a drop or "Tell followers", ≤ 1 per kitchen per follower per day; tiffin dues one manual row per subscriber per month at the plan price, amount editable; drops = small `menu_drop` table + `menu_item.drop_id`; last item off → "Menu coming soon", page stays live; privacy lines without re-consent; Tiffin + drops on Your page; after "order by" only the resident's button closes. Build order 0 → 1 → Follow + drops → tiffin).
**Part 0 · PR #23 (S11a A–E) merged to `main` 16 Dec 2026 15:42 UTC as merge commit `cf55b22`.** Post-merge: Database migrations ✓ (run 49836331650). Full suite CI run 49836331345 **red in 1 test of ~725**: part 6, Pixel 5, `s9-discovery.spec.ts` S9-5 (a Learn & Play bucket chip's own link showed no card). Cause: a race between test files, not the app: the test read the bucket chips on one page load and opened each bucket on a second load, while S10d's setup (same shard, other worker) made its Chess page live and then changed it. The app builds a chip and its list from the same data in one load. Fix (test only, no skip): each load is checked against itself (chip there ⇔ list has a card). `claude/festive-babbage-3891il`: re-checked, only `9c37563`, already in `main` (`git cherry` "-"); delete refused again (HTTP 403 through this session's proxy): **Aditya deletes it on GitHub.**

**Built (16 Dec 2026), PR 2 open with auto-merge (all of Part F):** empty-menu publish block (checklist row "Add at least one menu item" + `business_publish()`; a live page whose last item is switched off stays live and shows "Menu coming soon"). **Follow a kitchen** (Follow / Unfollow on a live food page, signed-in only; Profile › Kitchens you follow; seller sees "N neighbours follow", never who; alert ≤ 1 per kitchen per follower per day via the S8 `push_log`, only with alerts on). **Festive / weekly menu** (Your page › Festive or weekly menu: name, order by date + time, ends date, items → Save (draft, hidden) → Publish (on + follow alert) → End now; "· order by …" on the page, "Orders closed" after, nightly switch-off after the end date). **Tiffin roster** (Your page › Tiffin roster: plans, subscribers with seller-only flat, one-time invite link `/tiffin/<link>`, skips / pauses from the subscriber in My activities with "Also tell on WhatsApp" or added by the seller; "Tiffin · plan N" on the prep list; Tiffin dues in Payments with Paid UPI / cash / other). **Database:** 1 migration, additive only, `20261224100000_s11a_f_food_extras.sql` (6 new tables: `menu_drop`, `kitchen_follow`, `tiffin_plan`, `tiffin_subscriber`, `tiffin_due`, `tiffin_notice`; new nullable `menu_item.drop_id`; changed functions keep their signatures). Fresh local database: reset ✓, pgTAP 1525/1525 (new `s11a_f_food_extras` 99). e2e `s11a-f-extras.spec.ts` 13 tests × 2 phones ✓ (`@critical`). Privacy: two lines (tiffin roster, follows), `pilot-1` kept, lawyer item 25. Page sizes: max 168.2 KB (/activities/[enrollment]); Mark attendance 161.7 → 161.1; class Today 160.8 → 160.2; /activities 165.8 → 166.2; new /host/food/drop 154.7, /host/food/tiffin 156.3, /tiffin/[token] 152.2; no new on-tap chunk. Phone checks: `docs/PHONE-TESTS.md` › **W15** M8–M10. Handoff: `docs/handoff-S11a-F-2026-12-16.md`.

**Previous segment (PR 1 of S11a, merged as PR #23):** **S11a · Food bridge**: started 16 Dec 2026 on branch `seg/s11a` (plan `docs/plans/S11a-food.md`; Aditya: "Defaults Q1–Q6a, go. Merge A–E as its own PR, then build Part F as a second PR"). PR 1 = Part 0 + A–E; Part F (tiffin, follow a kitchen, drops) = PR 2, in a new session after PR 1 merges.
**Built (16 Dec 2026), PR 1 open with auto-merge (Part 0 + A–E):** food menu (Veg / Contains egg, allergens required or "None of these", keeps / made fresh, max a day → "N left" / "Sold out", on/off; meat, fish and baby food refused by the database, one word list); FSSAI guide (6 steps, FoSCoS link) + 14-digit number → "being checked" → admin FSSAI queue (Approve / Reject with reason, audit_log) → chip "FSSAI reg. no. on file" + number; Food Seller Declaration `food-1` (6 ticks, logged with version and time; lawyer-pending); publish gate in SQL (checked number + current declaration); Food Today tiles **Log orders · Payments · Message** (class Today unchanged); order log (≤ 3 taps) → prep list → Ready / Collected / Paid (UPI / cash / other) → Payments (unpaid, 30 days, UPI ask) → Excel; resident **Order on WhatsApp** (items, total, pickup, tower + flat; nothing stored), Custom order, Order again (this phone only); orders deleted 180 days after pickup (nightly job); privacy page lines (pilot-1 kept, no re-consent, Q5). **Database:** 2 migrations — `20261223100000_s11a_food.sql` (additive: 5 tables, functions, RLS) and `20261223110000_s11a_live_food.sql` (the approved `live_has_basics` drop + re-add). Both tested on a fresh local database. pgTAP `s11a_food` 76. **Part F (tiffin, follow a kitchen, drops) = PR 2, next session** (Aditya: "Merge A–E as its own PR, then build Part F as a second PR"). Handoff: `docs/handoff-S11a-2026-12-16.md`. Phone checks: `docs/PHONE-TESTS.md` › **W15**.
**S11a checks (16 Dec 2026):** lint ✓ · typecheck ✓ · unit 532 ✓ · pgTAP 1426 in 34 files ✓ (fresh database) · `@critical` iPhone 13 (WebKit) 113 + 6 skipped (flag-off) after one stale-local-data failure explained below · `@critical` Pixel 5 122/122 · touched specs on WebKit (s11a-food incl. 320 px / Hindi / Bigger text fit test, signin, host-page, pages, s10d-host-home, host-bar, legal, concierge, phone-resident, s10c-fixes, admin) all pass. Two fixes found on the way: (1) the nightly job test failed locally because an early draft of the food test left 2 photos "live but not moved"; the current test sets them up correctly; (2) the flat example in the order sheet hint was flat-shaped ("B2-102"), which the guest-privacy test rightly refuses in any page sent to a guest; now "tower B14, flat 1203". **Page sizes (gzip KB, same machine, `main` 5c36ac7 → `seg/s11a`):** no route grew; every route −0.4 … −0.6 (build noise, same on all). Mark attendance 161.7 → 161.1 · host Today 160.8 → 160.2 · listing page 159.3 → 158.9 · `/host` 164.3 → 163.8 · `/host/publish` 163.1 → 162.5. New: food menu / item / FSSAI / declaration / new order 154.7 · orders, message 156.3 · payments 159.5 · `/admin/fssai` 155.6. On-tap: the Order sheet loads on press (lazy); chunks over 30 KB are only the same Sentry/PostHog idle chunks as before. Screenshots: `docs/plans/s11a-shots/` (Pixel 5, 320 px, Hindi, Bigger text).
**Part 0 · `main` after S10e (rule 14):** the full suite on `5c36ac7` (run 49756751976) was **red in all 6 parts, 3 distinct tests, each on both phones**; Database migrations, backup and unit checks ✓. Fixed in S11a's first commit, no skips:
1. `host-page.spec.ts` (S4 logged-out page) and 2. `phone-resident.spec.ts` (U10 L7 R9): still expected the old Hindi "Sign in करके"; S10e's Hindi pass made it "साइन इन करके …". Test wording only.
3. `s10c-fixes.spec.ts` S10c-11 (Hindi + Bigger text at 320 px): the test's pointer rested on the Undo message, Sonner pauses a toast while hovered, and at Bigger text that message plus the pinned bars (~265 px) covered the "Not marked" chip, so the click retried until the 180 s limit. Reproduced locally on WebKit (2 of 4 runs); the test now moves the pointer off and scrolls the chip to the middle first, as a person would. Passed in 3 runs since. The app already leaves room below the list (S10e CSS), so nothing changed in the app.
**Known flakes: 0 of 2** (checked in the code: no CI-only skip exists; the S9d-2 / S9c-5 list further down is S10d history, lifted in S-INFRA). S10e-3 (the watch item) passed on `main`.
**Branches:** `claude/festive-babbage-3891il` held only the S10e plan commit (`9c37563`), already in `main` as the same patch (`git cherry`): safe to delete. **Not deleted:** this session's GitHub access refuses branch deletes (HTTP 403, same as S-INFRA); Aditya deletes it on GitHub (Branches → bin icon). Other stale branches, listed only (not this segment's call): `claude/determined-cerf-ftjei2`, `claude/ecstatic-archimedes-95r5q9`, `claude/funny-hamilton-jlcle8` (keep: pre-restart history), `claude/pensive-lamport-obglox`, `claude/youthful-allen-axlvkr`, `fix/e2e-tag-consonants`, `fix/x9-discard-confirm`.
**Local test setup note (cloud sessions):** Docker Hub / AWS image pulls are blocked here; `SUPABASE_INTERNAL_IMAGE_REGISTRY=ghcr.io` with Supabase CLI 3.2.0 (same as CI) starts the local stack.

**Previous segment:** **S10e · Resident pass + loose ends**: **merged to `main` as PR #22 (`5c36ac7`, 16 Dec 2026)**; started 16 Dec 2026 on branch `seg/s10e` (plan `docs/plans/S10e-resident-pass.md`; Aditya: "Defaults Q1–Q5 OK, seg/s10e, plan approved. One condition: before building Absent-on-card, confirm the server refuses a notice on a cancelled day. If it doesn't, add an additive check (server-side, with a test) and hide the button on cancelled days. Undo stays on the card. Alerts row stays in Settings"). In progress. **Built (16 Dec 2026), PR open with auto-merge:** Absent today + Undo on the My activities card (2 taps; hidden on cancelled days, the server already refuses them, pgTAP s8b); WhatsApp {host} on the class page; 8 s "Taking longer than usual · Try again" on loading screens (CSS only) and resident actions (never re-sends); Undo toast room on Mark attendance (CSS, +0 KB); one alerts row in Settings (Stop all alerts under More; UI only); Hindi leftovers in Devanagari; iPhone Safari Home Screen hint on invite + class links; DESIGN.md › how speed is measured; V2 polish plan (`docs/plans/V2-polish.md`, build after S13a); CLAUDE.md rules 14–17. **No database change.** Page sizes: every route ≤ 170 KB (max /activities/[enrollment] 168.2); Mark attendance 161.6 → 161.1 KB; /activities 161.6 → 165.2; on-tap chunks ≤ 30 KB. Phone checks: `docs/PHONE-TESTS.md` › **W14** (W13 was already S10d's). Handoff: `docs/handoff-S10e-2026-12-16.md`.
**Open after S10e:** (1) on-tap screens not timed locally on throttled Pixel 5 this segment; (2) `break-ui` / `animation-performance` skills not run separately (no new animation; covered by the 320 px / Hindi / Bigger text check S10e-7); (3) S10e-3 (non-critical) once failed locally on WebKit when /activities took > 10 s to start under load: watch it on `main`.

**Before S10e:** **S-INFRA · Faster CI, preview database, repo rules**: merged to `main` as PR #18 (`f518069`), #19 (`f5e753b`, backup ports + After merge fix), #20 (`c7417ff`, 6-part full suite + test-window cleanup) and #21 (`8944bda`, handoff file `docs/handoff-S-INFRA-2026-12-16.md`). **`main` green after #20**: full suite in 6 parts (~7.5 min, run 49725144317), Database migrations ✓; #21 CI ✓ (docs only). Known flakes: **0 of 2**. Nothing red on `main` at the start of S10e, so no fixes under rule 14.

**Before S-INFRA:** **S10d · Host home "two taps" + Advanced switch + age ranges**: PR #17, **merged to `main` 15 Dec 2026 as merge commit `418ca9b`**; post-merge `main` CI + Database migrations green; Vercel Production deployed it. All 3 migrations were already in the shared database. Part 0 of S-INFRA: the local "iPhone 13" now runs on WebKit; full suite clean on both phones before the push.

**Before S10d:** **S10c · Fixes from Aditya's 13 Dec phone test**: built 13 Dec 2026 on branch `seg/s10c` (plan `docs/plans/S10c-fixes.md`; Aditya: "Defaults for Q1–Q5. Part F last, as its own commit. Database changes must be additive only … If Part F needs anything else, stop and move it to S10d."; retest: "alert FAIL"). Three additive migrations, each tested on a fresh local database before its push, already applied to the shared database by the `seg/s10c` pushes. **Part F (age range) moved to S10d.** Merge on green (Aditya's prompt). Known flakes: none. Phone steps S10c-M1 … M5 in `docs/PHONE-TESTS.md` › W12. **Merged to `main` 14 Dec 2026 (02:00 IST) as merge commit `5d2ae47` (PR #15); post-merge `main` CI + Database migrations green; Vercel Production `dpl_Eg2tq9knh2m5gSw3h9EMCZjCA1v1` Ready on aangan-haat.vercel.app.** Next: S10d · start only when Aditya asks.

**Before S10c:** **S10b · Extra class today (one date) + v1 roster functions retired**: built 13 Dec 2026 on branch `seg/s10b` (plan `docs/plans/S10b-extra-class.md`; Aditya: "Defaults for Q1, Q2, Q4, Q5", Q3 changed: everyone in the batch is expected, but an extra-class date never sends the S8 absent alert). Migrations tested on a fresh local database before any push; all three already applied to the shared database by the `seg/s10b` pushes. **Merged to `main`** as merge commit `e4a8930` (13 Dec 2026, PR #14): PR CI green first time (full suite, both phones), Database migrations ✓, post-merge `main` checks ✓ (CI + Database migrations), Vercel Production deployed it (`dpl_ExVt6M6f4n42KfLsPhC41Bgeppxz`, READY). Known flakes: none. Phone steps S10b-M1 … M4 in `docs/PHONE-TESTS.md` › W11. Next: S11 · start only when Aditya asks.

**Before S10b:** **S10 · Free trials + parental consent**: merged to `main` as merge commit `e76f320` (13 Dec 2026, PR #13); Vercel Production deployed it (confirmed again before the S10b revoke: deployment on `a9ea890`, READY). Phone steps S10-M1 … M5 in `docs/PHONE-TESTS.md` › W10.

**Before S10:** **S9d · Bundle diet** — built to Aditya's custom plan (12 Dec 2026, branch `seg/s9d`, PR #11): PostHog slim build, lighter offline page, preload on intent (sheets + Undo bar), Speed Insights on every screen; i18n precompile skipped. **Merged to `main`** as merge commit `fb97acc` (12 Dec 2026); Vercel Production deployed it; post-merge checks green except "Backup path (local database)", a runner port clash (55322 already in use) before the backup test ran, not code: re-run it from the Actions run 49035973275 (this session's token can't re-run jobs). Budget rule (Q1) adopted 13 Dec. **Known flakes:** none (0 of 2). PR 12 failed once on iPhone 13: S9-10 read the page while the WhatsApp tap was navigating away; the test now reads the event page before the tap (`a99f88f`), a test-only fix, not a skip. Phone steps S9d-M1 … M4 in `docs/PHONE-TESTS.md` › W9, after S10 with the retests. Next: S10 · start only when Aditya asks.

**Before S9d:** **S9c · UX simplify** (remove, merge, move, reorder, re-word; no new features, no redesign, no migration) — **merged to `main`** as PR #9, merge commit `257d797`, 12 Dec 2026 ~22:40 IST (Aditya: "Yes, accept the 16 bytes, merge when green"); PR CI green on run 6 (full suite, both phones), Database migrations ✓ (none), post-merge `main` checks ✓, Vercel Production deployed it. Next: S10 · start only when Aditya asks; Aditya enables Speed Insights in the Vercel dashboard. Phone steps S9c-M1 … M5 in `docs/PHONE-TESTS.md` › W8, after S10 with the retests. Before S9c: **S9b · Speed + mode switch** — **merged to `main`** as PR #8, merge commit `e092e86`, 12 Dec 2026 ~18:50 IST (Aditya: "merge when green"); CI ✓, Database migrations ✓ (none in S9b), Vercel Production deployed it (demand-box line live; tracer absent). Next: S10 · start only when Aditya asks. Phone steps S9b-M1 … M5 in `docs/PHONE-TESTS.md` › W7. Before S9b: **S9 merged to `main`** as PR #7, merge commit `8735654`, 12 Dec 2026 ~15:50 IST; CI ✓, Database migrations ✓, Production deployed it. Phone steps S9-M1 … M4 deferred to after S10, with the retests.

**Before S9:** **S8 merged to `main` on 11 Dec 2026** (Aditya: "merge only when every check is green, including Database migrations"; phone steps S8-1 … S8-10 deferred to after S10, with the retests). Merging S8 also brings S8's two migrations (20261217100000, 20261217110000, already in the shared database) into `main`, which ends the "Database migrations" failure on `main`. Next: S9 · start only when Aditya asks. Before S8: TEST (phone-test list automated) merged to `main` on 11 Dec 2026 after Aditya's PASS (W1–W4 all passed); merge commit `4df5776`, CI ✓, Vercel Production READY. M2 (real hosts) waits for the deferred retests (now mostly automated: see `docs/PHONE-TESTS.md` › Your walk).



## S-INFRA · Faster CI, preview database, repo rules (15 Dec 2026, branch `seg/s-infra`, PR #18)
**What changed (plain English)**
- **Merge gate = @critical tests only** (sign-in, consent, privacy, RLS/permissions, fees, attendance): 113 tests per phone, iPhone 13 on WebKit + Pixel 5, split into 4 parallel parts inside the official Playwright Docker image. One required check: **"Merge gate"**.
- **Full suite runs after merge on `main`**; a non-critical failure never blocks a merge. Docs-only changes (`docs/**`, `prompts/**`, `*.md`) run no phone tests. Plain branch pushes run no CI; the PR does.
- **Stuck runs stop**: jobs 20 min, tests 15 min, 30 s per test; on failure or cancel the Playwright report, traces, screenshots and videos are uploaded. Every timeout prints the requests still open.
- **CI wall time:** before 14 min at best, usually 20–25 (PR #17); after **~7 min** (PR #18 first run: parts 4–7 min, checks 2 min, no setup step over ~1 min).
- **Speed limits** (ms) are now CI warnings, not failures; real speed = Vercel Speed Insights on Production.
- **Preview database** `aangan-preview`: `seg/**` pushes migrate it (Database migrations workflow), only `main` migrates Production. Seed `supabase/preview-seed.sql`: 4 SAMPLE hosts (A3, B2, B14, A1), one class each. Sleeping preview → the push stops with a "wake it" message. Vercel Preview env → preview project; Production env unchanged. Previews sign in by email code.
- **Proof (15 Dec):** preview run 49577562769 applied all 36 migrations from scratch + seed; Production and backup jobs skipped. Production's list = the same 36, last `20261222120000`, unchanged.
- **After-merge Action** deletes the merged `seg/*` branch; "Run workflow" on it tidies every merged `seg/*` branch (this session cannot delete branches).
- **CLAUDE.md:** Segment rules added; pick-ui-library / review-animations removed (parked for V2). aangan-ui: repo copy is newer (rule 9 "Copy is lean"), nothing to merge in.

**Test-pyramid plan** (`docs/plans/TEST-pyramid.md`): **approved as direction, NOT for now** (Aditya, 15 Dec 2026). Its own segment, after the core V1 segments and before the pre-launch audit. Any part that moves or weakens a privacy, RLS, money, sign-in or consent test waits for Aditya's explicit OK.

**Two red runs fixed after the merge (15 Dec, PR "S-INFRA fix"):**
- *Database backup #4 (nightly, main):* the throwaway restore database couldn't start: port 55322 was already taken on GitHub's machine (it is inside Linux's 32768–60999 range of temporary ports, so a busy runner can grab it; same clash as S9d's backup-path run). Not caused by S-INFRA's secrets or workflows. Fix: the restore database now uses ports 253xx.
- *After merge #1:* GitHub's own "Automatically delete head branches" (now on) had already deleted `seg/s-infra`, so the delete call got "Reference does not exist" and failed. Fix: a branch already gone counts as done, and every merged seg/* PR now also deletes all other merged seg/* branches (no hand-run needed). Old pre-11-Dec branches (S1…S7b, `claude/funny-hamilton-jlcle8`) kept: they hold the only copy of the pre-restart history.

**Post-merge suite red twice on `main` (15 Dec, fixed in PR "S-INFRA CI"):**
- *Part 2 ran out of time:* the full suite in 4 parts hit the 14-min test limit (14 tests not run). The full suite now runs in **6 parts** after a merge; the merge-blocking run stays at 4.
- *S9c-4 (Profile, iPhone only):* the uploaded trace showed Profile still on its loading screen after 5 s. Cause: test windows were never closed, so one iPhone browser had 36 signed-in pages open and WebKit stopped painting in time. Not an app bug (a real phone has one tab). Fix: before a test runs, windows left open by an earlier test file are closed (`tests/e2e/fixtures.ts`). No skip.

**Decisions I made:** `psql` stand-in for the Docker image (`tests/e2e/bin/psql`, dev-only `pg`); one "Merge gate" check instead of listing jobs; the CI waits when within 25 min of IST midnight; @critical tagged per describe block; D3 sign-in speed is now a warning; service workers blocked in tests except 10 specs that need them.

## S10d · Host home "two taps" (14 Dec 2026, branch `seg/s10d`, PR #17)
**Plan + answers:** `docs/plans/S10d-host-home.md` (Q1/Q2/Q4/Q5 defaults; Q3: Advanced hides Discounts, per-class/one-time fee types, Poster only).

**What changed (plain English)**
- **Today › Your classes:** under the 3 tiles (still 3), one card per class from every page, soonest class first, the time leads ("7–8:30 AM · Chess"), page name only for hosts with 2+ pages. Each card: Students · Edit · Extra class. First 5, the rest behind See more. Trials stay on Today until done ("After the class → Enrol / Not this time").
- **Extra class anywhere:** from a class card, from the class page and from Message; any date up to 60 days ahead (was 14). One session per class per day (a second same-day session would need two database rules dropped, so not built).
- **Host bar always visible** (replaces X11), hidden only while the keyboard is open; Save / Mark bars sit above it. Your pages: current page highlighted, smaller cards; "Close this page" also at the foot of Your page (90-day confirm kept). Host + parent: a Host / Parent pill in the top bar.
- **Mark attendance:** children whose parent sent a note show on top (not pre-marked); the button reads "Mark other {n} present". **Parent class page:** attendance grouped by month, older months folded.
- **Advanced features (Profile):** On/Off for Discounts, per-class / one-time fees, Poster. Off for new hosts; On for hosts who already used the tool; Off never deletes data. One-time "Want more tools?" card on Today after 4 weeks + attendance on 8 days; one line at the end of host onboarding.
- **Age range per batch:** "Up to" chips → "Ages 5–10" on cards, class page and Batches; feed filter = any overlap; outside the range the trial still books with "Book anyway?", and the host's request shows "Age group {child} · class is {range}".
- **CI:** every `supabase start` now cleans old containers, checks ports and retries once (`scripts/supabase-start-clean.sh`); the IST-midnight guard extends a test's time limit instead of timing out.

**Migrations (shared DB, additive only):** `20261222100000_s10d_advanced_features.sql` (table `profile_feature` + `features_mine` / `feature_set`), `20261222110000_s10d_age_range.sql` (`batch.age_band_to` + read functions add the key), `20261222120000_s10d_extra_60.sql` (extra class ≤ 60 days). No drop, rename or row rewrite.

**JS (gzip KB, first load; both builds on this machine)**
| Route | Before (`main`) | After |
|---|---|---|
| **Host Today** | 156.8 | **160.1** (limit 162) |
| **Mark attendance** | 161.3 | **161.0** (did not grow) |
| Your page `/host` | 164.0 | 163.7 |
| Batch page | 165.0 | 164.7 |
| Profile | 163.5 | 163.7 |
| Parent class page | 166.1 | 166.7 |
| Trial requests | 158.1 | 158.4 |
Every route ≤ 170.

**Part G (phone alerts):** 1 subscription (Production origin, Apple push, Aditya's iPhone); `push_failed` 1 = the 403 before PR #16; test alert OK after it. No real class alert sent yet: S10d-M6. Two alert switches noted for S10e.

**Tests:** pgTAP 33 / 1350 (new s10d_advanced 23, s10d_age_range 14). Unit 522. e2e `tests/e2e/s10d-host-home.spec.ts` S10d-1 … 10, both phones. Edited tests listed in the plan › (d).

**CI on the PR (honest log):** six full runs. Run 1: 4 failures from S10d's own rules (fixed). Run 2: two iPhone timing races (fixed). Run 3: cut off at 45 min by a slow GitHub runner (system packages 1,190 s vs 34 s). Re-runs: sign-in (passed on a healthy runner) then Profile hung on `networkidle`. Aditya then had every `networkidle` wait replaced by a web-first `settled()` wait, tests only (list in the plan › (d)). Runs 4–5: S2-7 sign-in (a Consent page redirect landing on the next page; fixed by waiting for Home), toast ✕ 43.9998 px (0.01 px rounding allowed), S9c-15 once (not seen again). Run 6: only S9d-2 (635 ms vs 300 on CI WebKit). Run 7: only S9c-5 (Profile never reached "load" on CI WebKit).

**Known flakes (max 2)**
- **S9d-2** · Home: Need help first open < 300 ms. Skipped on CI WebKit only (Aditya, 15 Dec 2026, rule 4); still runs on CI Pixel and every local run. Cause not proven: the shared runner's speed (S9d-4 has missed its bound the same way). To revisit in S-INFRA.
- **S9c-5** · Profile order + layout at 320 px. Skipped on CI WebKit only (Aditya, 15 Dec 2026, rule 4, after run 7); still runs on CI Pixel and every local run. Not a one-off: CI's iPhone failed to finish loading a page 3 times (Profile ×2, attendance in Hindi ×1). May be something in the app that Safari sometimes never finishes loading: **first job for S-INFRA**, with the open-requests printout. The flaky list is now full.

**For S-INFRA / S10e (Aditya, 14–15 Dec)**
- Print the requests still open whenever a test times out (not only in the privacy recorder).
- App-side timeout with a "Try again" message, so a slow server never shows an endless spinner.
- Speed bounds (S9d-2, S9d-4) measured on shared CI machines: decide how to measure them, then lift the S9d-2 skip.
- Cache the CI runner's system packages (one slow day: 1,190 s, run cut off at 45 min).
- Run the iPhone suite on WebKit locally before a push (locally "iPhone 13" runs in Chromium, so WebKit-only races showed up only in CI).

**Decisions I made**
- "Already used" is computed on every read, not backfilled, so a host who first uses a tool before the merge still keeps it.
- Food / service pages keep the Poster link (the Advanced card is for class hosts).
- The host sees the child's age group only when it is outside the class range.
- The extra-class limit was 14 days in the database although my plan said 60; S10d-2 caught it; widened by a new migration (same function signature).
- The discount part stays in the on-tap student sheet chunk; it is hidden, not split out.
- The Advanced features card sits below Need help on Profile (rarely used; keeps Profile short for hosts).


## S10c · Fixes from the 13 Dec phone test (13 Dec 2026, branch `seg/s10c`)
**Plan + answers:** `docs/plans/S10c-fixes.md` (Q1–Q5 defaults; Part F moved to S10d; "alert FAIL").

**What changed (plain English)**
- **Tower:** a host whose flat is confirmed picks "At my home (Tower B2)" or "Clubhouse"; no tower list. The database refuses another tower for them. A page made earlier in the wrong tower shows a card on Your page: "Your page says Tower A3. Your flat is in Tower B2. [Use B2] [It's at the clubhouse]". One tap fixes it (logged, ids only). Hosts not yet confirmed keep the list, with "We'll match this to your flat once it's confirmed."
- **Back arrows:** Message → Class cancelled / Time changed → ← returns to Message (only `from=message` is accepted). A signed-in person on a public class page gets ←: back where they came from, otherwise Today (host view) or Home.
- **Clear a mark:** the row under an Absent child has a 4th chip, "Not marked". A Present child: tap → Absent → Not marked. Clearing never sends an alert; per-class dues follow.
- **Phone alerts:** "Send me a test alert" (this phone only, 5 a day, no names: "Aangan test · Alerts work on this phone"), with the push service's answer shown on the phone if it refuses. If this phone's alerts belong to another account: "This phone's alerts go to another account on it. Turn on to move them here."
- **Mic:** visible "Listening… say what you need. It stops on its own."; tap again stops; a miss says "Didn't catch that. Tap the mic to try again."
- **Small fixes:** "WhatsApp {host}" on the parent's accepted trial (host's number only, as on the class page); Hindi for Profile, Settings, Host states and "1 स्टूडेंट / 2 स्टूडेंट्स" (new keys, nothing overwritten); `/admin/demand` Delete with a reason (fresh code; audit keeps the reason code only); `/admin/audit` filter lists every action, with a unit test that fails when a migration adds one that isn't listed.
- **Domain:** `docs/plans/custom-domain.md` (nothing bought or switched); the address now comes from one config value (`NEXT_PUBLIC_SITE_ORIGIN`, falls back to the Vercel address), so behaviour is unchanged.

**Part G · the 13 Dec alert failure (evidence, read-only queries on the shared database, IST)**
- The only attendance row that day: **Present at 18:24:03** (the day's "present" alert was spent then), changed to Absent at 21:01:44.
- The parent's **alerts choice was off at 18:24** (off since 30 Nov, on at 20:20:33, off again at 21:01:25) and the parent had **no phone subscription** at any check. So at 18:24 there was nowhere to send, yet the once-a-day "present" key was used up: by design only one present alert per child per day, so the retest that evening could never alert.
- The whole database: **0 phone subscriptions now; `push_sent` never counted on any day**: no alert has ever reached a push service. Only `push_enabled` = 6 on 13 Dec. Subscriptions are removed by sign-out (by design), by turning alerts off, and when the push service answers "gone"; refusals were silent.
- **Fixed (proven):** a present alert is only used up when the parent can actually receive it (alerts on + a subscription). **Instrumented (cause of zero deliveries not yet proven):** refusals are counted (`push_failed`, `push_gone`) and sent to Sentry with the push service's status and host (never the address); the test button shows the answer on the phone. Real check: S10c-M2.
- **Note for S10d/S10e:** there are two similar switches (Profile › Your choices "Alerts" consent, and the phone-alerts switch); the 21:01:25 "off" looks like the first one. Worth merging into one (redesign, out of scope here).
- Vercel runtime logs for the retest time were gone (Hobby keeps 1 hour); Vercel runtime errors (24 h): none.

**Mic finding (S10c-M1 confirms on the phone):** likely cause of the iPhone second-use failure: the speech module was loaded with `await import()` *after* the tap, so WebKit may no longer treat `start()` as part of the tap, and the old listener was never ended (`abort`) so the next start failed quietly (the status line was screen-reader only). Fix: the module preloads when the search box gets focus or the mic is pressed; the listener is created and started inside the tap; any earlier one is aborted; states are visible. Playwright's WebKit has no speech recognition, so the e2e uses a mocked recogniser (S10c-7, twice in a row).

**Migrations (shared DB, additive only):** `20261221100000_s10c_tower_lock.sql`, `20261221110000_s10c_push_check.sql`, `20261221120000_s10c_admin_demand.sql` (details in the plan). No drop, rename, NOT NULL or row rewrite. **Window before merge:** the tower rule is live on the shared database, but Production's sign-in still saves a draft's own tower; a *confirmed* host creating another page in a different tower on Production would see the save refused until merge (rare; clubhouse always works).

**JS (gzip KB, first load; both builds on this machine, `node scripts/perf/bundle-report.mjs`)**
| Route | Before (`main`) | After |
|---|---|---|
| **Home `/`** | 160.8 | **160.4** |
| **Host Today** | 156.8 | **156.3** (own code 6.5 → 6.5) |
| **Mark attendance** | 161.2 | **160.7** (own code 10.9 → 10.9) |
| Your page `/host` | 164.0 | 163.4 |
| Public class page | 158.6 | 158.2 |
| Phone alerts `/profile/alerts` | 156.4 | 155.8 |
| Page creation `/onboarding/host` | 163.7 | 163.3 |
| `/admin/demand` | 155.0 | 154.5 |
No route grew; every route ≤ 170. On-tap/idle chunks over 30 KB: the same Sentry/PostHog idle chunks as before (S9d), nothing new. (S10b's recorded 156.3 / 160.6 came from another build environment; the same-machine pair above is the comparison.)

**Tests:** pgTAP 31 files / 1313 (new: s10c_tower_lock 16, s10c_clear_mark 8, s10c_push_check 22, s10c_admin_demand 10). Unit 43 files / 497. e2e `tests/e2e/s10c-fixes.spec.ts` S10c-1 … 7, 9 … 11: 11/11 on each phone locally; related suites (S9 discovery, attendance, S8 alerts + message, S10 trials, sign-in) 74/74 on Pixel 5. **One existing test edited:** `host-page.spec.ts` (S4) said a signed-in host opening their page from a shared link sees no ←. S10c Part B now gives every signed-in person a ←, so the line checks the ← goes to the right home for their view (Home in resident view, Today / Your page in host view). Logged-out visitors still get no ← (S10c-4, U10/R9). Not a privacy, RLS or money test. One commit was red in CI: Part E (`07bf092`) had the English baseline ahead of the key it named; fixed in the next commit (`83c66e0`), not by changing the test.

**Decisions I made**
- "Confirmed" = an admin approved the flat (`flat_status = 'verified'`); "waiting for check" keeps the tower list.
- The tower rule is a database trigger that only fires when the location changes, so old pages keep working until the host taps the card.
- `from=message` is the only accepted origin for ← (no free URLs).
- The "another account" check uses the phone's own subscription address; the test e2e simulates the second login by moving the row (a real second login is S10c-M2).
- The test alert is sent at once (not queued) so the phone shows the push service's answer.
- Hindi: product/brand words kept in English letters on purpose (e.g. "Tulip Violet", "Aangan Haat", "WhatsApp", "FSSAI"); category names and a few labels ("Sign in", "Free", "Saved", "Make-up", "Cover", "Live") still in English letters: listed for S10e (fixing them needs new keys and call-site changes).
- Part F moved to S10d (see the plan). Aditya, 14 Dec 2026: a trial outside the batch's age range keeps the "Book anyway?" warning (host decides), never refused.
- PR CI re-run after 00:00 IST (14 Dec): two lines of the new pgTAP `s10c_push_check` read the day's counters by the UTC date, but counters are kept by India date, so between 00:00 and 05:30 IST they found nothing. Fixed the test to read the India date (the code was right); full pgTAP 1313/1313 passed locally at 00:36 IST.
- CI on 598c4f9: S9-5 (iPhone) failed once: a "learning" bucket chip led to an empty list. Cause: the new S10c test made a live chess page, and `s9-ideas` pauses every live chess page, so S9-5 could see the chip and then find the page paused. Fixed in the S10c test (its page is now abacus, which no test pauses); S9-5 unchanged. Local: s10c-fixes + s9-discovery 54/54 on both phones.
- PR CI run 1: S9d-4 (first date sheet on throttled 4G) took 826 ms against the 600 ms bound once; its history on PR runs is 367–456 ms and locally on this branch 399–415 ms (3 runs). Seen again on the re-run of 2598484 (714 ms). Checked it is not this branch: the only change on that screen is the "Not marked" chip (Mark attendance first load went down 0.5 KB), and locally on this branch the whole S9d file passed 4 × 7/7 with S9d-4 at 405–485 ms (main's CI: 427–456 ms). Runner noise; the test is not changed, skipped or retried by hand. If it fails on the merge run too, it goes to S10d as a flake to look at (the 600 ms bound measured on shared CI machines).
- Part K self-audit (320 px, English / Hindi / Hindi + Bigger text, `docs/plans/s10c-shots/`): all changed screens fit with no sideways scroll. One fix: on `/admin/demand` the reason picker was cut off in the table, so the delete form now sits under the text. Already like this before S10c: "Attendance लगाएं" splits mid-word in the header at 320 px + Bigger text (S7b note; real phones ≥ 360 px).

**Before launch (S12): added by S10c**
- Privacy page: the test alert and the push refusal counts (no personal data; status code + push-service host only).
- Custom domain steps (`docs/plans/custom-domain.md`); passkeys must be re-created once after the switch.

## S10b · Extra class today + v1 roster functions retired (13 Dec 2026, branch `seg/s10b`)
**Plan + answers:** `docs/plans/S10b-extra-class.md`. Aditya: "Defaults for Q1, Q2, Q4, Q5. Q3: everyone in the batch is expected, but extra-class dates never trigger the S8 absent push (Present updates are fine). Add a test for that."

**What changed (plain English)**
- Today with no class now says **"Extra class today"**. It adds a class on **one date only** (today, or "Another day" up to 14 days ahead). The batch's weekly days never change. A quiet link under it, "Add {day} every week instead", keeps the old S9c path.
- After Save, Message opens with "Extra class: {batch} · {date}, {time}" ready to send (or skip).
- The extra date shows on Today (chip "Extra class"), on Mark attendance (line "Extra class", plus links to other extra dates, because the date picker itself is unchanged), on the parent's class page ("Extra class · Sun, 13 Dec, 5–6 PM") and on My activities.
- Everyone active in the batch is expected that day. A "present" alert goes out as usual; an "absent" alert never does on an extra date (Aditya, Q3).
- Per-class fees count a present on the extra date like any class; monthly fees don't change.
- To undo: Message → Class cancelled on that date removes the extra class. Once anyone is marked, it is refused with the usual red line.
- The old roster doors without the consent box (`roster_invite_accept`, `roster_match_answer`) can no longer be called by anyone signed in or logged out. /join and "Yes, that's us" use the v2 doors with the box, as since S10.

**Migrations (shared DB, additive + one REVOKE)**
- `20261220100000_s10b_extra_class.sql`: new table `batch_extra_session` (RLS on; owner reads own; writes only via functions), `host_extra_session_create` / `host_extra_session_remove` (owner only, audit_log ids only); `create or replace` with the same return shape plus new keys only: `batch_cancel_set` (+`extra_removed`), `expected_students`, `on_their_day`, `batch_start_on/end_on`, `attendance_batches` (+`extra`), `attendance_sheet` (+`extra`), `my_attendance` (+`extras`, `extra_today`), `system_push_attendance` (no absent on an extra date).
- `20261220110000_s10b_retire_v1_roster.sql`: `revoke execute` on `roster_invite_accept(text)` and `roster_match_answer(uuid, boolean)` from public, anon, authenticated. **Undo:** `grant execute on function public.roster_invite_accept(text), public.roster_match_answer(uuid, boolean) to authenticated;`. No DROP. Done only after confirming Production ran S10 (deployment on `a9ea890`, READY).
- `20261220120000_s10b_my_extra_classes.sql`: new `my_extra_classes()` (the parent's own linked children's extra dates, next 14 days) so `my_classes` stays as it is.
- Not touched: trial slots, the public page, the feed, OG images.

**JS (gzip KB, first load)**
| Route | Before (S10) | After |
|---|---|---|
| **Host Today** | 156.3 | **156.3 (unchanged; own code 6.5 → 6.5)** |
| **Mark attendance** | 160.6 | **160.6 (unchanged; own code 10.9 → 10.9)** |
| Extra class `/host/today/extra` (new) | — | 156.6 |
| Message | — | 162.3 |
| Change time / Cancel one day | — | 162.0 |
| My activities | 160.2 | 160.3 |
| Class page `/activities/[id]` | — | 165.5 |
Every route ≤ 170. The extra-class page is server-rendered (one tiny Save button for the pending state).

**Tests:** pgTAP 27 files / 1257 (new: s10b_extra_class 67 incl. "no absent alert on an extra date", s10b_retire_v1 16). Unit 40 files / 488. e2e `s10b-extra-class.spec.ts` S10b-1 … S10b-8, both phones (18 passed with S9c-host's 14). Edited existing tests (none weakened):
- `s5_roster.test.sql`, `s8a_push_updates.test.sql`: now call the v2 doors with the consent version (the v1 doors are revoked); same checks.
- `compose.test.ts`: the template guard lists the new "extra" template (same no child/flat/phone checks).
- `s9c-host.spec.ts` S9c-13: taps "Add {day} every week instead" instead of the old button; same ≤ 3 taps, same result.
Screenshots (320 px: English, Hindi, Hindi + Bigger text): `docs/plans/s10b-shots/`.

**Decisions I made**
- Extra classes never show on the public page, the feed or trial slots; no make-ups or trials on extra dates (V1.1).
- No time change on an extra class: remove it and add it again.
- A holiday range doesn't remove extra classes inside it; the host removes them one by one if needed.
- "Page live" read as "page not closed": a draft page can add an extra class too.
- Trial-status enrolments are expected on extra dates, like active ones.
- Parents see Running late / Absent today on an extra day, as on a normal class day.
- Cancel on a date that is both an extra class and a weekly day removes the extra and cancels the weekly class.
- A cancelled weekly date can become an extra class (it replaces the cancellation).
- Extra classes are not shown in Mark attendance's date picker (that would grow the screen's code); links under the header open them instead.
- The public page ships the app's whole text catalogue (as before S10b), so the words "Extra class · {date}" appear there as a template; the S10b-6 test checks no filled-in line reaches a guest.

**Before launch (S12): added by S10b**
- Privacy page: mention one-off extra classes in what the host's schedule shows parents (nothing new is stored about children).
- Consider whether the public page should stop shipping host-only text (catalogue split), a size and tidiness item, not a privacy leak.

## S10 · Free trials + parental consent (13 Dec 2026, branch `seg/s10`)
**Plan + answers:** `docs/plans/S10-trials.md`. Aditya: "Defaults for all 5" (mobile first · consent `child-1` everywhere + one-time card · host never sees flat/phone · Extra class today replaces Add a class today · saved children derived) + migration additive only, tested locally before any push + lawyer items 23–24.

**What changed (plain English)**
- Hosts can switch on "Free first class" (off by default) with an optional "What to bring" note.
- On a class page with a free seat, the main button reads "Book free trial · Sun 4:30 PM" with "Free trial · no payment now"; WhatsApp stays as a quiet link.
- The parent picks a day, types the child's first name and age group, ticks the consent box (required), and sends. The host sees "Trial requests (N)" on Today above the 3 tiles and answers Accept / Decline; after the class: Enrol / Not this time.
- Only after Accept does the parent see the host's tower + flat + note (until 7 days after the class). Nobody else ever does; the host never sees the parent's phone, flat or surname.
- The same consent box now guards /join and "Yes, that's us". Parents linked before S10 see a one-time "Please confirm what we keep about {child}" card.
- Feed cards with 2+ live photos show "1/N"; the admin code box explains what to do when a code fails.

**Migration (shared DB, additive):** new table `trial_request` (RLS on, everything revoked, functions only); new columns `business.offers_trial` (default false), `business.trial_note`, `consent.subject_ref`; `consent_purpose_check` **dropped and re-added wider** (adds `child_data`) in the same transaction — every existing row stays valid, nothing renamed or rewritten; new functions only, plus `private.live_card` gains a `photo_count` key. Old roster functions kept for Production until merge.

**JS (gzip KB, static first load, `main` 7d51e74 → `seg/s10`)**
| Route | Before | After |
|---|---|---|
| Listing page `/p/[code]` | 156.1 | 158.0 |
| My activities | 156.2 | 160.2 |
| Updates | 157.3 | 157.7 |
| Your page `/host` | 163.2 | 163.4 |
| **Host Today** | 156.3 | **156.3 (unchanged)** |
| **Mark attendance** | 160.6 | **160.6 (unchanged)** |
| /join | 155.4 | 155.3 |
| Trial requests `/host/trials` (new) | — | 157.6 |
| Free first class `/host/trial` (new) | — | 156.3 |
| Trial sheet (on tap, preloaded on press) | — | 5.5 |
Every route ≤ 170. Admin routes +0.1 (code hint).

**Tests:** pgTAP 25 files / 1174 (s10_trials: 102). Unit 40 files / 488. e2e `s10-trials.spec.ts` S10-1 … S10-12 (S10-10 → S10b), both phones; full local suite 656 passed, the only other failures were 3 sign-in tests at the end of the run (local SMS cap; pass after `docker restart supabase_auth_aangan-haat`). Edited existing tests: `roster.spec.ts`, `s8-alerts.spec.ts` (tick the new consent box), `s9_discovery.test.sql` (feed card may carry `photo_count`).

**Decisions I made**
- Trial children are not students until Enrol, so no attendance is kept for a trial (matches the consent wording). Mark attendance shows a server-rendered "Free trial today: …" line, no new client code.
- An accepted trial takes a seat only on its day; waiting requests hold none. A request expires at the class start; the nightly job settles it and wipes the name.
- Alerts never carry a child's name or a flat ("New trial request · Kathak").
- Enrol uses the parent's confirmed mobile and full name, and links the child at once (consent was given on the trial sheet).
- /join shows a no-name variant of the consent text (the invite page has no child name before linking).
- "Host journey asks once" (Q1) is the Your page row only; no new onboarding step.
- `my_trial_updates()` is separate from `update_items` so the code on Production keeps rendering /updates between the migration and the merge.

**Before launch (S12) — added by S10**
- Lawyer Q1–Q3: `child-1` wording (item 23), the one-time card and whether "Not now" is enough (item 24), host-entered children before consent.
- Privacy page: list trial requests, the `child_data` consent purpose, and when trial data is deleted (name at close, row after 400 days).
- Scrub children's names from `/admin/demand` (S9 scrubber covers names on Aangan; re-check trial children).
- PostHog: S10 sends **no** trial events (checked). Any added later must carry no child names, flats or note text.
- S10b: revoke `roster_invite_accept` / `roster_match_answer` (v1) once Production runs S10 code.

## S9d · Bundle diet (12 Dec 2026, PR #11)
**Report + plan + final numbers:** `docs/plans/S9d-bundle-diet.md`. **No migration, no new RPC, no library swap.**
**Aditya's answers (12 Dec):** custom plan: PostHog slim · lighter offline page · preload sheets + Undo bar on touch/visibility · skip the i18n precompile · Speed Insights on for all screens incl. Today, Mark attendance, Fees, Message (after paint, route patterns only; "Report the KB change; I accept it") · keep the report script and plan doc · lint + typecheck + unit before every push · merge on green. Q1 (new budget rule): **adopted 13 Dec** with the defaults ("Yes, adopt the budget rule with the defaults"): first load ≤ 170 KB gz per route; each on-tap chunk ≤ 30 KB gz and usable < 300 ms on throttled 4G; soft target ≤ 155 KB for Mark attendance (now 160.4) and host Today (now 156.0). In DESIGN.md › Performance budget and SEGMENTS.md standing rules; `scripts/perf/bundle-report.mjs` flags it.

**What changed (plain English):** nothing you can see (24 before/after screenshots pixel-identical). Phones download about 66 KB less analytics code once (PostHog 118.7 → 52.2 KB); the offline page is 55.9 KB lighter; sheets on Mark attendance and Need help open at once the first time if the button was pressed a moment before (≈ 305 → < 15 ms); the first Undo bar doesn't wait for its code if the host touched the screen before; Speed Insights now reports from every screen (route patterns, never ids or dates).

**JS (gzip KB, Pixel 5, local `main` vs `seg/s9d`, same machine):** every route unchanged within ±0.1 except **Offline 206.8 → 150.9**; **Mark attendance 160.4 · 170.3 → 160.4 · 170.4 (+25 bytes exactly: 174,123 → 174,148 after the first tap)**; host Today and pages without a sheet button −16 bytes; Sign-in 168.6 → 168.7. Speed Insights: 0 bytes of app JS (Vercel's ≈ 5 KB script, deferred). Table: plan doc › Build result.

**Decisions I made**
- **Preload trimmed to press only.** The first version (listeners + "came into view" + focus) cost +0.4 KB and pushed Mark attendance after the first tap to 170.7 (171.0 with a duplicated toast host). Press handlers + the app's own toast host = +25 bytes. "Came into view" dropped: Aditya asked for touch/visibility; visibility didn't pay for its bytes on this screen.
- **+25 bytes on Mark attendance shipped** under "merge on green": it is the cost of item 3 and rounds 170.33 → 170.4 KB displayed (S9c precedent: 16 bytes accepted). Say if you want it out: one revert of the preload commits.
- **Toast host answers every request** (was: first only), so the screen can mount it early without making the first real toast wait.
- **Filters sheet** preloaded but not mounted early (it copies the filters when it mounts; mounting early could show older picks).
- **Not changed (pre-existing, found in the screenshots):** with Bigger text at 320 px the title "Mark attendance" breaks mid-word ("attendanc / e"). Same on `main`; for the V2 polish list.

**How to run the measuring tools (`scripts/perf/`, not CI gates)**
- Per-route static report: `ANALYZE=true pnpm build && node scripts/perf/bundle-report.mjs [--routes host/today] [--modules 12] [--lazy]`.
- Phone-real JS: `pnpm build && pnpm start -p 3100`, then `node scripts/measure-js.mjs http://localhost:3100 / /signin` (guest) and `node scripts/measure-signed-in.mjs http://localhost:3100` (resident + host, local Supabase, fake SMS code).
- Timing: `node scripts/perf/measure.mjs http://localhost:3100 --runs 5 --as all`.
- PostHog events: build with `NEXT_PUBLIC_POSTHOG_KEY=phc_local_check NEXT_PUBLIC_POSTHOG_HOST=https://posthog.invalid`, start, `node scripts/perf/posthog-check.mjs http://localhost:3100`.

**Known local-only limits (not CI):** a full local e2e run in one hour exceeds the local Supabase SMS cap (429; `docker restart supabase_auth_aangan-haat` resets it), and files with the IST-midnight guard time out between 23:50 and 00:00 IST (CI too: re-run after midnight).

## S9c · UX simplify — merged to `main` (12 Dec 2026, PR #9, merge commit `257d797`)
**Commits:** `51d3a27` plan · `381fe11` Part 0 (Speed Insights) · `d24188a` Part A (Home) · `9df2a86` Part B (Profile) · `66f15da` Part C (host screens) · `f030d17` Part D (parent) · then docs. **No migration, no new RPC.** Plan + every audit ID: `docs/plans/S9c-ux-simplify.md`.
**Aditya's answers (12 Dec):** "Defaults for all", plus (1) the search box's keyboard key says Search and submits (`enterKeyHint="search"`, asserted in S9c-1); (2) Speed Insights **off** on Today, Mark attendance, Fees and Message for now; S9d turns it on there if its bundle diet frees the room.

**What changed (plain English)**
- **Home:** greeting → one search box → a line saying what the feed shows ("Showing …", names the chip, bucket and filters) → one row of small chips → compact cards (text left, one photo or the category icon on the right, ~3 visible at 320 px). The "What are you looking for?" box left Home: a search with no results says "Didn't find it?" with one button that sends the searched words (same demand rules: 5 a day, scrubbed, raw text admin-only, public terms only at ≥ 2 people, the privacy line shown). Empty category: one button + "Invite someone who runs one" + "Start one yourself: ideas and kits". "Need help?" opens a sheet (WhatsApp Aditya · Email us); no email line under it. Install = a quiet card, "Not now" remembered on the phone. "Your page" card off Home.
- **Profile:** you (name, ✓ Flat confirmed, Edit profile) → Switch view (hosts) → one Your page card (Switch page · Make another inside) or the Ideas card (residents) → one-line tower row → Bigger text → **Settings ›** (alerts toggle + this phone, Face ID, admin, welcome screens) → "Help, complaints & terms ›" → Need help? sheet. Language row removed (top EN/हि stays). Phone and email moved into Edit profile. Unconfirmed flats still see the Confirm card.
- **Face ID (per phone):** a phone that added (or found it already had) a passkey remembers that passkey's id, and Settings shows "This phone is set up." instead of "Add this device". Deleting it brings the button back.
- **Host:** Today's empty state = "Add a class today" → the batch's editor with today's weekday ticked (one batch: 1 tap; several: pick one, 2 taps; none: New batch) + "Mark another day" link; no 4th tile. Edit batch: name is a filled field with "Ideas:" chips; time chips fill Start and Ends = Start + 1 hr; **Every day** chip; Weekdays + Weekends together = all 7; a class over 3 hrs asks "This class runs N hrs. Right?" (Yes / Fix, no block). Batch page: three action rows with icons (≥ 48 px), Archive last and muted. Mark attendance: "Add a child from another day" + "For a child making up a missed class."; with nobody to add it is greyed with the reason under it and opens nothing; toasts are cleared when the sheet opens and a failure shows inside the sheet. Your page: Ideas card on top; filled rows show their value; "Class times" opens Batches.
- **Parent:** "Remove us from this class" only at the bottom of the class page, behind a confirm ("Keep us in" / "Remove us").

**JS (gzip KB, Pixel 5; before = S9b `main`, after = `seg/s9c`, same machine)**
| Route | Before | After |
|---|---|---|
| Home, guest | 163.1 | 160.2 |
| Home, signed in | 167.9 | 165.1 |
| Search (guest) | — | 156.0 |
| Profile | 166.9 | 162.9 |
| Settings (new) | — | 167.5 |
| My activities | 157.9 | 156.1 |
| Class page (parent) | 165.2 | 165.5 |
| **Today** | 156.1 (156.063) | **156.0 (156.063, +0)** |
| **Mark attendance** (idle · after first tap) | 160.4 · 170.3 (160.383 · 170.332) | **160.4 · 170.3 (160.398 · 170.348: +16 bytes)** |
| Add a class today (new) | — | 154.3 |
| Your page `/host` | 167.8 | 168.0 |
| Edit batch / New batch | 161.0 (S7) | 163.2 |
| Batch · time | 164.4 · 161.8 | 164.4 · 161.8 |
| Fees · Message | 160.4 · 162.1 | 160.3 · 162.1 |
Every route ≤ 170 until idle. Speed Insights adds **no app JS**: two server-rendered script tags, only on Vercel, and nothing on Today / Mark attendance / Fees / Message. Vercel's own script loads after paint from `/_vercel/speed-insights/script.js` (size measured on the preview, see the PR).

**Report-only items (Part E)**
- **X-1 Admin code "didn't work" once:** the six digits are checked by Supabase Auth's own MFA service (`mfa.challengeAndVerify`), not by our code, so there is no tolerance setting of ours to widen. Most likely the code was typed near the end of its 30-second window and reached Supabase after it had rolled over (or the phone's clock drifted). Not a one-line fix → listed for S10: a hint under the box ("If it says the code didn't work, wait for the next code").
- **X-2 Speed on Production:** couldn't be re-measured from this session (the network here blocks `vercel.app`). Run `node scripts/perf/measure.mjs https://aangan-haat.vercel.app --runs 5 --as guest` from any laptop, or read Speed Insights after it is enabled. S9b's post-merge numbers stand (`/` 369 ms median from a US machine).
- **X-3 Test data on Production:** not deleted. The "Tes2" page (oven photo, TestFirebase) and the page with the pasted "Here's my 4-step playbook: CFO/CTO/CEO…" text are still live in the feed per Aditya's recordings; pause both from Admin → Pages (`/admin/pages`) before M2. (This session can't read the Production database: the Supabase account connected here holds other projects.)

**Tests:** new `s9c-home` (S9c-1, 2, 3, 6, 10, 11), `s9c-profile` (S9c-4, 5, 6, 11, 12), `s9c-host` (S9c-7, 8, 9, 13, 14, 15). Edited only where the behaviour moved: s9-discovery, s9b-speed, onboarding, host-page, passkeys, admin, legal, profile-name, s8-alerts, signin, signin-shortcuts, phone-resident, roster, s9b-mode S9b-3 (waits for Profile after Back), class-times 3 (waits for Message), hindi (Home has no body-size paragraph after V-1: the Hindi body-line check moved to search no-results), host-page dashboard count (now re-reads until the screen and the database agree: other workers publish pages meanwhile; still an exact match) (list in the PR). No privacy, RLS or money assertion weakened. Local: lint ✓ · typecheck ✓ · unit 39 files / 484 ✓ · e2e per part on both phones (see the PR).
**Known flakes:** none (0 of 2).
**First CI run (PR #9):** 4 failures, all in tests: Hindi Home body check (above), the admin dashboard count race (above), and S9c-6 on iPhone leaving Help before it had loaded (now waits for Help). Fixed and re-run on both phones locally. Run 2: S9c-6 measured Profile while its loading screen was still up (the order check now waits for Profile). Run 3: a type error in that fix (I ran lint, not typecheck, before pushing). Run 4: 618 of 619; S9b-3 on iPhone typed the next address while Back was still loading Profile (WebKit, CI only; 0 of 20 locally) → the test now waits for Profile after Back. Run 5: 300 + 301 passed; S6d class-times 3 on iPhone, the same WebKit race (typed an address while Message was still loading) → waits for Message. These races are old: the full WebKit suite runs only on pull requests, never on `main`.

**Decisions I made**
1. Q6: no one-off classes. "Add a class today" adds today's weekday to the batch for good (the editor says so: "Saturday is ticked for today's class. Tap Save batch to add it.").
2. "Add a class today" lists only the batches of the page you're working on.
3. Face ID per phone: after "This phone is already set up", every passkey in the list is remembered as this phone's (the phone can't say which one is its own).
4. Mark attendance grew by 16 bytes gz (displays unchanged at 160.4 / 170.3). Everything else on that screen is server-rendered; the only client change is the disabled state. **Aditya (12 Dec): "Yes, accept the 16 bytes, merge when green."**
5. Greyed-out underlined text links look muted everywhere (one CSS rule); it also shows for a moment on Fees while a save is running.
6. Settings uses Profile's loading screen.
7. "Your page" card removed from Home (Profile + the host bar reach it).
8. Speed Insights: script tags instead of the npm package (the package's React part landed in the shared chunk: +1.4 KB on every screen, Today included).
9. `docs/PRODUCT.md` doesn't exist; the new Home and Profile order went into DESIGN.md §6 and SEGMENTS.md.

**Known gaps**
- Speed Insights' exact Hobby quota couldn't be read here (vercel.com is blocked). Vercel's docs show a free tier; the Enable screen shows the plan before anything is switched on.
- Listing photo count pill (Q2) and one-off classes (Q6) left out: both need data changes.

**Later / before M2**
- Sentry error tracking: free plan, server-side errors first (0 KB client), Session Replay OFF, scrub phones/names/child data before send, Privacy page + LEGAL.md line. Enable before the first real M2 host.

**Manual phone steps:** S9c-M1 … M5 in `docs/PHONE-TESTS.md` › Your walk (W8), after S10 with the retests.

## S9b · Speed + mode switch — merged to `main` (12 Dec 2026, PR #8, merge commit `e092e86`)
**Commits:** `20b5b4c` Part 0 (STATE) · `0a4578a` Part A (mode switch) · `f8154b7` Part B.1 (timing tracer + `scripts/perf/measure.mjs`) · `cd01c30` Part B (speed) · `e920bdb` Part C (privacy hint) · then docs. **No migration, no new RPC, no new index.**

**Why the bottom bar didn't follow the switch (Part A):** the switch saved the new mode and redirected, but Next.js keeps the shared layout (which draws the bottom bar) between screens, so only the page below it was redrawn and the old bar stayed until a full reload.
**Fix:** `switchMode` now calls `revalidatePath("/", "layout")` before its redirect (redraws the whole screen, both directions, no page reload). Guards: Today, Mark attendance, Fees and Message in resident view → Home; Saved and My activities in host view → Today (so Back can't bring the old bar back); the host bar is drawn only in host view. Mode still lives in `profile.last_mode` (server), so closing and reopening the app keeps it.

**What was slow (Part B.1, measured, not guessed)**
- Where things run: Vercel functions in Mumbai (`bom1`), Supabase in Mumbai (`ap-south-1`). No region mismatch. One function instance serves every route.
- Measured from a US machine (adds ~200 ms each way to every number below; Aditya's phone in Gurugram is ~30 ms from Mumbai).
- Guest pages on Production: Home 365 ms median (worst 1188, a cold start), other tabs ~300 ms. The middleware takes ~1 ms (sign-in check is local, no network).
- Preview: a cold start added ~1.5 s (2006 ms first request). Previews don't get Vercel's pre-warming / bytecode cache; Production does, so Production cold starts are smaller (needs Aditya's dashboard numbers to confirm).
- Signed in, the screens asked the database in **waves** (one after another): Profile 4–5 waves, Saved 3, Home 2 + a late call, Today 3. Each wave ≈ 50 ms warm, ~180 ms on a fresh connection.
- Tap feedback: one generic skeleton for every tab.

**What changed (Part B.2)**
| Screen (signed in, local) | Before: DB calls / waves | After |
|---|---|---|
| Home | 9 / 2 + late call | 9 / 1 |
| Saved | 4 / 3 | 4 / 1 |
| Profile | 5 / 4–5 | 5–6 / 2 |
| My activities | 5 / 2 | 5 / 2 (unchanged) |
| Today | 6 / 3 | 6 / 3 (not changed: its code must not grow) |
How: the account, "your page" and passkey lookups are shared per request (`cache`) and started together; Saved and Home start their lookups at once. Per-tab skeletons (`loading.tsx` for Home, Saved, My activities, Profile, Today) so a tap shows the right shape at once. Measured tap → first answer (local, phone CPU ×4, 4G): resident tabs 8–28 ms, host tabs 27–63 ms.

| Guest TTFB (median / worst, ms, from US) | Production before | Preview before | Preview after |
|---|---|---|---|
| `/` | 365 / 1188 | 465–535 · cold 2006 | 552 / 1640 (cold) |
| `/saved` | 310 / 334 | ~485 | 485 / 540 |
| `/activities` | 300 / 306 | ~485 | 485 / 488 |
| `/profile` | 296 / 312 | ~485 | 484 / 610 |
| `/search?q=dance` | 295 / 362 | ~500 | 502 / 670 |
(Guest pages were already 0–2 DB calls; the gains are on signed-in screens. The preview is slower than Production by design: no pre-warming.)

**JS (gzip KB, Pixel 5, signed in; main vs `seg/s9b`) — identical on every route:** Home 167.9 · Profile 166.9 · My activities 157.9 · activity 165.2 · Saved 154.7 · `/host/today` 156.1 · Mark attendance 160.4 · 170.3 after first tap · batch 164.4 · time 161.8 · `/host` 167.8.

**Part C:** under "What are you looking for?": "Please don't add children's names or flat numbers." / "कृपया बच्चों के नाम या फ़्लैट नंबर न लिखें।" (new key `discover.askPrivacy`, linked to the box for screen readers).

**Tests:** `tests/e2e/s9b-mode.spec.ts` S9b-1…4 (S9b-1 failed before the fix) · `tests/e2e/s9b-speed.spec.ts` S9b-5…9 · unit `src/lib/auth/mode.test.ts`. Local: lint ✓ · typecheck ✓ · unit 38 files / 478 ✓ · e2e Pixel 5 + iPhone 13: s9b + host-bar + passkeys 50 ✓; regression set (attendance, fees, message, class times, parent side, alerts, pages, layout, discovery, phone-resident) 121 ✓.
**Known flakes:** none (0 of 2).

**Aditya's dashboard numbers (12 Dec, Production, before S9b):** Vercel Hobby · Fluid compute **on** · functions run in `bom1` (the dashboard's `iad1` "Overridden" = our `vercel.json`) · 1 vCPU / 2 GB · last 12 h: 509 calls, 0 % errors, **cold starts 2.8 %** (hot 96.5 %, pre-warmed 0.8 %), active CPU avg 170 ms (p95 253 ms), memory 240 MB of 2 GB. Log samples: `/` 179 ms (server answered in 33 ms), `/profile` 316 ms (22 ms). Supabase Free · Nano · Mumbai; API average 103.5 ms; 99.97 % cache hit. His laptop (Chrome, Fast 4G ≈ +170 ms per request): warm tab switches 170–600 ms; two **~2 s** outliers (`/saved`, `/` after idle) = cold starts. **Conclusion:** the app itself answers in 20–110 ms; most of the wait on a phone is the 4G network, plus a rare ~2 s cold start. No paid change recommended (Pro doesn't remove cold starts on Fluid; the measured 2.8 % is already low).
**Noted, not changed (out of scope):** Supabase Performance Advisor shows 5 "multiple permissive policies" warnings (attendance, batch, enrollment, enrollment_days, student): merging them is an RLS change → its own segment with pgTAP. `cron.job_run_details` grows by ~25k rows (pg_cron logging): harmless now; a clean-up job can come with S12 retention.
**Aditya's answer (12 Dec):** instant feedback on host-bar taps: **leave it off**.
**CI fix during the PR (`8af695e`):** the guest privacy test R9 left the page while a `/signin` prefetch was still downloading; the test tool never finishes reading such a response, so it hung (failed ~1 in 3 locally on `seg/s9b`, 0 in 6 on `main`). It now waits for the page to finish loading before leaving: every response is still checked. The timing tracer now runs on full page loads only. Part 1's first failure was the CI machine (database port already in use), not the code. Part 1's next run showed two iPhone-only test races: **U11** moved on when Profile's address changed but before Profile was on screen (S9b's loading screens change the address earlier) → now waits for Profile itself; **T9** (class time) jumped the fake clock once, which could land before the screen's 30 s timer started when CI runs at 6–7 PM India time (it ran at 18:21) → now ticks until the timer has run, like the step before it. Both test-only; 3/3 green on both phones at 18:27 IST.
**Production after the merge (guest, 7 runs each, from a US machine: ~200 ms of each number is the distance to Mumbai):** `/` 369 / 635 ms (median / worst) · `/saved` 314 / 368 · `/activities` 323 / 363 · `/profile` 321 / 349 · `/search?q=dance` 320 / 342; functions `bom1`. Same as before, as expected: guest pages make 0–2 DB calls. The gains are on signed-in screens (Saved 3 → 1 waves, Profile 4–5 → 2, Home 2 + late → 1), which can't be measured on Production without a real sign-in: Aditya's DevTools/HAR re-check, signed in, shows them.
**Perf script (not a CI gate):** `node scripts/perf/measure.mjs <url> --runs 5 --as guest` (Production or a preview); `--as all` locally signs in a resident and a host with the fake code; `CALLS=1` lists each DB call. `scripts/perf/taps.mjs <url>` times taps on an emulated ₹12k Android. The DB-call tracer is **off on Production** (`PERF_TRACE` overrides).
**Lesson (local runs):** the local SMS limit (200/hour) runs out after a few full runs → `docker restart` the Supabase auth container; a hand-started server needs `PASSKEYS=on pnpm start -p 3100`.

**Decisions I made**
1. Host-only daily screens (Today, Mark attendance, Fees, Message) in resident view → Home. Host page screens (`/host`, Your page) still open in resident view, without a bar.
2. Saved / My activities in host view → Today. Deep links (`/activities/<id>` from alerts) and `/saved?add=` still open.
3. Host bar drawn only in host view.
4. No longer-lived client caching (`staleTimes` unchanged): 16 of 22 save actions don't refresh every screen, so it would show stale data. Nothing per-person in any shared cache (S9b-8).
5. Instant "tab lights up" feedback for the **host** bar was built and removed: it added 0.3–0.4 KB to Today and Mark attendance (rule: +0). → ASK.
6. The switch row stays where it is in Profile / More.
7. Not trimming the ~27 KB of words sent on a full page load (risky; separate job).
8. The "doubled" requests in Vercel logs are Next.js 16 prefetch (2 requests per link), by design.
9. `docs/PRODUCT.md` doesn't exist; the mode-switch flow and skeleton notes went into SEGMENTS.md and ARCHITECTURE.md instead. `docs/PROMPTS.md` created for the brief.

**Known gaps**
- A host alert's link to Today, tapped while in resident view, lands on Home.
- Host-tab skeletons show only when the server is slow (host links aren't prefetched, for the JS budget).
- Production cold-start numbers need Aditya's Vercel dashboard (Observability).

**Manual phone steps:** S9b-M1 … M5 in `docs/PHONE-TESTS.md` › Your walk (W7).

## S9 · Resident discovery + ideas, kits, Trending + cheaper CI — merged to `main` (12 Dec 2026, PR #7, merge commit `8735654`, ~15:50 IST)
**CI minutes now:** full phone suite on pull requests ~21 min (part 1 12.3 + part 2 8.7, in parallel); a push runs checks + smoke e2e in ~4 min.
**Commits:** `eb6f769` Part 0 (CI) · `e41d43e` Part A migration · `d75cc5a` Part A UI · `355dddc` Part B · then docs. Migrations `20261218100000_s9_discovery` and `20261218110000_s9_ideas` (additive; already applied to the shared database by the "Database migrations" Action on push).
**Aditya's change after the plan (12 Dec):** "children from your tower" shows only at **≥ 3** (not 2); and confirm the demand text is scrubbed before the admin sees it → done in SQL before storage (phone numbers, emails, flats, residents' and children's names → [phone] [email] [flat] [name]); pgTAP + e2e S9-3 check it.

**What was built**
- **Part 0 · CI:** a push runs lint, typecheck, unit, pgTAP, build + the `@smoke` e2e set (iPhone 13 + Pixel 5, 18 tests); the full phone suite (2 parts) runs on pull requests and manual runs only. One run per ref (`concurrency`, cancel-in-progress). Playwright browsers cached by Playwright version (`actions/cache`); on a hit only `playwright install-deps` runs. Chose the cache over the `mcr.microsoft.com/playwright` container: the cache needed no change to the Supabase/Docker steps and measured fast enough (push job 3.7–3.9 min end to end). "Database migrations", backups, retries-off and the 2-part split unchanged.
- **Part A · Home:** search (EN/HI labels + 32-term synonym map, case- and accent-insensitive in SQL; mic only where the browser has speech, code loaded on tap; recent searches on the phone only) → "What are you looking for?" (signed in, 5 a day; guest → sign in → back with the text) → Learn & Play · Food · Services & Made at home → feed (own tower → clubhouse → society, newest first). Buckets inside Learn & Play (only with a live page). Quick filters + one filter sheet with a live count, only from 6 live pages. Cards: facts only (tower, ages, next class, lowest fee, seats left, "N children from your tower" ≥ 3). Save heart (a form, no JS) + `/saved`. Empty states with Tell us + Invite. Events: "Ask on WhatsApp". `/admin/demand`.
- **Part B:** `/ideas` + `/ideas/[slug]` (6 business ideas + 4 kits, seeded as **drafts**: Aditya publishes them in `/admin/ideas`), permissions card quoting the Terms word for word + the §5 disclaimer, "Host this" → a new draft page with type, category and title. Entry: Profile → "Start something: ideas and kits". Trending this week inside a chip (≥ 4 live pages in the category, ≤ 3 cards, no numbers).
- **Privacy:** one sentence on the Privacy page (§6, the phone's speech service), no consent bump. PostHog `search_done`, `demand_sent`, `filter_used`, `listing_saved` with no text, ids or paths; scrubber drops `q`, `text`, `term`.

**Checks (local):** lint ✓ · typecheck ✓ · unit 37 files / 476 ✓ · pgTAP fresh DB 24 files / 1072 ✓ (new: s9_discovery 58, s9_ideas 31) · e2e Pixel 5: s9-discovery 16 ✓, s9-ideas 6 ✓, phone-resident (R9 privacy guard covers `/`, `/search`, `/saved`, `/api/feed-count`) ✓, `@smoke` 22 ✓. CI: every push run green; PR #7 full run green on iPhone 13 WebKit + Pixel 5 (run 48959175406, commit `0324d37`).

**JS (gzip KB, Pixel 5; until idle · after first tap)**
| Route | Before (S8) | After (S9) |
|---|---|---|
| Home `/`, signed in | 166.3 | 167.9 (+1.6, budget +5; Part B +0) |
| Home `/`, guest | 161.6 | 163.1 |
| `/?c=learn` (with Trending) | — | 167.9 |
| `/search?q=dance` | — | 156.1 |
| `/saved` | 154.4 | 154.7 |
| `/ideas`, idea page, kit page | — | 154.5 |
| `/admin/ideas` | — | 150.1 |
| `/activities` | 157.8 | 157.9 |
| `/profile` | 166.9 | 166.9 |
| `/host/today` | 156.0 | 156.1 (no change to its code; shared chunk rounding) |
| Mark attendance | 160.4 · 170.3 | 160.4 · 170.3 (unchanged) |

**CI minutes (one run each)**
| Job | Before (main `08d57f7`, run 48949939313) | After |
|---|---|---|
| push | Playwright part 1 11.5 + part 2 9.4 + backup 1.5 — and the same again for the PR | checks + smoke e2e 3.7 (run 48955601824) |
| pull request | same as push | full suite part 1 12.3 + part 2 8.7 + backup 1.2 (run 48959175406, browsers from cache) |
| push while the PR is open | (full suite again) | skipped by the gate job (~0 min, run 48959172197) |

**Known flakes:** none (0 of 2 allowed). One PR run failed once on iPhone 13: S9-14 left the results page before WebKit had saved the search on the phone; the test now waits for the save (`0324d37`), a test-only fix, not a skip.

**Decisions I made**
1. Demand terms on Home come from a fixed list of 32 known terms (synonym map); free text is never public, even at ≥ 2 people.
2. Day, time, price and open-seats filters match class batches only, so a page without batches (event, food, service) drops out when one is on; the age filter also keeps such a page when its "For whom" matches.
3. Trending is per catalog category, shown only inside a chip (never on the plain Home or with a filter on), and needs ≥ 2 saves + new students this week and more than last week; ids only.
4. S9-13 (Hindi + Bigger text at 320 px) lives in `s9-discovery.spec.ts` (and S9-17b in `s9-ideas.spec.ts`), not `phone-layout`: it needs that file's pages.
5. Home: "Your page" row and the preferences summary moved below the feed, so search → demand box → chips → feed is the first thing on screen.
6. CI: browser cache, not the Playwright container (see Part 0).
7. Ideas: the permissions card text is read from `content/legal/pilot-1/terms.en.md` at run time (no disclaimer document exists in `docs/legal`; Terms §5 "Your class, your responsibility" is used as the disclaimer). Admin edits the words, not the legal lines.
8. "Host this" opens step 3 (the basics) of the host journey with a fresh draft; the name is the idea's title (not our suggested name).
9. Server components never import from `"next-intl"` (found while measuring: it made every route load Home's chunk). `ListingCardView` + a small `ListingCard` client wrapper.
10. Both S9 migrations reached the shared (Production) database on push, as every segment's do; both are additive.

**Known gaps**
- The name scrubber catches names known to Aangan (profiles and students); another name typed in a demand text stays. It can also replace an everyday word that is someone's name.
- Idea and kit content is English only (admin-editable); the Terms lines are English (the Terms are English-only). Hindi headings and buttons are translated.
- Voice was tested with a stubbed speech service only (S9-M1/M2 on a real iPhone).
- Trending can't be tested with real growth until real saves exist; e2e seeds saves.

**Manual phone steps (after S10, with the retests):** S9-M1 … S9-M4 in `docs/PHONE-TESTS.md` › Your walk (W6).

## TEST segment — phone steps automated (11 Dec 2026)
- **What:** every step in `docs/PHONE-TESTS.md` mapped to the e2e test that checks it: `docs/PHONE-TESTS-MAP.md` (97 steps: **77 auto · 12 partial · 8 manual**). Aditya's walk is now only the manual list at the top of PHONE-TESTS.md (W1–W4 every segment, A1–A4 Android day, O1–O5 once).
- **New tests (51, each on iPhone 13 + Pixel 5):** `phone-resident` 9 (privacy guard: no phone, flat or child name in any guest response) · `phone-fees` 7 · `phone-pages` 11 · `phone-layout` 12 (हिं + Bigger text at 320 px and phone width: sideways scroll, clipped text, split words, split amounts; screenshots attached) · `phone-class-times` 5 · `phone-signin` 4 · `phone-admin` 3. Shared pieces: `tests/e2e/phone-helpers.ts`. Titles start with step IDs.
- **CI:** Playwright in 2 parallel parts (each its own Supabase), ~22 min each (limit 30). The run's Summary tab lists failed phone steps ("❌ F7 failed"), from `scripts/e2e-summary.mjs`. **Retries off** (Aditya, 11 Dec): a test that only passes on a second try is fixed, not retried.
- **CI result (run 48853696401, commit 41c7669, retries off):** all green on iPhone 13 WebKit + Pixel 5: 476 passed, 16 skipped (tests that run on one phone only), 0 failed. Part 1 ~24 min, part 2 ~15 min (limit 30). One earlier run timed out on a slow Ubuntu package mirror before any test ran.
- **Older tests that were passing only on a second try** (found once retries were off, all WebKit, test-only fixes): `signin-shortcuts` and `phone-signin › D2` (screen still navigating → second check in a fresh tab), `fees › 10` (tap before the screen was live → `untilLive()` in helpers.ts), `phone-pages › X9` (focus outside the sheet after Keep editing → refocus before Escape).
- **Possible app change (not made, test-only segment):** on WebKit, the UPI box / Save can ignore input in the first moment after Fees opens (same class as the S3a flat box). Real people rarely type that fast. Aditya to decide whether a later segment fixes it.
- **Fixed on the way:** known issue 5 (host-page flaky in parallel): the photo-review mode is one app-wide setting; the two phone projects now take turns on that file (`holdLock` in helpers.ts). `signin-shortcuts` second half moved to its own tab (WebKit navigation race, seen once retries were off).
- **Thresholds/decisions:** sign-in time (D3/R11) is report-only, fails above 10 s (local: 0.2 s). "Today" is the server's India date, so T9 moves only the parent's browser clock within that date. Layout: a word split at 320 px and the Fees sub-line "…" are notes, not failures (S7b decisions). D5 runs with the service worker blocked (offline must download the sender).
- **Found (not bugs):** Supabase sends one SMS code per number every 30 s (same on Production): a second sign-in sooner says "Too many tries" (why R11 says "after 30 s"). Cancel on the name screen goes to Home signed out (S2 design).
- **Standing rule** (SEGMENTS.md): every new phone step gets an e2e test with its step ID in the title and a row in the map; the walk lists only manual steps.
- **Lessons:** WebKit can't screenshot above 32,767 px (use `scale: "css"`) · the local Supabase allows 30 code checks per 5 min per IP (don't stress-run sign-in files back to back) · Docker in this container can stop while idle: restart dockerd before a local run.


**Previous:** S6c → S6d → S7 → S7b → S7c → S7d — merged to `main` without the phone retests (Aditya's decision, 11 Dec 2026), prod commit `5e14161`; CI ✓, Database migrations ✓, Production serves S1–S7d (11 Dec). Before that S6b (8d4efc8), S6a (b6292a9).
**Merging:** Claude merges to `main` itself after Aditya's PASS (Aditya, 30 Nov). `.claude/settings.json` (added by Aditya) allows `git push origin HEAD:main`; force pushes denied.
**Last PASS:** TEST segment — Aditya, 11 Dec 2026 (W1–W4). Before that S6b — Aditya, 10 Dec 2026 (S6c–S7d merged without a retest PASS, by his decision, 11 Dec). Before that S6a (10 Dec), S5 (4 Dec), S4b (3 Dec), S4 (2 Dec), S3c (1 Dec), S3b (1 Dec), S3a (30 Nov).
**Passkeys live for everyone:** Aditya set `PASSKEYS=on` in Production and redeployed (30 Nov 2026). Preview stays `off`. `PASSKEYS_ALLOWLIST` is ignored while `on` (kept for a quick roll-back: set `allowlist` or `off`, redeploy).
**Live preview:** each branch gets a Vercel preview automatically. S6c: `aangan-haat-git-seg-s6c-spartaadis-projects.vercel.app`, S6d: `aangan-haat-git-seg-s6d-spartaadis-projects.vercel.app` (includes S6c), S7: `aangan-haat-git-seg-s7-spartaadis-projects.vercel.app` (includes S6c + S6d), S7b: `aangan-haat-git-seg-s7b-spartaadis-projects.vercel.app` (includes all three), S7c: `aangan-haat-git-seg-s7c-spartaadis-projects.vercel.app` (includes all four), **S7d: `aangan-haat-git-seg-s7d-spartaadis-projects.vercel.app` (includes everything; run R1–R11 and X1–X12 here)** — add to Firebase Authorized domains + the reCAPTCHA key before testing. To do (Aditya): remove `aangan-haat-git-seg-s6b-spartaadis-projects.vercel.app`, `aangan-haat-git-seg-s6a-spartaadis-projects.vercel.app` and `aangan-haat-git-seg-s5-roster-spartaadis-projects.vercel.app` from Firebase Authorized domains + the reCAPTCHA key.
**Production:** https://aangan-haat.vercel.app — S1–S8 + TEST + the X9 fix (functions in bom1, Mumbai), commit `0dbdd02`, 12 Dec 2026. Vercel: Deployment completed. History today: `e14d4af` (S8 merge) → `7b26a7c` (X9 fix, PR #5) → `0dbdd02` (e2e run-tag fix, PR #6, test code only).
**Note (S6a):** `20261206100000_s6a_attendance.sql` is applied to the shared database by the db-push workflow on `seg/s6a`. It adds `attendance`, `enrollment_days` (backfilled), new functions, and replaces `public_page`, `roster_add`, `batch_save` (now a wrapper over `batch_save_v2`) and the nightly purge. With no custom days yet, busiest day = everyone, so Production shows the same seats as before.
**Note (S5):** the S5 migration (`20261205100000_s5_roster.sql`: 4 new tables, new functions, `public_page()` gains `batches`, `audit_log` gains `n`) is applied to the shared database by the db-push workflow on `seg/*`. It only adds things; Production ignores the new `batches` key until the merge.


## S8 · Messages, push alerts and the parents' updates corner — merged to `main` (11 Dec 2026, PR #4, Aditya's OK; phone steps deferred to after S10)
**Status:** merged to `main` by Claude on Aditya's instruction (11 Dec 2026), CI green first. Phone steps S8-1 … S8-10 run after S10, before any real host; the real-iPhone part is walk step W5 in PHONE-TESTS.md. Preview `aangan-haat-git-seg-s8-spartaadis-projects.vercel.app` (remove from Firebase Authorized domains + reCAPTCHA once you've tested on Production).
- **Part A (commit 746bf52):** phone alerts (one Alerts switch per person: top of /updates for parents, More → Phone alerts for hosts; no prompt on first open; iPhone: Add to Home Screen first); "{child} marked present · {class} · {time}" once a day, same-day "Update: … marked absent", host messages (first 120 characters), host gets "{child} · {kind} · {class}" for a parent's note (never the reason); sent 6 s after the save so Undo cancels it; **origin guard** (a preview never pushes to a Production phone); /updates (90 days, unread dot, opening marks all read, bell on Home and My activities); "Yes, that's us" card (match-only on the confirmed mobile; "Not us" shows the host "Parent says this isn't them"); sign-out forgets that phone.
- **Part B (commit 9ee7f61):** Message tile `/host/message` (Class cancelled · Time changed · Holiday · Custom → Whole class · Some · One → text ≤ 500 → Send → "Sent in the app to N parents" + one Send on WhatsApp row per parent not on Aangan, rows tick, Share to WhatsApp + Copy; 20 a day). Cancel one day (batch screen) and Holiday (≤ 30 days, one batch or All my classes): Today shows Cancelled, Mark attendance shows "Cancelled today", parent's Running late / Absent today hide, parent's class screen lists "Cancelled · Sat 12 Dec"; seats and fees unchanged; undo = Remove under "Coming up". After a save → Message step 2 with the text filled (S6d's Tell parents card is gone).
- **Migrations (applied to the shared database by db-push on `seg/s8`; both only add):** `20261217100000_s8a_push_updates.sql`, `20261217110000_s8b_messages_cancel.sql`. Production's S7d code ignores them.
- **Checks:** lint ✓ · typecheck ✓ · unit 457 ✓ (35 files) · pgTAP 983 on a fresh reset ✓ (new s8a 59, s8b 70) · build ✓ · Playwright s8-alerts 18/18 + s8-message 20/20 on both phones (incl. Hindi) · full suite after merging main (TEST segment): see "Merge prep" below.
- **Merge prep (11 Dec 2026, Aditya's OK):** (1) the old tests that checked what S8 replaced were updated to match S8: `attendance.spec.ts` 1 + 13 (Message tile now live) and `class-times.spec.ts` 2, 3, 5 (Tell parents card → Message step 2). (2) `main` (TEST segment) merged into `seg/s8` (a merge, not a rebase: no force pushes); its new `phone-class-times.spec.ts` T4–T6 and T10 updated the same way. (3) TEST segment's standing rule followed: S8 tests start with their step IDs, a new `s8-alerts › S8-9` test (alerts off → nothing sent), S8 rows in PHONE-TESTS-MAP.md (auto 5 · partial 5), walk step W5 in PHONE-TESTS.md, and `scripts/e2e-summary.mjs` now also reads IDs like "S8-3". (4) CI part 1 hit the 30-minute limit with S8's tests (no test failed); Aditya chose limit 45 min in `ci.yml`.
- **Follow-up for the next segment (Aditya, 12 Dec 2026; not done in S8):** (1) cache the Playwright browsers and system packages in CI (or run the jobs in the official Playwright Docker image) to cut setup time (part 1 spent ~11 min on setup in one 11 Dec run); (2) run the full phone suite only on pull requests, not on every push.
- **Merged (12 Dec 2026):** repo made public (Actions minutes free); `main` merged into `seg/s8` once more (b072a19); every check green on 5b5f93a: CI on push + on the pull request, Database migrations. Merge commit `e14d4af` on `main` (no force push); Production deployed it. One more fix on the way: `class-times › 5` waits until the screen is live before typing a date (my S8 change had added a WebKit race).
- **X9 fixed and merged (12 Dec 2026, Aditya's OK; PR #5, merge commit `7b26a7c`, Production):** "Discard changes?" in the student sheet now stays open until the host taps Discard, Keep editing or the dimmed background. Drag, Escape and focus moving to the sheet underneath can't close it (`ConfirmSheet stayOpen`, `BottomSheet onBackdropTap`; only the Discard question uses it). The X9 test also had its own race: for ~220 ms after closing, the question is hidden but still in the page and still takes Escape, and on a busy runner the test pressed Escape inside that window. The test now waits until the question is really open, or fully out of the page. CI proof: X9 20× on each phone, 20/20 on iPhone 13 and on Pixel 5 (run 48943621552, temporary workflow, removed before the merge), then every check green on the PR.
- **Run-tag fix (12 Dec 2026, PR #6, merge commit `0dbdd02`, test code only; CI ✓, Database migrations ✓, Production deployed):** CI on `7b26a7c` went red once on `phone-fees › U3` (Pixel 5). That run's random tag was "binap", so the class "Kathak binap" made a search for "Bina" (case-insensitive) match all three fee rows. Every e2e run tag (`phone-helpers.ts tag()` and 13 spec files with their own copy) now uses consonants only, so it can never spell a test name. Every check green on the PR.
- **JS (gzip KB, Pixel 5, signed in; main → seg/s8):** Home 162.7 → 161.6 · Profile 161.4 → 161.0 · /activities 157.5 → 157.8 · class screen 165.4 → 165.1 · /host/today 154.9 → 156.0 · **Mark attendance until idle 160.8 → 160.3, after first tap 170.6 → 170.3 (S8 adds 0 KB; still over 170 — split proposed, not built)** · batch 164.6 → 164.3 · time 162.7 → 161.8 · new: /host/message 162.0, /updates 161.5, /profile/alerts 160.0. Shared JS went down because the PostHog config moved into the lazy PostHog chunk.
- **Decisions I made:** (1) cancelled dates in a sibling table `batch_cancel`, not a flag on `batch_time_change`; (2) cancelling is refused once anyone is marked that day, and cancelling removes that date's time change; (3) the WhatsApp number is fetched only on tap through `/api/message-wa` (a 303 to wa.me), never in the page; (4) Mark attendance on a cancelled date is a server-only view (no new client JS); (5) Holiday's "All my classes" = every batch of the chosen page; (6) the Message screen keeps the host bar (its Send isn't pinned) and counts as the Today tab; (7) messages are page-scoped; one WhatsApp row per parent number (siblings → one row); (8) alerts wait 6 s so an Undo sends nothing; (9) no Fee chip (fee kind reserved).
- **Known gaps:** no quiet hours (out of scope); cancelled dates are purged 30 days after the date, so in the parent's 90-day history an old cancelled day later shows as "not marked"; local dev push origin uses the PORT env; `/host/message?wa=gone` only shows a generic note if a WhatsApp link has expired; the "Coming up" empty text on Cancel one day still says "No time changes coming up".
- **Mark attendance split (proposal, not built):** until idle it is 160.3 KB; the first tap adds 9.9 KB, all of it Sonner (the toast library, 9.3 KB) + the Undo toast (0.6 KB). Proposal: on this one screen show Undo as a small inline bar pinned above the Save button (transform/opacity only) instead of a Sonner toast, so the first tap loads nothing → about 160.4 KB after the first tap. Every other screen keeps Sonner.
- **Phone steps (real iPhone; H = host, P = parent):**
  1. S8-1 · P (+91 99999 00011, Safari, not installed): send Absent today → the alert card offers "Add to Home Screen first", not a dead button.
  2. S8-2 · P: add to Home Screen, open from the icon, send a notice → card → Turn on → iOS asks → Allow.
  3. S8-3 · H: mark that child Present → P's locked phone shows "{child} marked present · {class} · {time}"; nothing else on the lock screen. Tap → opens the class screen.
  4. S8-4 · H: change that mark to Absent → P gets "Update: … marked absent".
  5. S8-5 · H: Message → Class cancelled → a date → Whole class → Send → P gets the push; /updates shows it with a dot; the class screen shows Cancelled; Running late / Absent today are gone that day.
  6. S8-6 · H: for a WhatsApp parent tap Send on WhatsApp → WhatsApp opens on that number with the text ready (don't send); the row ticks.
  7. S8-7 · H: Message → Holiday → 2 dates, All my classes → Save → step 2 with the holiday text → Today on those dates shows Cancelled; Remove one under "Coming up" → back on.
  8. S8-8 · P (00022, number typed by the host, no invite used): sign in → "Yes, that's us" card → Yes → the class appears in My activities.
  9. S8-9 · P: Alerts switch off → H marks Present again on another day → no push.
  10. S8-10 · Hindi on both phones: Message, /updates and Cancel one day read well, nothing scrolls sideways.

## Merge day — 11 Dec 2026 (S6c → S7d to Production, retests deferred)
**Aditya's decision (11 Dec 2026):** merge S6c, S6d, S7, S7b, S7c and S7d into `main` now, in that order, **without** the phone retests. He accepts the risk. **Retests R1–R11 and X1–X12 (docs/PHONE-TESTS.md) are deferred to after S10 and must PASS before any real M2 host is invited.** M2 does not start until they pass.
- Merged by fast-forward (the six branches were stacked, so `main` moved along them one at a time). After each one, locally: lint ✓ · typecheck ✓ · unit ✓ · DB tests (pgTAP, fresh database) ✓ · build ✓. Unit 402 → 408 → 414 → 414 → 441 → 443; pgTAP 695 → 719 → 751 → 751 → 790 → 854.
- One fix before the push: the consent screen has a "Complaints & contact" line linking to `/contact` (EN: "Questions or a complaint? Complaints & contact"; HI: "कोई सवाल या शिकायत? शिकायत और संपर्क"), opens in a new tab like Terms and Privacy. e2e `legal.spec` checks it; legal + onboarding e2e 46/46. aangan-ui §7 at 320 px, EN and HI: link 44 px tall, not under the pinned button, no sideways scroll; no §0 issue.
- Legal pages (Terms, Privacy, Contact, version pilot-1): effective date is 11 Dec 2026 (`LEGAL_EFFECTIVE_FROM = 2026-12-11`), already today's date, so no change was needed. Production shows "Version pilot-1 · in effect from 11 Dec 2026".
- Pushed `main` = `5e14161`. GitHub: supabase db push ✓, Backup before migrating ✓, Backup path ✓, CI ✓ (lint · typecheck · unit · pgTAP · Playwright on iPhone 13 WebKit + Pixel 5). Vercel Production deploy READY; `/terms` and `/contact` answer 200 on https://aangan-haat.vercel.app.
- `seg/*` branches kept. S8 not started.

**Known issues accepted for V1 (Aditya, 11 Dec 2026)**
1. A closed page stays usable on a second phone until the host switches page (the database refuses changes; the host sees the generic error).
2. Tapping Invite on the student sheet with unsaved edits loses those edits.
3. The host bar appears only after a reload when a host makes her first class page or closes the last one.
4. Unused old strings in `messages/*.json` (joinedSave, daysSave, …). Harmless.
5. ~~The host-page e2e test is flaky when run in parallel~~ — fixed in the TEST segment (11 Dec 2026).

## Deferred tests
Phone checks Aditya chose to run later. Each one is covered by an automated test meanwhile.
**Android rule (Aditya, 11 Dec 2026):** every Android step waits for **one Android day at the end of the V1 build**. Aditya borrows an Android phone for a day and runs all of them together. Every new segment's Android steps go into this table, not into the PASS for that segment.

| Segment | Step | Why deferred | Clear by |
|---|---|---|---|
| S2 follow-up (Firebase SMS) | Android sign-in steps | Android day | Android day (end of V1) |
| S2b | All Android steps (passkey on Android) | Android day | Android day (end of V1) |
| S4 | Android steps | Android day | Android day (end of V1) |
| S7 | F4 (host "Test: pay ₹1" on Android) · F5 (parent Pay opens GPay/PhonePe on Android) | Android day | Android day (end of V1) |
| Deferred D7 | Sign-in (SMS, email, Google) on Android | Android day | Android day (end of V1) |
| S7d | X12 (host bar on Android) | Android day | Android day (end of V1) |
| S7c / S7d | Retests R1–R11 and X1–X12 (PHONE-TESTS.md), skipped at merge day by Aditya's decision | Merged without them, 11 Dec | After S10, **before any real M2 host is invited** |

Cleared on the iPhone 11 Dec 2026 (D1–D11 except D7): paste code, Cancel, wrong code ×5, Airplane mode, Hindi SMS, passkey on Production, Home Screen app, flat reject, photo removal. **D3 sign-in speed: 7 s** (was 4–5 s; target ~3 s): open, see S7c round 1 notes.

## S7d · Round 2 — built (11 Dec 2026, branch `seg/s7d`, on top of `seg/s7c`), waiting for Aditya's retest
Aditya picked "Round 2 as S7d before M2" (11 Dec). No separate brief: the scope is the three items agreed in chat after the walk.
- **Close this page** (Profile → Your pages): for any published page. Confirm step shows real counts, "open it again until <today+90>", this month's fees Excel, and a ready parents' note (Share to WhatsApp / Copy; Aangan never messages parents). Closing: page off Aangan (draft + `closed_at`), every active batch ends (students marked left today, as Archive does), unused invite links stop, audit_log counts only. Closed pages sit in a "Closed" group with **Open again** (back as a draft; old batches stay ended; refused if 3 pages are already open). Closed pages don't count toward the 3. Nightly job deletes a page closed more than 90 days ago once no student details are kept (the existing 90-day leaver purge runs first). Pages paused by Aangan can't be closed ("write to us").
- **One Save on the student sheet**: status, joining date, days, discount and names save together with one "Save changes" (greyed until something changes). All-or-nothing in one database call (`student_save`, reusing the five old checks). Problems show above Save. Closing with unsaved edits asks "Discard changes?". Invite / Copy / Stop link / Remove still act at once.
- **Host bar on every host screen** (class hosts): Today · Your page · More, drawn once by the host layout so it stays put. Hidden on the five task screens that have their own pinned buttons (mark attendance, batch edit, change time, add students, new batch). No bar for food/service-only hosts, or when the only class page is closed.
- **Migrations (applied to the shared database by db-push on `seg/s7d`):** `20261216100000_s7d_close_page.sql`, plus `20261216110000_s7d_student_save.sql`. Both only add; Production ignores them until the merge.
- **Checks:** lint ✓ · typecheck ✓ · unit 443 ✓ · pgTAP 854 in 20 files ✓ (new `s7d_close_page` 38, `s7d_student_save` 26) · build ✓ · Playwright: close-page 10/10, roster 28/28, host-bar + attendance + roster + fees + pages 110/110, host-page 20/20 (`--workers=1`), class-times ✓; after the final nits roster + close-page + host-bar 52/52. JS: /host 166.2 KB, /host/pages 154.6 KB (budget 170). aangan-ui §7 self-audit on each changed screen: no violations; Hindi + Bigger text at 320 px checked by tests.
- **Independent review:** 5 should-fix (open pages first before the 20-row cap; Close jumps to its confirm; parents' note no longer says "your records stay with me", since they're deleted after 90 days; Hindi note had a literal "रही/रहा"; Hindi batch plural) — all fixed. Nits fixed: sheet locked while saving (no lost tap), closed page kept through the whole promised 90th day, no Today bar for a closed-only class page, note without a trailing "—" when the host has no name, Hindi "Keep editing" = "एडिट करते रहें".
- **Known gaps (small, left on purpose):** (1) if a host closes a page on one phone, her other phone may still be working on it until she picks another page (the database refuses changes; she sees the generic error). (2) Tapping Invite on WhatsApp with unsaved edits loses them (agreed: Invite is an instant action). (3) Unused old strings (joinedSave, daysSave, …) left in messages; harmless. (4) Bar appears/disappears after a host's first class page is made or her last one closed only on the next full load. (5) iPhone home-bar spacing of the host bar checked in CSS, not yet on a real iPhone (X10).

## S7c round 1 — done (Aditya "GO for Round 1", 11 Dec 2026), pushed on `seg/s7c`
Production backup green after the Auth-version fix (62 tables, counts match) · security: hosts can no longer delete page rows directly (new migration + pgTAP) · deleting a never-published draft works even with photos (files queued and cleaned nightly) · Delete this draft is a real button, also on Your page · Fees shows every class page (summed totals, one UPI card per page, Page column in Excel with 2+ pages) · waived month = ₹0 in Excel and on the parent screen · Copy UPI ID for host and parent · My activities "For your child · Ages 5–7" when no child name (U7) · Undo messages get a ✕ · ← on the public page opened from Your page and across legal pages · sign-in: counters written after the reply, Google keys fetched early (modest gain expected; local server time is ~0.1 s, so most of the 7 s is cold start + Firebase + network) · independent review (1 fix) · retest list R1–R11. Logo and Help order stay as they are (Aditya).

## Phone walk 11 Dec 2026 (S6c → S7c on the S7c preview)
- **PASS:** C1–C5, C7–C13 · T1–T12 · F1–F3, F6–F15 · U1–U6, U8–U11, U13 · L1–L7, L9 · D1, D2, D4–D6, D8–D11.
- **Explained, not app faults:** C6 ("Delete this draft" is on Profile → Your pages under the draft's card, not on Your page; the step wording was wrong) · U12 (Pause is on /admin → Pages and only for a live page; the screenshot was Complaints).
- **Open:** U7 (no child name typed → card has no child line; real gap) · D3 (7 s) · L8 (needs BACKUP_PASSPHRASE) · F4, F5, D7 (Android day).
- **Found in the walk:** Excel export shows the usual amount for a "No fee this month" row (app shows ₹0) — bug.
- Aditya's decisions (11 Dec): GO for Round 1 · Round 2 as S7d before M2 · logo and Help order stay · iPhone "Test: pay ₹1" opening WhatsApp Pay with ₹1 filled is the expected result.

## S7c · Ready for real hosts (M2 gate) — built (11 Dec 2026, branch `seg/s7c`, on top of `seg/s7b`), waiting for Aditya's phone walk
Aditya (11 Dec, 00:31 IST): "M2-ready, auto-proceed". Brief in PROMPTS.md → S7c. Phone steps L1–L10 in `docs/PHONE-TESTS.md`.

**Built**
- **P1 · Legal pages, version `pilot-1`.** `/terms`, `/privacy`, `/contact` (new, "Complaints & contact"): title, "Version pilot-1 · in effect from 11 Dec 2026", a 6-line summary (EN or HI), then the full English text from `content/legal/pilot-1/*.en.md`, rendered on the server (no client JS). In HI a line says the English text applies. `/contact` skips the language screen like the other two. Links: consent screen (same two links, now to the real pages) · Profile → **Terms, privacy & complaints** (new small screen, 3 rows, ← to Profile) · one line at the bottom of Help · footer "Terms · Privacy · Complaints" on public pages. `CONSENT_VERSION = pilot-1` (new `consent.pilot-1.*` strings; draft-1 strings kept); accounts that agreed to draft-1 are **not** asked again. `LegalPlaceholder` and the `legal.*` strings removed. Text checked against the code: `docs/legal/CHANGES-pilot-1.md`; lawyer questions: `docs/legal/LAWYER-CHECKS.md` (22).
- **P2 · Backups.** `.github/workflows/db-backup.yml`: nightly 02:30 IST, Run button (after merge), and before every Database migrations run. Dump → AES-256 encrypt (`BACKUP_PASSPHRASE`) → upload only the encrypted file (30 days) → restore it into a throwaway database → compare every table's row count. Skips with a warning while the secret is missing. CI job "Backup path (local database)" runs the same path on fake rows. Photos not included.
- **P3 · `docs/PILOT.md`** (go/no-go, onboarding steps, the parent notice EN + HI, two-line messages, daily watch, what M2 measures, preview-database risk, rollback, backups + restore runbook) and PHONE-TESTS (L1–L10; the header now runs everything on the S7c preview).
- **P4 (complaint alert email): not built.** Optional; left out to keep S7c small and because it needs SMTP env vars.

**Checks:** lint ✓ · typecheck ✓ · unit 436 ✓ · build ✓ · Playwright `legal.spec.ts` 24/24 and `onboarding.spec.ts` 20/20 (both phones) · backup path locally: 65 tables restored, counts match (~30 s); a changed count → red; wrong passphrase → red · pgTAP not needed (no migration). **Full suite: CI green on `8fc67e3`** (lint, typecheck, unit, pgTAP, Playwright on both phones; backup path job green). Locally the first full run was 344 passed / 2 skipped with 4 offline-page failures caused by a stale local build (clean rebuild → green); a second local run hit the local Supabase SMS limit (200 codes an hour, `over_sms_send_rate_limit`) after three runs in an hour. That's a test-setup limit, not the app.
**UI audit (`scripts/ui-audit.mjs`, now includes /contact, /profile/legal, /terms?from=legal):** 9 screens × (EN, HI + Bigger text) at 320 px: overflow 0 · axe 0 · non-transform transitions 0. Flagged small targets are links inside paragraphs (WCAG inline exception). 12 px text = the existing DESIGN micro-labels. No new animation.
**JS (gzip, Pixel 5) before → after:** `/terms` 149.3 → 149.3 · `/privacy` 149.3 → 149.3 · `/contact` (new) → 149.3 · `/profile` 166.9 → 167.0 · `/profile/help` 158.7 → 158.7 · `/profile/legal` (new) → 154.5 · `/p/<code>` 156.4 → 156.4 · `/signin/consent` 158.0 → 158.1. The summaries add ~2 KB to each page's HTML (the shared messages payload), not to JS.

**Decisions (Claude's calls)**
- draft-1 consents stay valid (`ACCEPTED_CONSENT_VERSIONS`); new sign-ups store `pilot-1`. No re-accept screen (S12).
- `LEGAL_EFFECTIVE_FROM = 2026-12-11`. **At merge:** if the merge is on a later day, change it in `src/lib/legal/config.ts` in the merge commit.
- WhatsApp on /contact = `NEXT_PUBLIC_HELP_WHATSAPP` shown as text; if unset the page says "the WhatsApp button on this page".
- No `legal_page_view` PostHog event: the pages are server-only, so adding one wasn't trivial.
- Legal pages are dynamic (they read `?from=` for the back arrow), not static; they render fast and ship no JS.
- Messages from other sessions calling themselves "observer-sessions-c8" arrived during the build. Not acted on (brief: only Aditya instructs).

**Merge steps (after PASS, in order S6c → S6d → S7 → S7b → S7c):** update `LEGAL_EFFECTIVE_FROM` if needed → checks → push → confirm CI + Production → Actions → Database backup → Run workflow on `main` → green.

## S7b · UI/UX polish pass — built (10 Dec 2026, branch `seg/s7b`, on top of `seg/s7`), waiting for Aditya's phone walk
Aditya (10 Dec): "Go ahead with S7b". Audit first, then fix; no new features.

**How the audit was done**
- `scripts/ui-audit.mjs` (dev only, local database) fills the app with the worst realistic data the database accepts: a 60-character page name, an 80-character host name, a 60-character batch name, 30 students (long, short and missing names), ₹1,00,000 fee, fee by days, a weekday time split, one-day changes, a 39-character discount reason, a free 1-seat class, dues in every state, a long UPI ID, a complaint, and an admin. It then opens **50 screens** (guest, parent, host, admin) at **320 px** (narrower than any real phone) in English and in **Hindi + Bigger text**, and records page overflow, tap targets under 44 px, text under 14 px, animations on anything but transform/opacity, WCAG A/AA problems (axe) and a full screenshot of each. Three reviewers then read all 200 screenshots against `aangan-ui`, DESIGN.md and `break-ui`.
- Before → after (same 100 screen checks): page overflow 0 → 0 · tap targets < 44 px 53 → 1 (a 34 px-wide link, then fixed) · non-transform animations 4 → 0 · WCAG problems 17 kinds → 2 (both accepted, below) · contrast failures 100+ → 0.

**Fixed — shared pieces (every screen inherits them)**
- Status chips (Present, Paid, Not paid yet, Confirmed, Opened…): darker green/orange text on the tinted chips, so they pass AA in the sun (was ~4.0:1, now ≥ 5.2:1). New tokens `success-ink`, `warn-ink`.
- EN/हिं switch: its spoken name now starts with the letters you see ("EN · Show the app in English"), so voice control works.
- On/off switches: the colour fades (opacity) instead of a colour animation; a stray accessibility attribute removed.
- Money never wraps: big totals stay on one line ("₹15,72,500", not "₹15,72, / 500").
- Short helper lines no longer leave one word alone on the last line.
- The support email no longer breaks after "@".
- Bottom bars: icons stay level when a Hindi label takes two lines.
- From / To time pickers stack one above the other on narrow phones, in Hindi and at Bigger text (they cut "11 AM" to "11 AN").
- A back arrow on Profile → Name, Confirm your flat, Help.

**Fixed — screens**
- **Your pages:** the page name had a 2-letter-wide column in Hindi + Bigger text; "Open" / "You're on this page" now sit under the name. Wording: "You're on this page" (Hindi "अभी यही पेज", was "अभी खुला है", which read like shop hours).
- **Fees:** each row gives the name the full width, then amount + chip below; the amount isn't repeated when there's no discount; "No fee this month" shows ₹0 (it showed the full fee next to a "No fee" chip); the batch name is one line; "₹12,500 ₹ off" → "₹12,500 off"; the two totals stack when a lakh-sized total wouldn't fit beside the other; UPI "Change" link is a full tap target.
- **Edit batch:** Save stays at the bottom of the screen while you scroll (like "Add students"); "Different time on some days?" and "Fee by days a week?" no longer look like the main button.
- **Batches / batch / public page:** a ₹0 batch says **Free**; seats read "30 of 60 seats taken · 30 seats left".
- **Public page:** "Host states" is a heading with one fact per line (was one long grey line); Share on WhatsApp is an outline button so the one main button is "Sign in to message…"; Hindi sign-in button shorter.
- **My activities:** the child's name comes first on each card (two children in one class looked like the same card twice); "Remove us from this class" is quieter (the confirm step is unchanged).
- **Class screen (parent):** "This month: Came to 5 of 6 marked classes" (was "5 of 6 classes"); the Fees card's discount line uses the full width; "Today's class is over. You can send "Running late" or "Absent today" again on the next class day."
- **Help:** "What went wrong?" offers 4 tap-to-start lines (host didn't come, not as listed, different fee, app problem); "We reply within 24 hours" said once.
- **Bio:** the "don't write your flat number or phone" line is above the box; sentence chips that would be cut off are greyed; the box grows with the text on Android.
- **Photos:** Add photo comes before the ideas (the no-children rule stays above it).
- **Tell parents (attendance):** a proper empty state with "Back to attendance".
- **Confirm your flat:** titled "Your flat" once confirmed. **Profile:** the avatar lines up with the top of a long name. **Welcome:** cards no longer touch the left edge. **Offline page:** follows Bigger text; Hindi full stops are "।".
- **Admin on a phone:** tables (Pages, Complaints, Audit, Flat checks, Requests, Drafts, Import preview) become one card per row under 768 px with the column name above each value, so status and Pause / Resolve buttons are reachable; the links are one row that scrolls sideways with the current page marked; 16 px margins; Home tiles show a › and line up; the Import file button is a real button showing the chosen file (the browser's "Choose File" widened the page); New draft: full-width Save, "Coming later" as plain text; Photos: the queue first, the setting under it.

**Checks:** lint ✓ · typecheck ✓ · unit 414 ✓ · pgTAP 751 ✓ (fresh DB) · build ✓ · Playwright full suite: 323 passed, 3 skipped (live Firebase) — the first run had 3 failures, all from the tests, not the app: one test still expected the old Hindi button wording (test updated), and one parent test whose setup ran at 23:59 IST and checked after midnight (re-run: host-page + parent-attendance 50/50).
**JS (gzip, Pixel 5, signed in):** `/host/today` 153.2 · `/host` 161.5 · Edit batch 161.0 · Fees 158.1 (same after tap) · batch 162.5 · `/activities` 157.3 · class screen 164.6 — all ≤ 170, within ±0.5 KB of S7.
**Motion (animation-performance, from code):** every animation touched is transform or opacity in CSS (Switch fade + thumb slide, fees chevron, press scale); none on layout or shadows. `/review-animations` can only be started by Aditya.

**Independent review after the pass (5 fixes, 10 Dec):** "No fee this month" rows kept the usual fee in the small line (the ₹0 change had hidden it) · Edit batch: a problem found on Save now shows in the pinned Save bar, not off-screen at the end of the form · Admin link row: the keyboard focus ring was clipped · Admin Import: the file button had no focus ring · Help: tap-to-start lines can't push the complaint past 1,000 characters (the server cut it silently). Checks: lint ✓ · typecheck ✓ · unit 414 ✓ · Playwright roster + class-times + fees + admin + concierge + onboarding 110/110. One finding rejected: the new back arrows always go to Profile — same as every other back link in the app.
**Full phone test list for S6c → S7b + deferred steps:** `docs/PHONE-TESTS.md` (login, what to do, expected result for each step).

**Accepted, not changed (say if you disagree)**
- Mark attendance rows: a screen reader says "Isha: Present" (the age line isn't read in the name). The automated checker flags it; the name starts with what you see, which is what voice control needs.
- Bottom bar labels stay 12 px (DESIGN.md "Micro" style, like iPhone tab bars); everything else is ≥ 14 px.
- Top-bar titles still wrap rather than cut off (cutting off clips Hindi vowel marks — S2 decision). At 320 px + Hindi + Bigger text a long word can break; real phones are ≥ 360 px.
- Admin stays English-only (S3a decision).
- The `snake_case` column list on Import stays: it is exactly the header row of the template sheet.

**Your call — I did not change these (they change flows you've already passed)**
1. Mark attendance: put children with a parent's note (late / absent / leave) at the top of the list and pre-mark them? Today they're in name order with the note on the row.
2. Mark attendance: the bottom button says "All present" even after some are marked; "Mark other 18 present" would be clearer.
3. Fees: "Mark paid" and "Send reminder" open when you tap a row (built that way to keep the page fast). Want a one-tap "Paid" on each row instead?
4. "Make-up" (Hindi "Make-up जोड़ें") — a reviewer read it as cosmetics. Keep, or "Extra class for a child"?
5. Today cards: lead with the time ("7–8:30 AM · Bharatanatyam…") instead of the batch name?
6. The class screen lists up to 90 days of attendance in one list; group by month and fold older months?

**Belongs to later segments (not S7b):** Home search, "What are you looking for?" box and the feed (S9); Terms and Privacy still show the placeholder text — the Legal Pack must replace them before real residents sign up (S12, launch hardening).

**Phone walk (Aditya, preview `aangan-haat-git-seg-s7b-spartaadis-projects.vercel.app` — includes S6c + S6d + S7; H = your host login, P = a parent login; Bigger text = Profile → Display)**
1. H: switch to **हिं** and turn on **Bigger text**. Walk Today → Mark attendance → Fees → Your page → Batches → a batch → Edit. Nothing is cut off, overlapping, or a word broken in the middle; every amount is on one line.
2. H: Today → More → **Your pages** (if you have 2+): each card shows the name in full, with "अभी यही पेज" / "खोलें ›" under it.
3. H: Fees → the rows show the child's name, then the amount with its chip below; a "No fee this month" student shows ₹0.
4. H: a batch → Edit → scroll down: **Save batch** stays at the bottom of the screen the whole way.
5. H: Edit → "Different time on some days?" → the day pickers show full times ("11:00 AM"), one day per row.
6. P: My activities → each card starts with your child's name in purple.
7. P: the class screen → "This month: Came to … of … marked classes"; Fees line under the amount, full width.
8. P: Profile → Help → under "What went wrong?" tap **+ The host didn't turn up…** → the box fills; edit it; you don't need to send.
9. Anyone: open a page link from a host (logged out) → Host states is a list, one fact per line; Share on WhatsApp is a green outline button.
10. Profile → Name / Confirm your flat / Help each have a ← back arrow that returns to Profile.
11. Admin (on the iPhone): Pages and Complaints show one card per page / complaint with the buttons visible; the link row at the top scrolls sideways and shows where you are.
12. Look out for anything that feels slow, unclear or clumsy on either phone, and tell me — that list is closed before M2.

## S7 · Fees + UPI + ledger — built (10 Dec 2026, branch `seg/s7`, on top of `seg/s6d`), waiting for Aditya's phone test
Aditya (10 Dec, late): build S6c → S6d → S7 back-to-back, phone tests later.

**Done**
- **Fees screen** (Today → Fees, now live; Message stays "Coming next" until S8): one month at a time (‹ › back to 12 months), **Collected** and **Not paid yet** computed from the dues, the list grouped "Parents say paid — please check" (first) · Not paid yet · Paid · No fee this month. Tap a student → Paid by UPI / Paid in cash / Paid another way · Send reminder on WhatsApp (to that parent, with amount and UPI ID) · No fee this month; paid ones → Mark as not paid. Excel download of the month (audit_log keeps the count only).
- **Dues are made automatically**: monthly batches → one due a month for each student (not trial students; joined by the month's end; not left before it); per-class batches → fee × classes marked present that month; one-time → once, in the month the student joined. A due not yet paid follows the fee, discount and attendance; a paid one never changes.
- **Discounts show only on that parent's dues** and on the host's list: "₹1,500 → ₹1,350 · 10% Sibling".
- **Fee by days a week** (Edit batch → "Fee by days a week?", monthly batches): e.g. 2 days ₹1,000 · 3 days ₹1,300; the student's days pick the fee, their discount on top. The batch shows "2 days ₹1,000 · 3 days ₹1,300".
- **UPI ID** on the Fees screen, with "Test: pay ₹1 to yourself" (opens her UPI app paying her own ID).
- **Parent** (class screen → Fees): "Pay ₹1,350 to Priya by UPI" opens GPay/PhonePe/Paytm with Priya's own UPI ID, amount and a note (batch, month, child) → "I've paid" → "Waiting for Priya to confirm" (with "I haven't paid yet"). Paid → "Paid · UPI". Without a UPI ID: "Pay Priya by cash or UPI, then tap I've paid." Money never passes through Aangan.
- Migration `20261214100000_s7_fees.sql`: new table `due` (RLS on, no access for any role — only through the S7 functions), `batch.fee_by_days`, `business_set_upi`, `batch_set_fee_by_days`, `fees_month`, `due_mark`, `fees_export`, `my_fees`, `due_parent_paid`. Only adds things — Production's code ignores them.

**Checks:** lint ✓ · typecheck ✓ · unit 414 ✓ · pgTAP 751 ✓ (s7_fees 32, fresh DB) · build ✓ · Playwright `fees.spec.ts` 18/18 (both phones) · roster + attendance + parent-attendance + class-times + pages + hindi + host-page 140/140.
**JS (gzip, Pixel 5, signed in):** Fees 158.0 (no extra on tap — the actions open inside the row) · Edit batch 161.0 · batch 162.5 · `/host` 161.4 · `/host/today` 153.2 · class screen 164.6 · all ≤ 170.

**Phone test (Aditya, preview `aangan-haat-git-seg-s7-spartaadis-projects.vercel.app`; H = your host login, P = a parent login linked to a child in a monthly batch; use the borrowed Android for 4–5)**
1. H: Today → **Fees** opens this month: Collected ₹0, Not paid yet = the sum of your students' fees (trial students not counted).
2. H: a student with a discount shows "₹1,500 → ₹1,350 · 10% Sibling" (your numbers).
3. H: UPI ID → type "priya" → Save → "That doesn't look like a UPI ID…"; type your real UPI ID → Save → it shows under "Parents pay to".
4. H (Android): **Test: pay ₹1 to yourself** → your UPI app opens paying your own ID ₹1 → pay or cancel.
5. P (Android): My activities → the class → Fees → **Pay ₹… to {you} by UPI** → GPay/PhonePe opens with your UPI ID, the amount and a note → pay ₹1 if you like, or go back.
6. P: tap **I've paid** → "You told {you} you've paid. Waiting for {you} to confirm."
7. H: Fees → that child is first, under "Parents say paid — please check" → tap → **Yes, got ₹… by UPI** → "Marked paid" → Collected goes up, Not paid yet goes down.
8. P: the class screen → Fees shows "Paid · UPI".
9. H: another student → **Send reminder on WhatsApp** → WhatsApp opens that parent's chat with the amount and your UPI ID → go back → **Paid in cash** → it moves to Paid · cash.
10. H: tap that paid student → **Mark as not paid** → back under Not paid yet.
11. H: a student → **No fee this month** → moves to "No fee this month"; Not paid yet drops by that amount.
12. H: a monthly batch → Edit → **Fee by days a week?** → set the fee for the number of days your students come → Save → the batch shows "N days ₹…" → Fees shows the new amount for unpaid students; paid ones keep the old amount.
13. H: Fees → **Download this month (Excel)** → the file opens with batch, child, parent, phone, fee, amount, status.
14. H: ‹ → last month opens; › → back to this month (› is greyed on this month).
15. Tap हिं on Fees and the parent class screen → nothing cut off or overlapping.

## S6d · Class time changes — built (10 Dec 2026, branch `seg/s6d`, on top of `seg/s6c`), waiting for Aditya's phone test
Aditya (10 Dec, late): build S6c → S6d → S7 back-to-back, phone tests later. S6d holds both kinds of class-time change he asked for in the S6b test.

**Done**
- **Different time on some weekdays** (Edit batch → "Different time on some days?"): each class day can have its own start and end; days left alone keep the usual time. Every place a batch's time shows groups the days by time — "Mon, Tue, Wed, Sat, Sun 5–6 PM · Thu, Fri 6:30–7:30 PM": the batch, Batches and students, Your page, the public page, Mark attendance's batch list, My activities and the parent's class screen.
- **Change time for one day** (batch → "Change time for one day"): the next 6 class dates as chips plus any date up to 60 days ahead (a non-class day or a date past 60 days is refused); shows the usual time; Save → **Tell parents**: a ready message ("Hello! Kathak on Sat, 12 Dec will be at 7–8 PM (usually 5–6 PM). See you then! — Priya's Kathak") with **Send on WhatsApp** (no number — she picks her class group) and **Copy**. "Coming up" lists the changes with Remove (Remove gives a "back at the usual time" message). Saving the usual time removes the change.
- **That date follows the change**: Today shows the new time and a "Time changed today" chip; Mark attendance's header says "8–9 PM · time changed"; the parent's Running late / Absent buttons open and close by the new time; the parent's class screen lists each change in the next 14 days ("Time change · Sat, 12 Dec: 7–8 PM (usually 5–6 PM)").
- Migration `20261213100000_s6d_class_times.sql`: `batch.day_times` (jsonb), new table `batch_time_change` (RLS on; the owner host reads her own; writes only through `batch_time_change_set` / `_remove`; logged-out sees nothing), `batch_set_day_times()`, and the functions that read a class's time now follow both (notice send/cancel, `my_attendance`, `notices_for_host`, `attendance_batches`, `attendance_sheet`, `public_page`, `my_classes`). Only adds keys/columns — Production's S6b code keeps working on it.

**Checks:** lint ✓ · typecheck ✓ · unit 408 ✓ · pgTAP 719 ✓ (s6d_class_times 24, fresh DB) · build ✓ · Playwright `class-times.spec.ts` 12/12 (both phones) · roster + attendance + parent-attendance + host-page + pages + poster + hindi 154/154.
**JS (gzip, Pixel 5, signed in):** Edit batch 160.6 · Change time for one day 160.3 · batch 162.4 · `/host` 161.2 · `/host/today` 153.2 · Mark attendance 158.5 / 168.2 after first tap · `/activities` 157.3 · class screen 163.2 · all ≤ 170.

**Phone test (Aditya, preview `aangan-haat-git-seg-s6d-spartaadis-projects.vercel.app`; H = your host login, P = a parent login linked to a child in that batch)**
1. H: a batch → Edit → tap **Different time on some days?** → one row per class day → set Thu to 6:30 PM (it ends 7:30 by itself) → Save → the batch shows "… 5–6 PM · Thu 6:30–7:30 PM" (your own times).
2. H: Your page and See your page (the public page) show both times the same way.
3. H: Edit again → set Thu back to the usual time → Save → one time again.
4. H: the batch → **Change time for one day** → tap a date chip → "Usually …" shows → pick a new start → **Save new time** → "Tell parents" shows the message with the date, new time and usual time.
5. H: tap **Send on WhatsApp** → WhatsApp opens asking who to send to (no number filled), message ready. Back → **Copy message** → "Copied".
6. H: "Coming up" lists that date with the new time.
7. H: change **today's** class → Today shows the new time and "Time changed today" → tap it → Mark attendance's header shows the new time and "time changed".
8. P: My activities → the class → under Days: "Time change · {date}: {new} (usually {old})" for each change.
9. P (today's class moved later): Running late / Absent today stay open until the new end time.
10. H: Change time for one day → **Remove** on a change → message changes to "back at the usual time" → the parent screen no longer lists it.
11. H: Other date → a date more than 60 days away → "Pick a date from today up to 60 days ahead."
12. Tap हिं on Edit batch, Change time for one day and the parent class screen → nothing cut off or overlapping.

## S6c · Several pages per login — built (10 Dec 2026, branch `seg/s6c`), waiting for Aditya's phone test
Aditya (10 Dec, late): build S6c → S6d → S7 back-to-back, phone tests later. Decisions: 3 pages per login · joining date later than a saved mark = blocked · Your page order agreed · class-time changes split to S6d.

**Done**
- **Your pages** (`/host/pages`, from the switcher on Your page, the "Your pages · make another" link at its foot, and Profile → Your pages): every page of the login with type and status; tap to work on it (remembered on the phone, checked against her own pages every time); "Make another page" runs the usual host steps with a fresh draft and opens the new page; at 3 pages the button goes and a line says why; a never-published draft with no students and no photos can be deleted (asks first; audit_log `page.draft_deleted`).
- **Your page**: a "Working on this page · you have N" card with Switch when there are 2+ pages; new order status → Edit your page → Batches and students → small Share row (WhatsApp · Copy · Poster and QR code as a link) → Opens (small heading) → preview → help. JS 165.9 → 161.1 KB.
- **Today + Mark attendance** cover every class page; with 2+ class pages each batch shows its page's name. A batch from another page opens Mark attendance and Tell parents directly. The host bar shows if any page is a class.
- **Joining date**: Add students has "Joined on" (today by default, back to 60 days); the student's sheet can change it. Earlier → those days list the child on Mark attendance (and the parent's history follows). Later than a saved mark → "Attendance is already marked on {date}. The joining date can't be after that."
- Migration `20261212100000_s6c_pages.sql`: page-limit trigger (3, only for pages a person makes; seeds, tests and concierge claims aren't blocked), `host_pages()`, `business_delete_draft()`, `roster_add_joined()` (wraps `roster_add`; Production keeps calling `roster_add`), `enrollment_set_joined()`. No new tables.

**Checks:** lint ✓ · typecheck ✓ · unit 402 ✓ · pgTAP 695 ✓ (s6c_pages 25, fresh DB) · build ✓ · Playwright `pages.spec.ts` 16/16 (both phones) · host-page + poster + roster + attendance + parent-attendance 132/132 · signin + onboarding 40/40.
**JS (gzip, Pixel 5, signed in):** `/host` 161.1 · `/host/pages` 152.9 · batch 162.4 · Add students 162.2 · `/host/today` 153.2 · Mark attendance 158.5 / 168.2 after first tap · Profile 161.0 · all ≤ 170.

**Phone test (Aditya, preview `aangan-haat-git-seg-s6c-spartaadis-projects.vercel.app`; H = your host login)**
1. H: Profile → **Your pages** → your page is listed with "Open now".
2. H: Your pages → **Make another page** → Class → Art & craft → your tower → Continue → Continue → you land on Your page of the new page; the top card says "Working on this page · you have 2".
3. H: tap **Switch** → Your pages → tap **Open** on your first page → Your page shows the first page again.
4. H: on the new page add a batch (Batches and students → Add batch, running today) → **Today** lists batches from both pages, each with its page's name; tap the other page's batch → Mark attendance opens.
5. H: Your pages → make a **third** page (any type) → "Make another page" is gone; a line says 3 is the most.
6. H: on the third (empty) draft tap **Delete this draft** → it asks first → Delete → "Draft deleted." → "Make another page" is back.
7. H: a page with students, or a live page, has no Delete.
8. H: Your page → See your page → the public page shows only that page (nothing from the other one).
9. H: Your page order, top to bottom: page card · status · Edit your page · Batches and students · Share · Opens in the last 7 days · Need help.
10. H: a batch → Add students → One by one → **Joined on**: a date last week → Add → Mark attendance → Mark another day → that date → the child is on the list.
11. H: mark that child Present on that date → open the child in the batch → Joined on → a later date → Save → "Attendance is already marked on … The joining date can't be after that."
12. H: same sheet → an earlier date → Save → "Joining date saved."
13. Tap हिं on Your pages, Your page and Add students → nothing cut off or overlapping.

## S6b · Aditya's phone test, round 2 (10 Dec 2026, preview) — 1, 8, 9, 10–20 PASS (with 2–6 from round 1); 7 not yet seen
- Step 7 ("I'm coming after all") was again run after the class: screenshot at 9:22 PM, class Weekdays 6:30–7 PM. The screen showed "Today's class is over…", so the link is hidden by design, and there was no notice card at all (no Absent today for today, and the step 8 leave card was gone too — cancelled, or the child was re-added after step 19). Local check during the class window: the link shows under the reason chips (`scratchpad/step7-where.png` sent to Aditya; e2e `parent-attendance` test 4 covers it). Retest: on a class day before the class ends.
- New idea (Aditya): when adding a student, set the joining date (joined last week) so earlier attendance can be marked → S6c list (S6b frozen).

## S6b · Aditya's phone test, round 1 (10 Dec 2026, preview) — 2, 3, 4, 6 PASS; 5 PASS (All present covered by e2e)
- Steps 1 and 7 were run at 5:40 PM, after the class (3:30–4 PM) had ended. By the brief's rules Running late, Absent today and "I'm coming after all" are hidden once the class ends, so only On leave showed. To redo: move the class to start within the next hour, then repeat 1 and 7.
- Step 5: everyone was already marked from earlier taps, so All present (shown only while someone is unmarked) wasn't on screen.
- The step 1 screenshot shows no notice card, though step 7 saw "Seen ✓" — asked Aditya whether it was the same child.
- Aditya then sent a leave for today (Sick, Seen ✓, Cancel leave showing) and reported the class time he changed didn't show for 00011. Locally the screen always shows the new time on reopening, Back or reload; likely the class name (it contains "3:30") or a screen left open.
- Aditya changed "When" on Your page to Weekdays 6:30–7:30 PM, but Today and Mark attendance still showed the batch's 3:30–4 PM. Cause: a class page had two unconnected time settings — "When" (S4, page-level, shown only on the public page) and each batch's time (S5, used everywhere else). The public page showed both. He also found Your page hard to follow ("where do I change the timing?").
- **Built (Aditya: "build it now and add the clean-up to S6c"):** for class pages the batch is the only place class times live. Your page's When row becomes "Class times (from your batches)" showing the batches' days and times, and opens Batches and students; the draft checklist's When step counts an active batch (note: "Each batch has its own days and time"); the public page no longer shows the old When line for a class page with batches; the batch screen's link now says "Change time, days, seats or fee" (was "Edit batch"). Food, services, events and classes with no batch keep When as before. Migration `20261211130000_s6b_class_times.sql` (checklist + live-page backstop); pgTAP `s6b_class_times` (7). Host navigation clean-up → S6c.
- Class-times retest steps 1–6 PASS (Aditya, 10 Dec). He then saw the batch still called "Dance · Mon Tue Wed · 3:30" after its days/time changed: S5 filled the name in from style + days + time and never updated it. **Built (Aditya: "build it now"):** the suggested name is the style only ("Dance"); editing a batch whose name the app made earlier shortens it to the style with the note "Days and time are no longer part of the name — they show beside it. Save to keep this."; names the host typed are never changed. Unit tests for both; e2e (roster test 1 now expects "Kathak"; parent-attendance checks the shortening). No database change.
- Asked (10 Dec): a host wants to change the time of one particular day. Aditya: both (a) one date only and (b) a different time per weekday → on the S6c list (SEGMENTS).
- **S6b is frozen (Aditya, 10 Dec):** from now on only fixes for failing test steps go in; new ideas go on the S6c list. Aditya runs the remaining steps (1, 7, 8–20) and sends all results at once; one fix round.
- **Built after round 1 (Aditya: "add all three"):** (1) once today's class is over the class screen says "Today's class is over. Running late and Absent today come back on the next class day." (EN/HI); (2) Cancel leave keeps a day whose class has passed — a leave only for today can't be cancelled after the class, a longer one is cut to today (new migration `20261211120000_s6b_leave_cancel.sql`, replaces `notice_cancel`; pgTAP `s6b_leave_cancel` 8); (3) the class screen fetches itself again when the app comes back to the front (switching from WhatsApp, unlocking, Back), so a new class time, a host's mark or "Seen ✓" shows without a reload. Checks: lint ✓ · typecheck ✓ · unit 401 ✓ · pgTAP 663 ✓ · `parent-attendance.spec.ts` 28/28 (step 7 now checks all three). Class screen JS 163.0 → 163.2 KB; other screens unchanged.

## S6b · Parent side of attendance — built (10 Dec 2026, branch `seg/s6b`)
Aditya's brief (10 Dec, PROMPTS.md → S6b) + "go" with (a) Seen set from the phone only, once the list is visible; (b) "This month" counts marked days only, "N not marked yet" apart. Q1–Q4 all (a).

**Done**
- **Parent class screen** (`/activities/<enrolment>`, from a My activities card): class, host first name, the child's days, then up to 3 buttons — Running late (on a class day, 2 h before start → class end), Absent today (class day, until the end), On leave (sheet: From ≥ today, To ≤ From + 60, "Covers N classes" on the child's own days, optional reason). After sending: "Sent to {host}", reason chips, "Also tell {host} on WhatsApp" (host number fetched with the send, never in the page; EN/HI text, never the reason), Cancel ("I'm coming after all" / "Cancel leave") until the class ends, Undo 5 s, "Seen ✓". Offline → "Not sent · Retry", never a false "Sent".
- **Attendance for the parent:** last 90 days newest first, "This month: X of Y classes · N not marked yet", make-ups count; add/clear a reason on an absence within 30 days, never over the host's ("Set by {host}").
- **Host:** Today has "From parents" (today + 7 days, by class time, hidden when empty) between the tiles and the classes; tap → Mark attendance. Rows say "Parent: running late / absent · Sick / on leave". All present marks Absent / leave children Absent with the parent's reason ("Reason from parent"). "+ Add a make-up" (same class, any date in the 30-day window, asks first when over the day's seats); "Make-up" label; "Remove make-up"; student sheet "Make-ups this month: N". Public seats never change.
- **Undo message** on Mark attendance sits at the bottom, just above the bar (safe area respected); every other screen keeps top-centre.
- **Privacy:** `attendance_notice` reachable only through functions; parent sees only their own linked child; a stranger opening the address gets Not found. PostHog `notice_sent` {kind} and `makeup_added` {}; scrubber blocks notice/make-up/leave/date keys. Nightly: notices deleted 30 days after their last day; the leaver purge and the preview clean-up button also delete notices.

**Decisions I made (tell me if any is wrong)**
- Host number for WhatsApp comes with the send; a paused page has no WhatsApp line (the app has no number to give).
- Left classes on My activities stay plain cards (not tappable).
- A reason All present takes from the parent's notice counts as the parent's; re-marking Absent with the same reason keeps it the parent's.

**Checks (local, 10 Dec):** lint ✓ · typecheck ✓ · unit 399 ✓ · pgTAP 655 ✓ (S6b: 96) on a fresh database · Playwright 274 passed / 2 skipped (live-Firebase) — new `parent-attendance.spec.ts` (14 per phone). Chromium for both phone sizes locally; CI runs iPhone on WebKit.
**JS (gzip, Pixel 5, signed in; `main` → S6b, same build machine):** `/host/today` 152.6 → 153.2 · Mark attendance 160.3 → 158.5 until idle, 170.0 → 168.2 after the first tap · `/host` 165.6 → 165.9 · host Home 164.8 → 165.5 · Profile 166.5 → 166.8 · `/activities` 156.8 → 157.3 · new class screen 163.0 · parent Home 166.8 → 167.1. (Builds differ by about ±0.5 KB by folder: `main` built beside the branch measured Home 167.4 vs 167.1, Profile 167.1 vs 166.8 — no change.)
**UI self-audit (aangan-ui §7) + worst case at 320 px, Hindi and English:** very long child, host and class names wrap on the class screen, leave sheet, Today and Mark attendance; no sideways scroll. No badges, only computed numbers, no other children, host screens keep 3 tiles. Motion: only the shared press scale + Sonner/Vaul.

**Lessons**
- Next copies a small module into both the layout and a page chunk; screens now send analytics through a window event the layout forwards (saved ~1 KB on Mark attendance).
- Radix Slot + cva on two bar buttons cost ~2 KB; plain links/buttons with the same classes do the same job.
- A `notFound()` inside a streamed page still answers HTTP 200 — test the screen, not the status code.
- A trigger creates the first `enrollment_days` row; seed by updating it, not inserting another.

**Phone test (Aditya, preview):** the 20 steps in PROMPTS.md → S6b §7. Step 19 needs `ROSTER_TEST_TOOLS=on` on Preview (set in S5).

## S6a · Aditya's phone test (10 Dec 2026, preview) — **PASS 1–17**, merged
- Step 5: the Undo message shows at the **top**; Aditya wants it at the **bottom** ("better for visibility"). My test steps wrongly said "bottom" — it has been top-centre since S1, on purpose, so it never covers the bottom bar or action buttons. **Aditya picked (a), 10 Dec:** bottom on Mark attendance only, just above its two buttons; every other screen stays top-centre. Small; not built yet — goes with S6b unless he asks sooner.
- Feedback: **one login should be able to have several pages** (and several classes). Today: the database already allows several pages per account and one class page already holds many classes (batches, up to 30), but the app shows only one page (published first, else last edited) and has no "make another page" or switcher. **Aditya picked (a), 10 Dec:** its own segment **S6c · Several pages per login**, before S7 (fees would otherwise be redone).

## S6a · Today + attendance (host side) — built (5 Dec 2026, branch `seg/s6a`)
Aditya's brief (5 Dec) + "go" with answers 1 (a), 2 (recommended + ask first when a new day goes over capacity), 3 (go), and "first tap on an unmarked row = Absent; All present fills the rest".

**Done**
- **Host bar + Today** (`/host/today`, class pages only): Today · Your page · More (More = Profile). Opening the app in host view lands on Today (only on a full page load, so the Home tab still works). Tiles: Mark attendance · Fees · Message — the last two say "Coming next" and can't be tapped. Below: today's batches with "Not marked" / "N of M marked" / "Marked · 8 of 9"; none today → "No classes today" + "Mark another day".
- **Mark attendance** (`/host/attendance/<batch>/<date>`, full screen): batch running now (30 min before → 60 min after, IST) else next today else last today else a picker; batch and date switchers (date: today and 30 days back, class days dotted, never future — a future date in the address goes back to today). Lists expected students only, sorted by name; child first name (or parent name, or "Number ending 1114") + age group. First tap = Absent, next = Present; All present fills every unmarked row. Each tap saves on its own (one at a time, in order); Undo toast 5 s after every change incl. All present; counter "8 present · 1 absent · 0 not marked". Absent rows get Sick · Travel · Other (tap again to clear). Network error → "Not saved · Retry" on that row; the tap stays on screen.
- **Each student's days:** Days chips in the student sheet (only the batch's days, ≥ 1), "Applies from today. Past attendance doesn't change." Roster shows "Mon only" etc. Batch days changed → removed days dropped from students from today; students who had all old days also get an added day; a student left with none gets all the new days + a toast; a newly added day over capacity asks first.
- **Seats per day:** capacity − busiest day ("N seats left" / "Full", never negative) on the public page, the batch list, the roster and the Add students counter.
- **Tell absent parents (N):** full screen, one WhatsApp button per absent child (plain `wa.me` link to that parent, EN/HI message, never the reason, never a list), "Opened ✓" remembered on this phone only.
- **Privacy:** RLS on both tables (owner reads; linked parent reads own child; others nothing; writes only through functions). PostHog `attendance_marked` with no ids or path; scrubber drops attendance fields and masks ids and dates. Nightly purge (and the preview test button) also deletes the leaver's attendance + days; the button's result line says how many attendance records were deleted.

**Decisions I made (tell me if any is wrong)**
- "Marked" on Today = every expected child has a mark; "Marked · 8 of 9" = present of expected. Partly marked shows "5 of 9 marked".
- A date that isn't one of the batch's days opens with "Nobody comes on this day" + a way back to today.
- A student who left keeps their past marks visible on dates before they left.
- Children with no name show "Number ending 1114" (last 4 digits only).

**Checks (local, 5 Dec):** lint ✓ · typecheck ✓ · unit 378 ✓ · pgTAP 559 ✓ (S6a: 102) on a fresh database · Playwright 246 passed / 2 skipped (live-Firebase) — Chromium for both phone sizes locally, CI runs iPhone on WebKit; new `attendance.spec.ts` (14 per phone): 8 of 9 in 3 taps, Undo (one child and All present), reasons save + clear, past date edit, no tomorrow, "Mon only" not on a later Wednesday but on an earlier one, public page "1 seat left" with no names/phones/marks in page or network, WhatsApp link number + text EN/HI with no reload, "Opened ✓", Fees/Message can't be tapped, "Not saved · Retry", 30 students render in < 1 s.
**CI (5 Dec, `425bc90`):** ✓ lint, typecheck, unit 378, pgTAP, Playwright 232 passed / 16 skipped (same skips as `main`; iPhone on WebKit). Database migrations ✓ (S6a applied to the shared database). First run failed only the Retry test on WebKit: it cut the network with request interception, which WebKit didn't apply; it now uses offline mode (= airplane mode, step 14).
**JS until idle (gzip, Pixel 5, signed in):** `/host/today` 152.6 · Mark attendance 160.3 (170.0 after the first tap — the toast library loads then) · Tell parents 153.3 · `/host` 165.6 · batch 161.9 · Add students 161.3 · Home 166.8 (`main` 166.6 measured the same way) · Profile 166.5 (`main` 166.6).
**UI self-audit (aangan-ui §7) + worst case at 320 px, Hindi and English:** no sideways scroll on Today, Mark attendance, pickers, Tell, student sheet, Profile. Fixed: long names were cut off in sheet titles (now wrap); Hindi Tell title shortened to "माता-पिता को बताएं". Motion: only the shared press scale (transform, 120 ms, off with reduced motion) + Sonner/Vaul. `review-animations`, `animation-performance` and `break-ui` as separate skills weren't available to run in this session; the checks above cover their lists by hand.

**Lessons**
- With a Vaul sheet open, the page behind is `aria-hidden`, so Playwright `getByRole` can't see it — use test ids there.
- pgTAP needs a fresh database (the e2e run leaves rows that break counts): `supabase db reset` first, as CI does.
- The app's own JS contains words like "sick" (translations), so "nothing private in the network" checks look for data shapes (`"status":"absent"`, `session_date`) in pages and data responses, and for names/phones in everything.
- Scripted edits to `messages/*.json` must never overwrite an existing key (S5's `roster.daysTitle` was clobbered once; the roster e2e caught it).

**Phone test (Aditya, preview):** the 17 steps in PROMPTS.md → S6a §7. Step 16 needs `ROSTER_TEST_TOOLS=on` on Preview (set in S5).

## S5 · Aditya's retest (4 Dec 2026, preview) — 11, 13–18 PASS → **S5 PASS 1–18**
- Step 11 needed directions (Left is a Status choice inside the student sheet); then PASS.

## S5 · Aditya's phone test, round 2 (4 Dec 2026, preview) — steps 1–4, 6–10, 12 PASS; feedback built the same day
- Step 5: understood — no contacts on iPhone; paste works everywhere (the Paste tab is always there). Step 11: box seen; steps re-explained.
- **Set up your page, directly:** signed-in people without a page get a "Set up your page" card on Home and in Profile → straight to the host steps (no welcome screens). Signed in, the last step saves the draft and opens Your page.
- **Add students is its own screen** (was a sheet): on iPhone typing, the sheet jumping with the keyboard and scrolling were laggy. The preview now catches up a moment after typing (typing stays instant). Over capacity is still a confirm sheet.
- **Seats counter** at the bottom of Add students: "10 seats left · 0 of 10 taken" → "Adding 6 → 4 seats left" → "Adding 5 → 1 over your 10 seats".
- **Same photo twice:** "You've already added this photo. Pick a different one." and nothing is uploaded; a photo the admin didn't accept: "This photo wasn't accepted before." The phone makes a fingerprint (SHA-256) of the picked file; only the fingerprint is stored. A copy re-saved or cropped elsewhere counts as a different photo. Migration `20261205110000_s5_photo_same.sql` (adds a column + a 2-argument `photo_start`; the old one stays for Production until the merge, drop in S12). pgTAP `s5_photo_same` (9).
- **Flexible days, make-up classes, absence reasons, fee by days a week** → written into SEGMENTS S6 and S7 (Aditya's pick). Nothing built in S5.
- Checks: lint ✓ · typecheck ✓ · unit 340 ✓ · pgTAP 457 ✓ · Playwright 216 passed / 2 skipped. JS on load: `/` 166.0 · `/profile` 166.0 · `/host` 164.8 · batch 160.5 · Add students 160.9 · `/host/photos` 154.9 KB gz.
- **Language switch flicker (Aditya, 4 Dec):** tapping हिं showed हिं → EN → हिं before settling. Cause: the button let go of the tapped language as soon as the save came back, a moment before the page had redrawn in it. Now the tapped language stays selected until the page has really changed. e2e `foundation.spec` checks it under a slowed save.
- Retest: **15.** Profile (signed in, no page) → "Set up your page" → the first host step, no welcome screens. **16.** Add students → paste → typing is smooth, the counter at the bottom changes as you paste. **17.** Your page → photos → pick the same photo twice → "You've already added this photo". **18.** Tap हिं, then EN, a few times → the highlighted button never jumps back; the page changes once.

## S5 · Aditya's phone test, round 1 (4 Dec 2026, preview) — feedback, built the same day
- **No "Batches and students" card:** Aditya signed in as the test number +91 99999 00011, which has a page. The card shows on **class** pages only. Test numbers are never hosts (his rule), so for the retest: his own number = the host with a class page; 00011 and 00022 = parents only. The page made with 00011 is to be deleted (admin), with the other test data in S12 at the latest.
- **Checklist once live → "Edit your page"** (his pick; replaces his 2 Dec "same checklist after publishing"): draft keeps the checklist; live or paused shows Photos of the space / About you / When / Host states, each with what's saved now (photo counts, first lines, the When line, "Answered on 2 Dec") or "Not added", one tap to change. No ticks, no progress bar. Flat and mobile live in Profile.
- **Help, one way in** (his pick): one "Need help?" button → sheet: WhatsApp Aditya (first) · Write to Aangan in the app · Email. A paused or taken-down page keeps "Ask Aangan about this" inside its message. Removed from Your page: the separate Ask Aangan / WhatsApp / email buttons. (Other screens keep their single WhatsApp help button.)
- Checks: lint ✓ · typecheck ✓ · unit 340 ✓ · Playwright 214 passed / 2 skipped. `/host` 164.8 KB gz on load (186.0 after the help sheet is opened; the sheet loads on tap).
- Added to the phone test: **13.** Your page (live) → no checklist; "Edit your page" shows what's saved; tap About you → its screen. **14.** Scroll down → only one "Need help?" → sheet with WhatsApp Aditya, Write to Aangan in the app, Email.

## S5 · Batches + roster (classes) — built (3 Dec 2026, branch `seg/S5-roster`)
Aditya's brief (3 Dec) + "Go" with A1–A6 and changes 1–4, + 2 answers (paste name = parent name, blank OK; duplicate rules).

**Done**
- **Batches** (`/host/batches`, from a card on Your page — class pages only, not a 4th action, not in the checklist): create / edit / archive by tapping examples (style, days, start time, age group, seats, fee, how it's paid). The name fills itself in, e.g. "Kathak · Mon Wed · 4:30". "Add your first batch" is an optional nudge; it never blocks publishing. Up to 30 batches.
- **Archive** = in the same step, everyone in trial / active is marked left today ("N students will be marked as left"); the batch leaves the page.
- **Add students, 3 ways:** paste (Indian mobiles; preview Ready / Same parent — second child? / Already your students / Duplicates / Can't add, each with the reason), from contacts (only where the phone has the Contact Picker — Android Chrome; feature-detected, never on iPhone), one by one (parent name, mobile, optional child first name, age group required). Note on the screen: "Add only parents who've agreed to join. They'll get a link to confirm." New rows are `host_only`. Up to 60 per paste, 200 new a day, 300 kept per business (purged rows don't count). Over capacity asks first.
- **Discounts:** 5 / 10 / 15 / 20 % or ₹ off + optional reason (Sibling, Early joiner, or typed). Host only. Stored as pct / ₹ off / reason; the fee after discount is worked out when read (`fee_after_discount` in SQL = `discount.ts`, same test cases).
- **Invites:** WhatsApp message (English or Hindi) with a one-time link `/join/<key>` — random 32-character key, only its hash stored, 30 days, stoppable, a new link stops the old one, locks after 5 wrong-number tries. Before sign-in the page shows only the class name and the host's first name. It links only if the parent's confirmed mobile equals the number the host added → `parent_confirmed`; any other number links nothing. A confirmed parent sees the class in My activities and can tap "Remove us" (→ left, seat opens).
- **Seats left** on the public page: capacity − (trial + active) → "N seats left" or "Full" (never negative). No names, numbers or counts of children reach the public page or its network calls (e2e checks the page source and every response).
- **Excel export** (server only, POST only, `no-store`, same-site check, 30 a day): row 1 = "This file has parents' numbers — don't forward it." + Hindi; writes `audit_log` (`roster.exported`, with the row count). ExcelJS is in no browser file.
- **Retention:** nightly step 4 of the 03:00 IST job: 90 days after the last leave date, with nothing trial / active left in that business, the phone, parent name and child name are deleted; an empty stub keeps the counts; one audit row with the count. Preview-only "Run the clean-up test" button (needs `ROSTER_TEST_TOOLS=on` **and** the server sees `VERCEL_ENV=preview`; acts only on the signed-in host's own rows).

**Decisions I made (tell me if any is wrong)**
- Reopening a used invite link: the parent who used it sees "You're confirmed"; anyone else sees "already used" (found by the e2e under load).
- Same phone, same child name in another batch → treated as the same student joining this batch too ("Already your students").
- The batch page's top bar says "Batches and students" (a long batch name wrapped to 4 lines); the name is the heading below.
- The add-students / student / confirm sheets load when first opened, to keep each page under 170 KB. Opening one adds ~25 KB.
- "Remove from list" (deletes the number) is separate from "Left" (keeps history for 90 days).
- Invite on WhatsApp goes straight to WhatsApp; the roster refreshes when the host comes back. (Refreshing first made Safari/WebKit drop the jump to WhatsApp — caught by CI on WebKit.)

**Checks (local, 3 Dec):** lint ✓ · typecheck ✓ · unit 340 ✓ · pgTAP 448 ✓ (S5: 103 — RLS: logged-out and other hosts see nothing; parents see only their own rows; archive → 90 days → purged; cap counts only not-purged; invites, rate limits, export, audit) · Playwright 214 passed / 2 skipped (live-Firebase), Chromium, iPhone 13 + Pixel 5 sizes; new `roster.spec.ts` (13 per phone, the 12-step list).
- **CI green** on 14c35c9 (run 47103680485): pgTAP 448 ✓, Playwright 200 passed / 16 skipped (same 16 as `main`), iPhone 13 on real WebKit + Pixel 5. Database migration applied to the shared database (db-push ✓). Preview live.
- **JS until idle (gzip, Pixel 5):** `/host` 164.0 · `/host/batches` 154.2 · `/host/batches/new` 158.0 · batch page 159.9 (183–184 after a sheet is opened) · edit 158.0 · `/activities` 156.2 · `/join/<key>` 155.0 · `/p/<code>` 155.4 guest — all under 170 on load.
- aangan-ui §7 self-audit: no §0 breach (seats computed; badges are facts — "Parent confirmed", "Waiting for parent"; children first name + age group only, never public; no money handling). Batch by taps, students in ≤ 3 taps from the batch. Empty states have tips + one action. break-ui: 60-character batch and parent names, 22-letter child name, ₹1,00,000, 200 seats, 0 and 1 seats left, Hindi at 320 px — nothing cut or sideways; fixed the top bar (above).
- `review-animations` / `animation-performance` can only be started by Aditya (`/review-animations`). No new motion: existing Vaul sheets, Sonner toasts and press feedback.

**Known gaps**
- A tap on "Yes, confirm" before the join page finishes loading on a very slow phone does nothing; a second tap works.
- Retention purge on the phone needs the preview test button (setup item 3); the 90-day rule itself is proven by pgTAP.

**Setup items for Aditya (one at a time):** (1) Firebase Authorized domains + reCAPTCHA key: add `aangan-haat-git-seg-s5-roster-spartaadis-projects.vercel.app` · (2) Firebase → Phone numbers for testing: add **+91 99999 00022**, code of your choice (same rules as 00011: never admin, never a host) · (3) Vercel → Settings → Environment Variables → **Preview only**: `ROSTER_TEST_TOOLS` = `on`, redeploy · optional: `ROSTER_INVITES` = `off` pauses invites (default on) · after the merge: remove the preview address from (1).

**Aditya's phone test (iPhone):**
1. Your page → "Batches and students" → Add a batch → tap Kathak, Mon, Wed, 4:30 PM, 5–7, 10, ₹1,500, Monthly → name reads "Kathak · Mon Wed · 4:30" → Save. Expected: batch page "0 of 10 seats taken". No typing.
2. Add students → Paste a list → paste 8 lines: 6 different mobiles (one of them 9999900011), 1 line "Ravi 12345", 1 line repeating the first → preview shows Ready (6), Can't add (1) with a reason, Duplicates (1) → Add 6 students. Expected: "6 of 10".
3. Second phone or private tab, logged out → your page → Batches: "4 seats left". No names or numbers of students anywhere.
4. Add students → One by one → name + mobile, child name blank, no age group → "Pick an age group." → pick 5–7 → added. Expected: "7 of 10".
5. On iPhone the "From contacts" tab is not there (Android Chrome shows it).
6. Tap a student → 10% → Sibling → shows ₹1,350 → Save. Expected on the list: "₹1,500 → ₹1,350 · 10% Sibling".
7. Tap the 9999900011 student → Invite on WhatsApp → send to yourself → copy the link. Sign out; sign in as +91 99999 00022 → open the link → Yes, confirm → "This invite is for a different number". Sign out; sign in as +91 99999 00011 → open the link → Yes, confirm → "You're confirmed". Before signing in the link page shows only your class name and your first name.
8. Still as 00011 → My activities → the class → "Remove us from this class" → Remove us. Expected: the host's list shows them under Left; public page "4 seats left" again.
9. As host, add 5 more students → "This batch is full" → Add anyway. Expected: public page shows "Full", never a minus number.
10. Batches → Download all students (Excel) → open: row 1 is the warning in English and Hindi. Admin → Audit log shows "roster.exported" with the count.
11. Mark one student Left → Batches → "Run the clean-up test" (preview only) → "1 moved back · N cleaned up"; that student's name and number are gone.
12. Switch to हिंदी: every batch and roster screen reads in Hindi and nothing is cut.

## S4b · Aditya's phone test, round 2 (3 Dec 2026, preview)
- Steps 1–6 **PASS** (share sheet opens at once, no print block; PDF fills the page; QR in the PDF scans; Hindi PDF correct). S4b complete.
- Merged to `main` (7a6c059): CI ✓ (run 47064378692), db-push ✓, Production serves `/host/poster` ✓ (3 Dec 2026).
- Housekeeping for Aditya after the merge: remove the S4b preview address (and the old S4 one) from Firebase Authorized domains and the reCAPTCHA key.

## S4b · Aditya's phone test, round 1 (3 Dec 2026, preview)
- Steps 1, 2, 3, 5, 6, 7, 8 **PASS**. Step 4: the PDF is one page, but (a) iPhone printed on A4 with its own margins and an address / date line, so the poster sat small in the top half — paper wasted; (b) Safari asked "This website has been blocked from automatically printing — Ignore / Allow", which would stop most people. Neither can be switched off by a website.
- Fix (same branch): **no print screen at all.** The phone draws the poster itself (canvas, the app's own fonts, so Hindi is shaped correctly; 1748 × 2480 px = A5 at 300 dpi) and makes a real one-page A5 PDF as soon as the poster screen opens (`src/lib/host/poster-draw.ts`, `src/lib/host/pdf.ts` — no PDF library). One button **"Save or share poster (PDF)"** → iPhone / Android share sheet (Save to Files · Print · WhatsApp · Drive), or a download where there is no share sheet. Printed on A4 it scales to fill the page. The Print button and `window.print()` are gone (laptop Ctrl+P still prints the on-screen poster). Category icon dropped from the poster so the screen and the PDF match exactly.
- Tests: `poster.spec.ts` now also saves the PDF for the 4 worst cases (EN 60, HI 60, short, HI 60 + 40-char Other category): 1 page, exactly 420 × 595 pt, 1748 × 2480 image, and the QR **read back from the PDF picture** (jsQR) equals `/p/<code>?s=qr`. 28 poster tests ✓ · Playwright 188 passed / 2 skipped · unit 288 ✓ · pgTAP 345 ✓. JS: `/host/poster` 157.3 KB (was 154.2), `/host` 164.1.
- **CI green** on 4634267 (WebKit iPhone 13 + Pixel 5, run 47057656735). Preview redeployed.
- Step 5: the address bar showing `/p/c78eck/tes2` with no `?s=qr` is the expected result (counted, then removed).

**Round-2 test (iPhone; second phone to scan):**
1. Your page → Poster and QR code → the button says "Getting your poster ready…" for a moment, then **"Save or share poster (PDF)"**. No Print button.
2. Tap it → the iPhone share sheet opens straight away (no "blocked from printing" message).
3. Save to Files → open the PDF → one page, the poster fills the whole page (no address / date lines, no empty half).
4. Second phone: scan the QR in that PDF → your page opens.
5. Tap हिंदी → wait for the button → save again → the Hindi PDF reads correctly (matras and joined letters right).
6. (Optional) From the share sheet choose Print → the preview shows the poster filling the page.

## S4b · QR code + printable poster — built (3 Dec 2026, branch `seg/S4b-qr-poster`)
Aditya's brief (3 Dec) + answers: last 7 days; Copy + phone Share count as WhatsApp; no host first name on the poster; iPhone may ignore A5 → the poster scales to the paper; counts can be faked → nothing depends on them, host-only.

**Done**
- **QR** (server-made, `qrcode`, no phone JS): holds `https://aangan-haat.vercel.app/p/<code>?s=qr` only (previews: the preview address) — never the name part. Error correction Q (Aditya asked M or higher), 4-module quiet zone, dark on white. ~6.8 cm wide on A5 (≥ 3 cm asked). Downloads on the poster screen: PNG 1200 px / SVG (`/host/qr`, owner's live page only).
- **Poster** `/host/poster` (Your page → "Poster and QR code"): English / हिंदी switch apart from the app language; Aangan Haat · Tulip Violet · Sector 69, category, page name, tower, QR, "Scan to see the page", one line on what's on the page, the short address to type. Never a phone number, flat or surname. Previews: "Preview — don't print" across the poster (not over the QR) + a red note above.
- **Print**: `@page { size: A5; margin: 0 }`; everything sized as a share of the sheet's width, so A4 prints the same poster bigger. Long names step down in size and wrap (never cut, never squeeze the QR). Not-live page → "Your poster is ready once your page is live".
- **Open counts** (`page_open_count`: page, India day, source, number — no visitor data; pgTAP `s4b_page_opens.test.sql` 24): the public page counts `?s=qr` / `?s=wa` in the browser after load, once per phone per page per day, never the host herself, ≤ 500 a day; then removes `?s=` from the address bar (also kept through the old-name redirect). Share on WhatsApp / Copy link / phone Share add `?s=wa` (Your page, You're live!, public page); the address shown stays clean.
- **Your page** (live): "Opens in the last 7 days" — two tiles, from your poster QR / from links you or neighbours shared + "Counted once a day per phone. Your own visits don't count. Only you see these numbers."
- Public page "Home" link no longer prefetched → `/p/<code>` JS 166.5 → 155.4 KB.

**Decisions I made (tell me if any is wrong)**
- Level Q instead of M: same easy scan for a short address, survives a scuffed / folded poster.
- The counts include opens of the share link by anyone it was forwarded to (that's the point: "seen via WhatsApp"); the host's own visits never count.
- The category on a Hindi poster reads as the app shows it today (e.g. "Dance" — category names stay English in the Hindi app, as on every other screen).
- Printed address under the QR has no `?s=`: typed visits aren't counted.

- **CI green** on 7a95f33 (WebKit iPhone 13 + Pixel 5, run 47048520213). Database migration applied to the shared database (db-push ✓). Preview live.
**Checks (local, 3 Dec):** lint ✓ · typecheck ✓ · unit 285 ✓ · pgTAP 345 ✓ (S4b: 24) · Playwright 180 passed / 2 skipped (live-Firebase), Chromium, iPhone 13 + Pixel 5 sizes; new `poster.spec.ts` (10 per phone): QR pattern identical to `/p/<code>?s=qr` encoded at Q; PDF = exactly 1 page, 420 × 595 pt (A5) in EN 60-char, HI 60-char, short, HI 60-char + 40-char "Other" category (SAMPLE names); whole QR visible, ≥ 30 mm; no phone / flat / surname on the poster; counts once per phone per day, `?s=` gone from the address bar, host not counted, tiles show 2 / 1. `host-page.spec.ts` share link now ends `?s=wa`. JS until idle (gzip, Pixel 5; `main` measured the same way in brackets): `/p/<code>` 155.4 (166.5) guest · `/host` 164.1 (163.8) · `/host/poster` 154.2 signed in — all under 170.
- aangan-ui §7 self-audit: no §0 breach (real counts only, owner-only, no badges, no child data); Your page → Poster → Print = 2 taps; Hindi fits at 320 px; not-live state has a way back. Found + fixed while testing: on the longest names the QR was squeezed and lost its bottom rows (now nothing in the poster may shrink; a test checks the whole QR); big counts now "3,500" style.
- `review-animations` / `animation-performance` can only be started by Aditya (`/review-animations`). No new motion in S4b: the existing page fade-in is reused and switched off for printing.

**Setup items for Aditya (one at a time):** (1) Firebase Authorized domains: add `aangan-haat-git-seg-s4b-qr-poster-spartaadis-projects.vercel.app` · (2) reCAPTCHA key: same address · after the merge: remove both, and the old S4 preview address.

**Aditya's phone test (iPhone; a second phone to scan):**
1. Your page (live) → "Poster and QR code" button under Share; below it "Opens in the last 7 days": 0 and 0.
2. Poster → English poster with your page name, category, tower, a big QR, "Scan to see the page"; red "Preview — don't print" across it (preview only). No phone number, flat or surname anywhere.
3. Tap हिंदी → the poster reads in Hindi; a long name wraps, nothing cut.
4. Print poster → pinch out → Share → Save to Files → open the PDF: one page. (If the iPhone made it A4, it's the same poster, bigger — tell me which size it says.)
5. Second phone, logged out: scan the QR on screen or on the PDF → your page opens; the address bar shows no `?s=qr`.
6. Your page → "from your poster QR" shows 1. Scan again from the same phone → still 1.
7. Share on WhatsApp → send to yourself → open the link on the second phone → "from links you or neighbours shared" goes up by 1.
8. Download QR code (picture) → saved PNG scans to your page.

## S4 · Aditya's phone test, round 3 (2 Dec 2026, preview)
- When picker + 7 host states: steps 1–6 **PASS**. S4 complete. Optional post-mode photo step (SEGMENTS S4 step 13) not run — covered by e2e `host-page.spec.ts`; added to the deferred list.

## S4 · Aditya's phone test, round 2 (2 Dec 2026, preview)
- Round-1 fix steps 1–6 **PASS**.
- Feedback → fixed:
  1. **"Why remove First-aid / Separate area / Parents may stay?"** First-aid and Parents-may-stay were never removed for classes and events (food / service / made-at-home pages get the 4 home items only). "Separate area" was dropped by the "Merge" option; Aditya wants it → back. Classes + events now answer 7: Smoke-free home · Pets at home · Air purifier at home · Camera (CCTV) in the class area · First-aid kit at hand · Separate area for the class · Parents may stay and watch. Pages answered with 6 items show Host states as not done until re-answered (one tap each).
  2. **"When" is picked, not typed**: examples to tap (per page type), "How does it work?" (Fixed days and time / By appointment / Message me to fix a time), Mon–Sun chips + Weekdays / Weekends / Every day, From–To time pickers (every half hour, 6 AM–10 PM), optional short note with tap examples, live "Neighbours will see:" preview. Stored as `business.timings` (migration `20261203110000_s4_when_and_states.sql`, checked in SQL), shown in the viewer's language (सोम, बुध, शुक्र …); an English line is kept in `timings_note`.
  3. **Examples to tap everywhere** — new rule in DESIGN.md §8; Photos also shows "Ideas for good photos" until 2 are added. Older screens are checked against it in S7b.

## S4 · Aditya's phone test, round 1 (2 Dec 2026, preview)
- Steps 1–9 **PASS**. Firebase + reCAPTCHA preview domain added by Aditya.
- Feedback → fixed on the same branch:
  1. **Host states couldn't be changed after saving** — done checklist items weren't tappable. Now every done item stays a link with "Change"; answers are pre-filled.
  2. **Host states list + Yes / No** (Aditya's answers: merge, Yes/No shown both ways) — migration `20261203100000_s4_host_answers.sql` (`host_answers` jsonb, `host_answers_save`, every item required; public page shows both answers; old tick lists read as Yes; the tick-list function retired).
  3. **No way back to the checklist from Profile** — Profile and Home now show a **Your page** row/card for hosts (status: Draft / Live / Paused).
  4. **"Progress lost"** — two causes fixed: (a) after publishing, Your page swapped the checklist for an edit list, which looked like everything was gone → the full checklist now stays, all ticked, under "Your page is live"; (b) an account with more than one business (old onboarding draft + claimed page, test runs) could show a different draft → `loadMyPage` now picks the same page every time: published first, then the one most recently worked on. Nothing was deleted from the database by the app. If it happens again: the exact steps please.
  5. **After publishing, where is my page?** — Your page (Profile / Home) → "See your page". Residents will find pages in the Home feed from S9 (discovery).
- Aditya also asked: S4 summary for his project chat **only when S4 is fully done and tested** (then S4b prompt).
- Housekeeping told to Aditya: old preview domains (s2, s3a, s3b, s3c) can be removed from Firebase Authorized domains and the reCAPTCHA key; the reCAPTCHA key lists the S4 preview twice (remove one). From now on: add the preview domain when a segment starts, remove it after the merge.

## S4 · Host page, photos, share — built (2 Dec 2026, branch `seg/S4-host-page`)
Aditya's answers before the build: the 5 decisions (SEGMENTS.md → S4) + "go, your recommendations on 1–3" (QR/poster → S4b; UPI → S7; host states by type).

**Done**
- **Database** (`20261202100000_s4_host_page.sql`, pgTAP `s4_host_page.test.sql` 77): permanent 6-character page code on every business; `business_photo` (uploading → pending → live / rejected / removed); host states as one `text[]` column; publish decided in SQL (`business_checklist`, `business_publish`, backstop check `live_has_basics`); `public_page(code)` for logged-out visitors (no flat, phone, surname, reasons); `page_contact(code)` signed-in only, 40 a day, counted; admin photo review + pause / resume / unpublish, all audit-logged; dashboard counts.
- **Host screens** (EN + HI): checklist on Your page (photos, About you, When, Host states, flat, mobile, Publish); Photos (two sizes made in the phone, EXIF gone, reorder with up/down, remove, "Under review" / reason); About you (tap-to-add sentences per type); When (tap an example); Host states (tick or "None of these"); add mobile (existing screen, as a host); Publish (what's left, or preview + ••••last-4 + one button → "You're live!" + Share); live page: share, edit rows, Hide my page; paused / taken-down reason + note on top.
- **Public page** `/p/<code>/<name>`: no login, noindex, no full-screen language screen first (slim हिंदी / English bar instead), gallery with "1 / N", tower + first name only, When, For, About, Host states, Share; sticky "WhatsApp <name>" (number fetched on tap) or "Sign in to message <name>"; old / missing name part → redirect; paused → "This page is paused"; drafts / unknown codes → "This page isn't here".
- **WhatsApp preview card**: og:title = page name, description "Dance · Tower B2 · Tulip Violet", picture `/og/p/<code>` (cover photo + tower line; name drawn only if Latin script, see ARCHITECTURE §9).
- **Admin**: `/admin/photos` (switch "before / after going live", waiting queue oldest first, New photos list in after-mode, approve / looks fine / reject with reason → files deleted), `/admin/pages` (pause / resume / unpublish with reason + note), dashboard "Host pages" tiles + red banner when a photo waited > 24 h.
- **Nightly job** also finishes photo moves / deletions left half-done and deletes orphan review files.
- **Guard** (found in the worst-case pass): About you / When refuse a flat number ("B2-102") or a phone number with a friendly line — public pages show the tower only.

**Decisions I made (tell me if any is wrong)**
- The photo-review switch lives in the database and is flipped on /admin/photos (audit-logged), not a Vercel env var `PHOTO_REVIEW`: an env var is only seen by the app, and a host could call the upload function directly and skip review. Same names: pre = before going live, post = after.
- Public page shows the host's first name only; no "flat confirmed" chip anywhere public.
- Only an admin can resume a paused page; an unpublished page goes back to draft and the host can publish again. The host can hide her own live page.
- A live page must keep ≥ 2 photos (removing below 2 is refused, not an auto-unpublish).
- Share links on the preview point at the preview (same database); Production uses https://aangan-haat.vercel.app/p/<code>.
- The batch item is gone from the S4 checklist (returns in S5 as a nudge).

**Checks (local, 2 Dec):** lint ✓ · typecheck ✓ · unit 281 ✓ · pgTAP 321 ✓ (S4: 85) · Playwright 160 passed / 2 skipped (live-Firebase), Chromium, iPhone 13 + Pixel 5 sizes (new `host-page.spec.ts`, 9 per phone; `signin.spec.ts` checklist counts updated and re-run: 18 ✓). JS until idle (gzip, Pixel 5): `/p/<code>` 154.8 (guest) · `/host` 163.7 · `/host/photos` 154.6 · `/host/bio` 155.4 · `/host/when` 155.4 · `/host/states` 154.8 · `/host/publish` 158.7 (signed in) — all under 170.
- **CI green** on 580af12 (WebKit iPhone 13 + Pixel 5, run 46895550994).
- aangan-ui §7 self-audit: no §0 breach; findings + fixes in the S4 report (flat/phone guard; first name on the Your page card).

**Setup items for Aditya:** (1) Firebase authorized domain for this preview — done by Aditya (2 Dec).

## S3c · Sign-in shortcuts — built (1 Dec 2026, branch `seg/S3c-signin-shortcuts`)
Why: Aditya had to tap Skip → Profile → Sign in to sign in, and type /admin by hand. The original rule (look around before any sign-in, DESIGN §5.0) stays for newcomers; returning people get a direct way in.
- Welcome: "Already on Aangan? Sign in" text link under Get started (Get started stays the big button). EN + HI.
- Home (guests only): small **Sign in** button in the top bar, next to EN/हिं. Fits at 320 px in Hindi.
- Profile: **Admin console** row, only when the database says the account has the admin role (`has_admin_role`); link not prefetched. `/admin` unchanged: 404 for everyone else, authenticator code for the admin.
- Why the language screen kept appearing: each preview is a new address, so the phone treats it as a new app. On Production it shows once per phone.
- Aditya: steps 1–5 **PASS** (1 Dec). Then, with his OK: the draft checklist's links are no longer prefetched → `/host` signed in **171.5 → 161.7 KB** (budget 170). Links load on tap.
- Checks: lint ✓ · typecheck ✓ · unit 262 ✓ · Playwright 142 passed / 2 skipped locally (new `signin-shortcuts.spec.ts`, 4 × 2 phones). JS (guest, gzip): / 161.2 · /welcome 155.4 · /profile 160.1 KB (unchanged ±0). Local test database had to be restarted after the machine restart (Docker), nothing to do with the app.

## S3b · Concierge tools — Aditya's test (1 Dec 2026, preview)
- Steps 1–7 **PASS** (laptop = admin, iPhone = host with the test number). Audit log screenshot showed draft.created → claim.link_created → contact.phone_opened → claim.accepted (host) → claim.confirm_asked (host) → request.closed → grievance.acknowledged.
- Feedback (1 Dec), proposals waiting for Aditya's go: (1) a Sign in button on the first screens (no more Skip → Profile → Sign in); (2) a way into /admin for admin accounts without typing the address.

## S3b · Concierge tools — built (1 Dec 2026, branch `seg/S3b-concierge`)
Aditya's choices before the build ("go, your recommendations on 1–4"): (1) Excel's shortened phone numbers (9.81E+09) are refused with "Excel shortened this number… set the column to Text"; full ones (9.811234567E+09) and real number cells are accepted. (2) Help lives in **Profile → Help** (+ "Ask Aangan for help" on the draft checklist); it moves into host More in S6. (3) The complaint reply note is shown to the person. (4) No daily overdue email now; proposed for S12 (counts only).

**Done**
- Housekeeping (first commit): Deferred tests table (above). Admin flat checks: "Don't download proof files."; the proof file opens in the browser (e2e checks it is never served as a download, content type image/jpeg). A PDF still shows the browser's own download button — can't be removed.
- **Import** `/admin/import`: downloads = empty template and a 3-row SAMPLE (fake people + numbers, every row labelled SAMPLE, admin note "Don't send"), each as .xlsx (phone + date columns formatted as Text, a "How to fill" sheet) or .csv. Upload (.xlsx first sheet or UTF-8 .csv, ≤ 1 MB, ≤ 1,000 rows) → preview: rows ready / rows failed with field + reason / duplicates skipped (same phone + same name, inside the file or already in the database) → "Create N drafts": the server re-reads the file and inserts everything in ONE transaction (any refusal → nothing saved). Failure report CSV (row, field, reason). Extra columns refused by name ("never flat numbers, fees, children or photos"). Category free text → our keys (Kathak → dance, Alterations → tailoring…); unknown → Other + the text. Food rows naming meat, fish or baby food are refused (V1 rule).
- **Drafts** `/admin/drafts`: list (flagged "Not mine" first), new, edit, delete (audit-logged). Phone never shown in full (last 4 only; leave the box empty when editing to keep it). Batches / Menu / Photos greyed "Coming later".
- **Claim link**: "Make claim link and send on WhatsApp" → new single-use link (14 days; the old one dies) + the message in the draft's language greeting the first name, with Copy + Open WhatsApp. Host: `/claim/<link>` → sign in (as a host; comes back to the link afterwards) → "<name>, we drafted your page from your flyer — check it" → **Yes, it's mine** (only if her verified mobile = the draft's phone) → "It's yours" → her checklist (still draft). Other number → "This page was made for a different mobile number" → **Ask Aangan to confirm** → requests inbox → Approve / Refuse. **Not mine** (with a "Sure?") → link dies, draft flagged. Opening a used link → "Link already used" (+ "already in your account" for her). The admin note is never readable by the host. On claim the contact phone + first name are deleted.
- **Requests** `/admin/requests`: open (oldest first) + done; WhatsApp (message in their language; phone opening logged with a reason), Mark done, Approve/Refuse for claims (shows whether the mobile matches, never the number).
- **Complaints**: Profile → Help → "Raise a complaint" (text + optional category chip) → "Your reference number: G-0007 · We reply within 24 hours." `/admin/grievances`: acknowledge-by / resolve-by timers (red when late), reply note (shown to the person), Acknowledge → Mark resolved, WhatsApp. Overdue complaints in red at the top of `/admin`.
- **Dashboard** `/admin` (flat checks moved to `/admin/flats`): counts only — flat checks waiting, requests open, complaints open/overdue; drafts imported / made by hand / claimed / deleted after 60 days / marked Not mine; accounts, hosts; sign-ins this week by method (new counts `signin_phone`, `signin_email`, `signin_google`, + `pk_signin_ok`).
- **60-day rule**: the existing nightly job (03:00 IST) also deletes unclaimed drafts older than 60 days, phone included; audit row `draft.expired` + count each.
- Counts: import_rows_ok, import_rows_failed, draft_created, claim_sent, claim_ok, claim_mismatch, claim_rejected, draft_expired, request_opened, grievance_opened.
- Audit actions added: import.batch_created, draft.created/edited/deleted/expired, claim.link_created, contact.phone_opened (+ reason), claim.accepted/confirm_asked/rejected (host, actor "user"), claim.approved/refused, request.closed, grievance.acknowledged/replied/resolved.
- Bug fixed on the way: a host signing in from a link was sent to "create your page" instead of back to the link.
- Privacy: claim pages send `Referrer-Policy: no-referrer` + `no-store`; analytics paths replace the link key with `:id`. Only the SHA-256 of a link is stored.
- Migration `20261201100000_s3b_concierge.sql`. New dependency: ExcelJS 4.4.0 (server only). `pnpm audit`: it brings `uuid` with a moderate advisory (buffer bounds in v3/v5/v6 with a caller buffer; ExcelJS doesn't use that path) — noted, not blocking.

**Checks (local, 1 Dec):** lint ✓ · typecheck ✓ · unit 262 ✓ (new: import reader 43 + files 4) · pgTAP 236 ✓ (new `s3b_concierge.test.sql`, 86) · Playwright 134 passed / 2 skipped (live-Firebase), Chromium, both phone sizes (new `concierge.spec.ts` 16; `admin.spec.ts` updated for /admin/flats + view-only file). **CI green** (WebKit iPhone 13 + Pixel 5): 124 passed, 12 skipped, no flaky (run 46472933732). Fixed on the way: Help text typed before the page finished loading was wiped on WebKit (same class as the S3a flat box) — regression test added.
- JS until idle (gzip, Pixel 5): /profile/help 157.5 (signed in) · /claim/<link> 159.0 (signed in) · / 165.9 (signed in) · /profile 165.8 (signed in) · /signin 165.6 · /signin/phone 159.2 · signed out: / 161.2, /profile 160.1. /host signed in was 171.5 KB (same on `main` before S3b: Next.js prefetching the checklist's links) — **fixed in S3c: 161.7 KB**. Earlier STATE figures for /host were signed out.

**Next:** Aditya runs the S3b test list (SEGMENTS.md) on the preview. Setup item done 1 Dec (Aditya): preview address added to Firebase → Authorized domains.
- 1 Dec, Aditya asked why Google Cloud lists two Aangan projects: `aangan-haat` ("Aangan Haat", 25 Nov — Google sign-in OAuth client) and `aangan-haat-f4031` ("aangan-haat", 28 Nov — Firebase SMS). Both in use; don't delete. Aditya to confirm the first by matching its OAuth Client ID with Supabase's Google provider.

**Legal Pack / PRD — what changes (copy across)**
- Retention table: noticeboard contact (business name, type, category, tower, mobile, first name, timings, language, date seen, admin note) — deleted with the draft after 60 days if unclaimed; on claim the mobile + first name are deleted at once; admin note kept admin-only for the life of the page. Claim links: hash only, single use, 14 days.
- Grievance policy: acknowledge within 24 h, resolve within 15 days, reference number G-NNNN, reply note shown to the person; complaints kept until account deletion (S12 to confirm a fixed period).
- Privacy notice: the noticeboard data fields above, the source (society noticeboard), the purpose (offer the owner her draft), and that nothing is public until she claims and publishes.
- PRD §5e (concierge guardrails): counts-only dashboards, phone opening logged with a reason, drafts admin-only until claimed — now enforced as built.

## S3a · Admin access + flat verification — Aditya's test (30 Nov 2026, preview)
- 1 PASS: number sign-in → add email → QR → authenticator code → console. Note: the SMS code took 4–5 s to be accepted (S2 sign-in path; on the deferred speed list).
- 2, 3, 4, 6 PASS. 5 (reject + reason + Try again) deferred by Aditya — covered by e2e; check on the phone later.
- 7 (passkey sheet "<name> · Aangan Haat"): Production only (passkeys are off on previews) → first check after the merge.
- Preview domain had to be added to Firebase → Authentication → Authorized domains (real-number SMS failed with `invalid-recaptcha-token` until then). Every new branch preview needs this for real-number sign-in.

**Follow-ups Aditya asked for (30 Nov)**
1. Change the account name from Profile — Aditya: "go name" (30 Nov). Built on branch `seg/S3a-name`: Profile → "Edit name" → same First/Last name form → "Save name" → back on Profile with "Name saved." (EN + HI). e2e `profile-name.spec.ts`.
   - Aditya: Edit name steps 1–5 **PASS** (30 Nov, preview).
   - Same branch, bug fix (Aditya couldn't remove his Face ID): once an account has an authenticator app, Supabase refuses passkey add/remove at aal1 ("AAL2 session is required to manage passkeys when MFA is enabled", `insufficient_aal`, reproduced locally). Profile now asks "Enter your authenticator code first" inline, then carries on; the after-sign-in offer is hidden for such accounts at aal1. e2e added. Workaround before merge: enter the code at /admin first.
   - Same branch, bug fix: main's CI after the S3a merge failed on iPhone/WebKit — a flat number typed before the page finished loading was wiped on hydration ("Check the flat number"). Flat box now uncontrolled (like the S2 phone box) + regression test. Branch CI green (WebKit + Pixel 5, 107 passed, no flaky). Main goes green when this merges.
2. Full UI/UX quality pass — Aditya chose **before M2**: new segment **S7b** in SEGMENTS.md (after S7, before the first real hosts).

## S3a · Admin access + flat verification — built (30 Nov 2026)
**Done (branch `seg/S3a-admin`)**
- S2b polish (first commit): the passkey sheet now reads "<first name> · Aangan Haat" (server replaces `user.name`/`displayName` in the registration options; `user.id` untouched). e2e proves Supabase still verifies it and one-touch sign-in works. Home Screen app: "Only if you turned it on before." under the Face ID button (EN + HI). SEGMENTS: S3 → S3a + S3b; listing controls → S4. Aditya's number removed from this file.
- Admin = `profile.roles` has `admin` **and** the token is aal2 **and** its TOTP step is < 12 h old. Checked in SQL (`public.is_admin()`, used by RLS and every admin function) and in the app (`src/lib/admin/rules.ts`). Admin TOTP never resets the 12-month sign-in clock.
- First admin: GitHub Action **"Grant admin"** (manual, type `grant`), number only in repo secret `FIRST_ADMIN_PHONE`, read by psql from the environment; calls `private.grant_admin_by_phone()` (exactly one account or it refuses; idempotent); `audit_log` row `admin.granted` with the account id, never the number.
- `/admin` (English only, `messages/admin.en.json`, noindex, unlinked, not behind the language screen). Anyone else gets the normal 404. Gate: add an email (phone-only accounts; see decision below) → QR + manual key → 6-digit code → console. After 12 h, or a new sign-in: code again. 10 code tries / 10 min per account.
- `audit_log`: no INSERT/UPDATE/DELETE grant to any API role (service_role included); trigger refuses UPDATE/DELETE/TRUNCATE for everyone. Viewer `/admin/audit`: newest first, filter by action. Actions: admin.granted, mfa.enrolled, verification.file_opened, verification.file_deleted, verification.approved, verification.rejected (+reason code), verification.expired.
- Resident: Profile → "Confirm your flat" (row shows the status) → tower pre-filled + flat number + MyGate / rent agreement / maintenance bill + photo or PDF. Photos: re-drawn ≤ 1600 px and re-encoded as JPEG in the browser (EXIF gone; code loads on Send). PDF ≤ 5 MB and must start with `%PDF-`. The file goes straight from the phone to private storage through a one-time upload link (never through Vercel's 4.5 MB limit); the server reserves the path and the database checks the file arrived. Statuses: Not confirmed → Under review → Flat confirmed, or Not accepted + reason (+ note) + Try again, or "Expired, please upload again". The draft checklist's flat item is live (link + status). 10 starts / hour per account.
- Admin queue `/admin`: oldest first; Open file (≤ 2-min signed link, open logged); Approve / Reject (unclear · name/flat mismatch · wrong document · other + note shown to the resident). Server deletes the file through Storage first; if that fails nothing is saved. The database refuses the decision while the file still exists. Kept: status, method, decided_at, decided_by (+ reason/note on a refusal). "file deleted ✓" + "WhatsApp resident" (wa.me, pre-filled in the resident's language; hidden if the account has no mobile).
- Flat number is written to `profile.flat_no` only on approval (and the tower set to match). Visible to the owner (RLS) and the admin (`admin_verification_list`) only. Never in public views, never to hosts.
- Retention: Vercel cron daily 03:00 IST → `/api/cron/verification-expiry` (Bearer `CRON_SECRET`, else 404) → files pending > 30 days deleted, status `expired`; unfinished uploads (> 1 day) and stray files deleted too.
- Counts (counts only, `private.auth_event_count`): verify_submitted, verify_approved, verify_rejected, verify_expired.
- Migration `20261130100000_s3a_admin.sql`. Storage bucket `verification`: private, 5 MB, image/jpeg + application/pdf; owner insert-only into the reserved path; admin read + delete; nobody lists.
- Checks: lint ✓ · typecheck ✓ · 214 unit ✓ · pgTAP 150 ✓ (new `s3a_admin.test.sql`, 61: aal2 + 12 h, append-only, storage policies, decision refused while file exists, flat never visible to another resident, expiry) · Playwright 112 passed / 2 skipped locally (Chromium, both phone sizes; new `admin.spec.ts`: email → QR → TOTP → console; upload → approve → file gone → Flat confirmed; reject + note → Hindi WhatsApp text → Try again; audit log; aal1 admin needs a code, stale code refused; 30-day job; Hindi + Bigger text; guests/residents get 404). CI also runs the flow on WebKit.
- JS until idle (gzip): /profile/flat **159.0 KB** (signed in) · /profile 159.7 · / 160.9 · /signin 161.0 · /signin/phone 159.0 · /host 153.3 · /admin 152.1 (budget 170).

**Recovery: lost authenticator (write this down)**
1. Sign in to Supabase (s.aditya.pro@gmail.com) → project aangan-haat → Authentication → Users → find your account (search your number) → open it → Multi-factor authentication / Factors → delete the TOTP factor.
2. Open /admin again → it asks you to set up a new authenticator (QR) → scan → code.
Your admin role stays; only the second step is reset. The email you added in step 1 of the set-up also works as a sign-in (email code) if SMS is down.

**Legal Pack — retention table notes (copy into the Legal Pack)**
- Flat proof document (MyGate screenshot / rent agreement / maintenance bill): deleted when the admin decides; if undecided, deleted automatically after 30 days (daily job). Never kept after a decision.
- Kept after the decision: status, method (which kind of document), decision time, who decided, refusal reason (+ the note the resident sees). The confirmed flat number stays on the profile (owner + admin only) until account deletion (S12).
- Audit log: append-only, kept for the life of the service; holds account ids and action names, never phone numbers, flat numbers or names.

- 30 Nov: Aditya deleted every hosted test account except his admin (phone) account and the Firebase test number +91 99999 00011 (pre-launch clean-up, his call; S12 still removes the test number). His Google account was deleted so its email can be added to the admin account (one email = one Supabase account); Google sign-in with that email should then link to the admin account.

**Setup items for Aditya (one at a time, after CI is green)**
1. ✓ 30 Nov (Aditya). The Grant admin workflow had to be on `main` to get a Run button: only that file was merged to main (PR #1, Aditya's OK); run #3 green, admin = account id …7b9d0bf36b4b. The main "Database migrations" run is red until S3a merges (the hosted DB already has the S3a migration; main doesn't have the file yet) — expected, harmless. Original step: GitHub → repo → Settings → Secrets and variables → Actions → New secret `FIRST_ADMIN_PHONE` = your number as 91XXXXXXXXXX. Then sign in once to the app with that number (already done), then Actions → "Grant admin" → Run workflow → type `grant`.
2. ✓ 30 Nov (Aditya). Supabase → Authentication → Emails → "Change email address": subject `Your Aangan Haat code: {{ .Token }}`, body = the same HTML as the sign-in code email (must contain `{{ .Token }}`). Needed for the add-email step.
3. ✓ 30 Nov (Aditya): TOTP enabled (default). Also switched OFF "Limit duration of AAL1 sessions" (on, it would sign the admin account out 15 min after every sign-in unless a code is entered; /admin already requires aal2 + a fresh code). Original step: Supabase → Authentication → Multi-Factor: TOTP (App Authenticator) enabled (the default).
4. ✓ 30 Nov (Aditya), Production only; takes effect with the merge deploy. Original step: Vercel → Settings → Environment Variables → `CRON_SECRET` (Production; random 48 characters). The cron runs only on Production, after merge.
5. An authenticator app on your phone (Google Authenticator, Microsoft Authenticator or 1Password).

## S2b · Passkeys — Aditya's production test, 30 Nov (allowlist, iPhone)
- Result: 2, 3, 4, 5, 7 pass once a passkey existed (added via Profile → "Add this device"). **1 FAIL:** no offer after SMS sign-in. **6:** no offer for his Google login, a separate account; expected unless its User UID is in the allowlist.
- Cause of 1, from the daily counts (pk_offer_shown 1, pk_offer_dismissed 1): on iPhone the offer opened and closed itself straight away (the tap that finished the code screen reached the sheet's backdrop), and that counted as "Not now" → hidden for 30 days.
- Fixes: the offer opens 0.7 s after Home settles; only its two buttons close it (no tap-outside / swipe); the 30-day pause starts only on a real "Not now" tap; pause key v2 resets the bad pause on his phone.
- Aditya chose **option 1**: in Safari the Face ID button shows only where Face ID was used or turned on before (hint cookie, then first); the Home Screen app always shows it (last). No more iPhone "no passkeys saved · scan QR code" sheet for people who never turned it on.
- Also fixed: after a removed passkey, the message stayed visible (the hint is now cleared in the browser, not by the server, which re-rendered the page and wiped it).
- Tests: +3 e2e (returning SMS account gets the offer; stray tap doesn't close it; no button in a tab without the hint). Locally 98 passed / 2 skipped, 201 unit.

## S2b · Passkeys — built (29 Nov 2026)
**Done (branch `seg/S2b-passkeys`)**
- Switch: server env `PASSKEYS` = off (default) | allowlist | on, `PASSKEYS_ALLOWLIST` = Supabase user IDs (`src/lib/auth/passkey.ts`). Off hides every passkey screen. Previews stay off (RP ID is production-only).
- Offer after sign-in (Home and the host draft page): bottom sheet "Sign in with Face ID or fingerprint next time?" [Turn on] [Not now]. Only if the flag allows the person, the device has Face ID / fingerprint, the account has no passkey and "Not now" wasn't tapped in the last 30 days (kept on the device). Closing it any way = Not now. Never during name/consent.
- /signin: "Sign in with Face ID / fingerprint" goes first when the device hint cookie `ah_pk=1` exists (set after turning it on or a passkey sign-in; cleared when Supabase says the passkey is gone, or when the last one is removed), otherwise last. Any failure: stays on /signin with every option, one line ("Face ID sign-in didn't work. Use a code instead." / "…was removed for this phone…" / "Too many tries…") + error code in small print.
- Profile → "Face ID & fingerprint": device type ("iPhone", "Android phone", "Computer", "iPad") + date added; Remove with a confirm sheet; "Add this device". If the list can't load it says so (never "Not turned on yet" as a guess).
- Server: `passkeySignInStart/Finish` in `src/app/signin/actions.ts`; `passkeyOfferCheck`, `passkeyRegisterStart/Finish`, `passkeyRemove` in `src/app/signin/passkey-actions.ts`; Supabase calls only in `SupabaseAuthAdapter` (fake adapter for unit tests). Per-IP limits on the start calls: sign-in 60/h, register 30/h (`private.rate_hit`). Browser half: `src/lib/passkey/webauthn.ts` (~1 KB gz, loaded on tap, no library).
- Counts: `private.phone_event_count` renamed `private.auth_event_count` (migration `20261129100000_s2b_passkeys.sql`, `auth_event_bump`; old `phone_event_bump` kept as an alias so production keeps counting until merge; drop in S12). New events: pk_offer_shown, pk_offer_accepted, pk_offer_dismissed, pk_registered, pk_register_failed, pk_signin_ok, pk_signin_cancelled, pk_signin_failed, pk_removed. Counts only.
- 12-month rule: unchanged code; it reads the passkey `amr` timestamp like any other (unit test added).
- Checks: lint ✓ · typecheck ✓ · 201 unit ✓ · pgTAP 89 ✓ (new `s2b_passkeys.test.sql`, 14) · Playwright 94 passed / 2 skipped locally (Chromium for both phone sizes; new `passkeys.spec.ts`: offer → turn on → sign out → passkey sign-in → remove → fallback; cancel; Not now + Add this device; Hindi + Bigger text; PASSKEYS=off hides everything, run against a second server on :3101 from the same build — also runs on WebKit in CI).
- JS until idle (gzip): /signin **165.0 KB with passkeys on, 161.2 off** · / 159.9 · /profile 158.6 · /signin/phone 158.8 (budget 170). Passkey pieces load only when rendered (3.9 KB button chunk) and the WebAuthn code only on tap.
- 29 Nov: the "Database migrations" Action (run #30) applied `20261129100000_s2b_passkeys.sql` to the hosted project (it runs on every seg/* push). Production keeps counting through the `phone_event_bump` alias.
- Out of scope (unchanged): passkey as second factor, autofill, admin TOTP (S3), Android (end day), custom domain.

- 30 Nov: Aditya deleted every hosted test account except his admin (phone) account and the Firebase test number +91 99999 00011 (pre-launch clean-up, his call; S12 still removes the test number). His Google account was deleted so its email can be added to the admin account (one email = one Supabase account); Google sign-in with that email should then link to the admin account.

**Setup items for Aditya (one at a time, after CI is green)**
a. ✓ 29 Nov (Aditya). Supabase → Authentication → Passkeys: enable; display name "Aangan Haat"; RP ID `aangan-haat.vercel.app`; origin `https://aangan-haat.vercel.app`. (Also confirms passkeys work on the Free plan.)
b. ✓ 29 Nov (Aditya). Vercel env `PASSKEYS=off` (Production + Preview), `PASSKEYS_ALLOWLIST` empty.
c. After the dark merge (needs Aditya's explicit OK): his user ID in `PASSKEYS_ALLOWLIST`, `PASSKEYS=allowlist` in Production, redeploy. Then the phone test in SEGMENTS.md S2b. PASS → `on`.

### Step 0 spike (29 Nov 2026)
Proved locally (Supabase CLI 3.2.0, auth server v2.198.0, supabase-js 2.118.0, Playwright Chromium virtual authenticator) with `scripts/passkey-spike.mjs`. No Supabase code and no library in the browser: plain `navigator.credentials.create/get` + ~30 lines of base64url conversion.
- Register: server (user's session cookies) `auth.passkey.startRegistration()` → options to browser → `navigator.credentials.create()` → server `auth.passkey.verifyRegistration({ challengeId, credential })` ✓
- Sign in: server (no session) `auth.passkey.startAuthentication()` → browser `navigator.credentials.get()` → server `auth.passkey.verifyAuthentication()` → session saved by @supabase/ssr as httpOnly cookie `sb-…-auth-token` ✓. Same user ID as the registered one.
- Session `amr` = `[{ method: "passkey", timestamp }]`, `aal1`. The 12-month proxy rule reads the timestamp only, so it already works.
- (a) Google user (identity `google`, `is_sso_user` false) registers ✓. The refusal "SSO users cannot register passkeys" fires only when `is_sso_user` = true (SAML SSO), checked by flipping the flag.
- (b) Phone-only user registers ✓. (c) Max **10 per account** (`too_many_passkeys`, 422; auth-server default `max_passkeys_per_user`=10). Logged-out registration refused ("Auth session missing").
- Cancel / failed Face ID → browser `NotAllowedError`, server untouched. Same device twice → browser `InvalidStateError`.
- Passkey deleted on the server but still on the phone → local auth server returns `webauthn_verification_failed` (400), **not** `webauthn_credential_not_found` (docs name it; the local version doesn't send it). Plan: treat both as "removed passkey" and clear the hint.
- (d) Free plan: Supabase docs and pricing don't list passkeys as paid or excluded; confirmed only when Aditya turns it on in the dashboard (setup item a).
- Risk noted: the auth server has its own passkey rate limit (`GOTRUE_RATE_LIMIT_PASSKEY`), counted per IP. All our calls come from Vercel's servers, same as the S2 SMS/email flows. Our own per-IP limit sits in front.

## S2 follow-up · Firebase SMS (28 Nov 2026)
**Why:** VerifyNow's SMS said "Dear Message Central User… Powered by U2opia"; fixing the brand needs a ₹3,000 / 30-day top-up. Aditya's decision: Firebase phone auth now, WhatsApp codes in V1.1.

**Done (branch `seg/S2-firebase-sms`, preview https://aangan-haat-git-seg-s2-firebase-sms-spartaadis-projects.vercel.app)**
- Same screens as S2. The browser asks Firebase to send + check the code (invisible reCAPTCHA; SMS language = app language). Firebase's code (~33 KB gz) downloads only when the person taps into the number box.
- Server (`completePhoneSignIn` / `completeAddPhone` in `src/app/signin/actions.ts`, logic in `src/lib/auth/phone-token.ts`): per-IP limit (60/h) → Firebase ID token checked with Google's public keys (jose; RS256, aud, iss, exp, iat, auth_time ≤ 10 min, phone sign-in, Indian number) → token number must equal the typed number → per-number limit (6/h) → token single use → Supabase `signInWithOtp` / `updateUser` → the Send SMS Hook stores Supabase's code and **sends nothing** → server reads it once, deletes it, `verifyOtp` → httpOnly cookies as before. No service account.
- Afterwards the browser deletes the Firebase user (Firebase keeps no numbers) — best effort.
- Firebase refuses to send → "Couldn't send the code. Sign in with Google or email instead." + both buttons (add-mobile screen: "try again in a few minutes, or ask us on WhatsApp" + WhatsApp button). EN + HI.
- Counts only (no numbers, no IPs) per day in `private.phone_event_count`: sms_sent, send_blocked, send_quota, send_too_many, send_network, send_other, code_wrong, code_expired, code_limit, token_ok, token_rejected, token_stale, phone_mismatch, token_reused, throttled_ip, throttled_number, bridge_failed. Read with SQL until the admin console (S3).
- `PhoneVerifyAdapter` = `src/lib/adapters/phone-verify` (was `sms`), env `PHONE_VERIFY_PROVIDER` = firebase (default) | verifynow (rollback; delete in S12) | fake (local Supabase only). The VerifyNow code path refuses to release a code stashed in Firebase mode.
- Migration `20261128100000_s2_firebase_sms.sql` (applied to hosted by the Action, run #17 ✓): private `rate_hit`, `used_phone_token`, `phone_event_count`, service_role-only functions, hourly sweep. pgTAP `s2_firebase_rls.test.sql` (22 checks).
- Checks: lint ✓ · typecheck ✓ · 177 unit ✓ · pgTAP 75 ✓ · Playwright 84/84 locally (Chromium both sizes; 2 live-Firebase tests skipped — they run against the preview) · JS until idle, with Firebase on: /signin 158.7 · /signin/phone 158.4 KB gz, **190.9 KB after the number box is touched** (Firebase 32.5 KB) · / 159.5. Plus Google's reCAPTCHA script (Google-hosted, not counted). Tool: `scripts/measure-js.mjs`.
- Fixed on the way: any server call during "Send" (cookie or count) briefly disabled the code box and it lost focus (1 in 12 runs). Intent cookie now set at the last step; counts go by `sendBeacon` to `/api/auth/phone-event`.

- 28 Nov: Aditya finished setup items 1–5 (Vercel env, authorized domain, Firebase test number, hook → branch preview, SMS limit 150/h). **Live Playwright test PASS against the preview** (Firebase fictional number → real Firebase → token check → hosted Supabase session, httpOnly cookies). **GitHub CI run #35 green** (iPhone on WebKit + Pixel 5). Two tests made WebKit-proof on the way (number-swap done inside the page; wait for the language save before navigating).
- 28 Nov, real-number debugging: every real number failed with `auth/invalid-recaptcha-token` (Cloud Monitoring: token_state=invalid, no risk scores; test numbers skip the check). Ruled out: our code (Chrome + WebKit both send a proper Enterprise token), Vercel/Supabase/Firebase settings, the key (SCORE, domains correct), iPhone (laptop failed too). Fixed by the Google Cloud prerequisites the Firebase toggle had not done: Identity Platform service identity created + `roles/identitytoolkit.serviceAgent`, reCAPTCHA Enterprise API enabled, SMS defense enabled under Security → reCAPTCHA → Settings; then a few minutes to propagate. Phone enforcement set to AUDIT while testing. After that: **real SMS to Aditya's iPhone, signed in** — token_state=valid, verdict=passed, risk score 0.0–0.1 (threshold 0.5). Firebase project ID is `aangan-haat-f4031`. Repeated tries trigger Firebase's temporary `too-many-requests` lock on that number (clears by itself).
- Added: Firebase's error code shown in small print under the send fallback ("Error code for support: …", never digits) — this is what found the cause.
- Aditya's phone test so far: sign-in with real number ✓ · Help → WhatsApp ✓ · deferred by Aditya: wrong code ×5, fallback (Airplane mode), Hindi SMS on a second phone, SMS wording screenshot.
- 28 Nov: phone enforcement switched back to **ENFORCE** (Aditya, Cloud Shell; threshold 0.5). Aditya: PASS for merge; deferred tests listed below. Merged to `main`.
- Deferred phone tests (do later, one sitting): wrong code ×5 → "send a new code"; fallback with Airplane mode; Hindi SMS on a second phone/network. Don't retry the same number many times in a row: Firebase locks it for a while (`too-many-requests`).
- Production verified 28 Nov (live Firebase test → signed in, httpOnly cookies).
- **29 Nov: Aditya switched the Supabase Send SMS Hook to `https://aangan-haat.vercel.app/api/auth/sms-hook` and got a real SMS code on production.** S2 follow-up closed. Next: S2b (passkeys).
- SMS as received (iPhone, sender 59029414, Google's shared sender): "730360 is your verification code for aangan-haat.vercel.app." Firebase's web template names the website; it can't be edited. It will read our own name once a custom domain exists (V1.1). Previews show the long preview address instead.


**Decisions from Aditya (28 Nov, advisor chat)**
- Next segment after this follow-up is **S2b (passkeys)**, then S3. Not S3 directly.
- Admin = the account on Aditya's mobile number (S3). Help button = Aditya's WhatsApp number, set only in Vercel as `NEXT_PUBLIC_HELP_WHATSAPP` (never written in the repo).
- Android testing happens once, at the end, on a borrowed phone. Deferred S2 re-tests (paste code, Cancel, speed) carry forward.
- ~~Before launch (S12): switch Firebase phone enforcement from AUDIT back to ENFORCE~~ — **done 28 Nov** (ENFORCE, threshold 0.5). Tune the threshold from `private.phone_event_count` + Cloud Monitoring `recaptcha/verdict_count` if > ~1 in 50 genuine sends are blocked.
- WhatsApp login codes (V1.1): can start without GST (unverified = 250 users/day); verification later via Udyam. Open risk: whether unverified accounts may send authentication templates.

**Setup items (all done 28 Nov except the post-merge hook switch)**
1. Vercel env vars (Preview + Production): NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_APP_ID, NEXT_PUBLIC_HELP_WHATSAPP; then redeploy the branch.
2. Firebase → Authentication → Settings → Authorized domains: add `aangan-haat-git-seg-s2-firebase-sms-spartaadis-projects.vercel.app`.
3. Firebase → Authentication → Sign-in method → Phone → Phone numbers for testing: +91 99999 00011, code 246810.
4. Supabase Send SMS Hook URL → the branch preview while testing; → production after merge (see report).
5. Supabase → Authentication → Rate Limits → SMS messages per hour: 30 → 150 (every phone sign-in counts there even though Supabase sends nothing).
6. Phone test (iPhone real number, second phone on another network, fallback, SMS wording) → PASS/FAIL.

**Open follow-ups from S2**
1. (replaced) Send SMS Hook URL — now item 4 above.
2. Aditya re-tests on iPhone: paste the email code ("Paste code" / long-press), "Cancel" on the name screen; speed timings.
3. (dropped 28 Nov) Message Central brand/top-up — not needed with Firebase. VerifyNow account stays for the rollback until S12.
4. Before launch (S12): delete all test accounts and test numbers (Supabase 9999900001–03, Firebase fictional +91 99999 00011 and +91 99999 00022 — added in S5, never admin or host; and the page Aditya made with 00011 on 4 Dec); drop the 1-argument `photo_start(uuid)`; delete VerifyNow code + env vars; Privacy Notice must name Google Firebase as the SMS processor.

## S2 status (25 Nov 2026)
**Done**
- Screens: first-open language screen (हिंदी / English, ≥64 px) · Welcome (3 swipe cards, Skip) · "What brings you here?" · resident journey (tower A/B → number, interests, kids' ages; kept on the phone) · host journey (type → category → basics → preview "tower, never flat"; kept on the phone) · sign-in (Google · mobile code · email code, in that order) · name · consent · add mobile (hosts must, residents may skip) · draft checklist (2 of 6; 2 of 7 for food) · Home with "Showing … near B2" · Saved / My activities empty states · Profile (tower, alerts choice, Bigger text, language, role switch, help, see welcome again, sign out) · Terms + Privacy placeholder pages.
- Consent at sign-up is account-level only: 18+ (required), Terms + Privacy (required), alerts (optional, off). Each decision is a new row in `consent` with time, purpose, wording version `draft-1`, language. Photos / batch-mates move to add-a-child (S10).
- Database (`supabase/migrations/20261125100000_s2_core.sql`): society, tower (30 seeded), profile (auto-created at first sign-in), resident_prefs, consent (+ `consent_current` view), business (drafts), `private.sms_challenge`. RLS on every table, deny by default, column grants (no self-admin, no self-verified flat, no self-publish, no back-dated consent). pgTAP: 53 checks in `supabase/tests/database/s2_rls.test.sql`.
- Sign-in, all server-side (`@supabase/ssr`, httpOnly cookies, 400 days; proxy forces a fresh sign-in 365 days after the last one). No Supabase code in the browser.
- SMS: VerifyNow can't send our code → it sends + checks its own; the Send SMS Hook (`/api/auth/sms-hook`, Standard Webhooks signature) keeps Supabase's code AES-GCM encrypted in `private.sms_challenge` (server functions only, ≤10 min, deleted on use, 5 wrong codes max, once-a-minute sweep via pg_cron); on VerifyNow "yes" the server completes Supabase's normal phone sign-in. Supabase test numbers skip the hook. Dev/CI use a fake SMS adapter (code 123456) — allowed only against a local Supabase.
- Checks: lint ✓ · typecheck ✓ · 144 unit ✓ · pgTAP 53 ✓ · Playwright 60/60 locally (Chromium for both phone sizes; CI runs iPhone on WebKit) · first-load JS 147–162 KB gz on every S2 route incl. everything loaded until idle (budget 170).

**Accounts progress**
- Item 1 Supabase (Mumbai) ✓ 25 Nov: project created; migration applied by the Action (run #2); SMS hook → seg/S2 preview URL; phone on + test numbers 9999900001–03 (code 123456); URL config + SMS limit 30/h; Vercel env (SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, SEND_SMS_HOOK_SECRET) for Production + Preview.
- Verified on the seg/S2 preview against the hosted project (25 Nov): language → tower B2 → test number 9999900001 + 123456 → name → consent → Home; Profile shows name, phone, tower B2 (towers seeded, profile trigger works); auth cookies httpOnly + Secure. Account "Test One" is a test user (remove with test numbers in S12). First redeploy didn't see the env vars until Aditya re-saved them with Preview ticked and redeployed.
- Email templates are locked by Supabase until custom SMTP exists → set them in item 3 (Gmail). Until then email sign-in sends a link, not a code (won't work in the app).

- Item 2 Google (25 Nov): client "Aangan Haat" under aanganhaat.app@gmail.com; Supabase Google provider on. First attempt failed "OAuth client was not found" — the pasted Client ID had lost its first digit; re-pasted, now opens Google's account chooser. Branding: no logo (a logo forces Google verification); home/privacy/terms links point at aangan-haat.vercel.app (live after merge). /terms and /privacy skip the first-open language screen.
- Item 2 Google ✓ (26 Nov): Aditya signed in with Google end-to-end in a Chrome Incognito window. In his normal Chrome window the Google link does nothing (works in Incognito → an extension or local site data on his laptop, not the app). Re-check on the phones. "Continue with Google" is now a plain link to /auth/google (no server action).
- Item 4 VerifyNow ✓ (26 Nov): account under aanganhaat.app@gmail.com (₹10 free credit ≈ 30 SMS; top up to ₹200–500 before residents). Vercel env MESSAGE_CENTRAL_CUSTOMER_ID + MESSAGE_CENTRAL_PASSWORD (server Base64-encodes it). Real SMS to Aditya's iPhone worked and signed him in. Sender **AD-UTOMOB-S / AX-UTOMOB-S** (prefix varies by network). Text: "Dear Message Central User, your authentication OTP is 123456. This OTP is valid for 10 minutes. Do not share it with anyone. Powered by U2opia" — brand name "Message Central User" changeable in their console (to do).
- Fixed 26 Nov: opening /signin fresh → language → it went to Welcome instead of back to sign-in (safeNext refused /signin). Now `safeReturn` for the language step + e2e test.
- Aditya's iPhone test (27 Nov): 1–5 and 7 PASS; 6 Google FAIL on iPhone ("Google sign-in didn't finish"), email PASS but pasting the code failed; no way to back out of name/consent; "Or email us" missing on Home. Fixes: code box takes the 6 digits out of any paste (no maxLength cut, not opacity:0 so iOS offers Paste) + a "Paste code" button; "Cancel" on name/consent/mobile (deletes the half-made account if consent was never given, else signs out); Google callback now shows a reason code (access_denied / verifier_missing / exchange_*) and logs it; support email on Home and host page. Google on iPhone then failed with `exchange_unknown` (verifier present, code swap refused). Fix: the service worker now never handles /auth/* or /api/* (it could make Google's one-time code reach the server twice); error codes now show Supabase's exact reason. **Re-test 27 Nov: Google sign-in PASS on iPhone** (reached Home, "Namaste, Aditya"). Paste + Cancel re-test pending.
- **Before launch (S12) checklist:** delete every test account (test numbers 9999900001–03 and Aditya's test sign-ups), remove the test numbers from Supabase, top up VerifyNow, set the SMS brand name.
- **All 4 accounts connected.** Speed re-test deferred by Aditya to the end.
- Speed pass (26 Nov, Aditya: "code → signed in ~5 s, Profile 3–4 s"). Measured from the US: code → Home 8.6 s, Home → Profile 1.5–2.4 s. Causes + fixes: (1) server ran in Washington (iad1), database in Mumbai → `vercel.json` regions ["bom1"]; (2) too many round trips → account read once per page (React cache), token verified locally (getClaims) instead of an Auth-server call, Home loads prefs in parallel, Profile reuses consents, and the last sign-in step saves the phone's answers inside the same request (no separate "Saving…" page); (3) no feedback on tap → loading skeletons, and the bottom nav now lives in a shared (resident) layout so it stays put. Toast library now downloads only when a toast is shown → every page 147–162 KB gz (honest count).
- Accounts rule (25 Nov): everything new goes under aanganhaat.app@gmail.com (ARCHITECTURE.md §8a). Supabase stays on s.aditya.pro@gmail.com; GitHub/Vercel unchanged. Support email shown in Profile + legal pages.

**Next (in this order)**
0. Aditya runs the S2 phone test list (iPhone; no Android available) and reports PASS/FAIL. Then: merge to main, switch the Supabase Send SMS Hook URL to https://aangan-haat.vercel.app/api/auth/sms-hook, re-time speed.
1. (done) Supabase project (Mumbai), in 5 small steps (a–e). Migrations are applied by the GitHub Action `.github/workflows/db-push.yml` (every push to main and seg/*, plus "Run workflow"), using repo secrets SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF, SUPABASE_DB_PASSWORD. No hand-pasted SQL.
2. Google OAuth client (aanganhaat.app@gmail.com) → 3. Gmail SMTP from aanganhaat.app@gmail.com (2-Step Verification, then app password; then the two email templates) → 4. Message Central (VerifyNow) under aanganhaat.app@gmail.com.
5. Aditya tests on iPhone + Android; fix; merge only after PASS. S2b (passkeys) not started.

**How to run S2 locally (Docker needed)**
`supabase start -x studio,storage-api,imgproxy,realtime,edge-runtime,logflare,vector,postgres-meta,supavisor` (needs `supabase/.env`, see `supabase/.env.example`), write `.env.local` from `supabase status -o env` (see the CI job), then `pnpm e2e`. Mailpit (email catcher) at http://127.0.0.1:54334 (S-RLS: moved from 54324; tests read `MAILPIT_URL`, default 54334). `scripts/ci-supabase.sh mailpit` starts without it (database-only runs). In a Claude Code cloud session Docker stops when idle: restart it with `sudo dockerd &` and `supabase start …` again. Test numbers 9999900001–05, code 123456; any other number also takes 123456 via the fake SMS adapter.

**Decisions made in S2** (also in ARCHITECTURE.md §9)
- Migrations reach the hosted project only through the "Database migrations" Action (Aditya, 25 Nov). It connects via Supabase's connection pooler (session mode, IPv4) because GitHub runners have no IPv6. It refuses edits to already-pushed migrations, and pushes migrations only (never config.toml, which holds local test settings).
- SMS bridge as above. Consent account-level only (Aditya, 25 Nov). DESIGN.md §5.5 corrected.
- Draft checklist lists every DESIGN.md §5.4 item: class shows **2 of 6** (the spec's "2/5" predates the flat step), food **2 of 7** (FSSAI). Unbuilt items are greyed, not tappable, "Coming in the next update".
- `consent.decided_at` (append-only, one row per decision) instead of granted_at/withdrawn_at; `business.category_other` + `audience` added.
- Local Supabase CLI quirk: phone sign-in needs a placeholder "enabled" SMS provider; it is never used (the hook sends everything). Phone confirmations ON (adding a number always needs a code).
- Next dev server's server-action argument logging switched off (it printed codes).
- Cookies: we set 400 days; Safari (WebKit) caps any cookie at 365 days, Chrome at 400. Each visit renews it, so "12 months since last sign-in" holds on both (CI run on WebKit confirmed the 365-day cap).
- WebKit CI caught a real bug: a number/name typed before the page finished loading was ignored and the button stayed greyed. Fixed (forms read the box on submit) + regression test that holds the page's JS back while typing.
- Resident bottom nav is a server component (keeps icon code out of the browser) → every page got lighter (home 157 → 149 KB).
- "Need help? WhatsApp Aditya" uses `NEXT_PUBLIC_HELP_WHATSAPP`; until set, WhatsApp opens with the message and asks which chat (no fake number).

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

## Next (after S2)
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
