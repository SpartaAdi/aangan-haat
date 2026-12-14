# Segment prompts

The briefs Aditya pasted to start each segment, kept word for word. Earlier segments' briefs were not saved here.

## S10d

# S10d · Host home "two taps" + Advanced switch + age ranges: Claude Code prompt

> **Paste into: BROWSER Claude Code** (desktop ran S10c; alternate accounts; never two segments at once). Fresh session in `SpartaAdi/aangan-haat` on latest `main`.
> **Paste only when:** `main` is green (CI + Database migrations) and Vercel Production shows `main`'s latest commit as Ready. (14 Dec: S10c merged `5d2ae47`, STATE `bee92fe`, both green.)
> **Before pasting (2 min, Aditya):** on the iPhone Home Screen app, signed in as the parent, alerts on → Profile › Phone alerts → **Send me a test alert**, phone locked. Tell this session in your first reply: "test alert OK", or "test alert FAIL: <the line the card showed>". Feeds Part G.
> **Flow:** plan → questions → **STOP for Aditya's OK** → build → merge on green. Phone steps wait for the full test run.
> If you near your limit, stop at a green commit and write `docs/plans/S10d-handoff.md` (task, ordered steps, context, definition of done).
> Written 14 Dec 2026. Plan: middle path (S10d → S10e resident pass + V2 polish → S11a → S11b → S13a → RLS → S12 → full phone test → audit → launch).

---

You are continuing Aangan Haat (live at aangan-haat.vercel.app; Next.js App Router on Vercel + Supabase; webpack; Serwist). Production = S1–S10c. **One Supabase database is shared by Production and previews; every push to a `seg/*` branch runs its migrations on it.**

## Why
Aditya's 13 Dec phone test: as a host he **could not find** Extra class, Enrol, Batches or "Coming up". Features exist but sit 3–5 taps deep, per page. Non-tech hosts won't hunt. This segment makes the host's weekly work reachable in ≤ 2 taps from Today, without adding a 4th tile, and adds a way to keep expert tools out of a basic host's way.

**Locked principles:** host operations first · free · bridge to WhatsApp/cash/UPI · **3 tiles on host Today, never a 4th** · platform never touches money · no fabricated data · minimal child data; flat + child name + schedule never together except for the two parties · labels state facts only.

## Rules for this session
- **Plan first:** `docs/plans/S10d-host-home.md` with (a) every host screen tagged **EXISTS / WEAKER / NEW**, (b) a **tap-count table for the top 12 host tasks, before → after** (target: weekly ≤ 2 from Today, monthly ≤ 3, dangerous ones deeper), (c) migrations, (d) test list, (e) paid cost (expect ₹0, say so). Then ask the questions in §1 and **stop**.
- Branch `seg/s10d` from `origin/main`, one PR, one green commit per part. Never commit to `main`.
- Standing rules (unchanged from `docs/SEGMENTS.md`): lint + typecheck + unit before every push · e2e waits for the real screen · step IDs first in e2e titles + `docs/PHONE-TESTS-MAP.md` row · never retry/skip/`fixme` into green · 45-min flaky rule (max 2, never privacy/RLS/money) · never overwrite an i18n key · writes via security-definer functions · `audit_log` ids/counts only.
- **Migrations additive only:** new nullable/defaulted columns, new functions, `create or replace` that only **adds** return keys. Widening a check constraint (drop + re-add wider in one transaction, every row still valid) is allowed only if the plan names it. No drops of columns/tables/indexes Production uses, no renames, no row rewrites. **Fresh local DB (`supabase db reset`) + full pgTAP before the first push; fails → stop.**
- **Page budget:** first load ≤ 170 KB gz per route; on-tap chunks ≤ 30 KB and usable < 300 ms on Fast 4G + 4× CPU. **Mark attendance may not grow.** Host Today: see Q5. Before/after table from `scripts/perf/bundle-report.mjs`.
- **Lean copy** (DESIGN.md rule from S10c): one short line per item; detail behind **"See more"**. Build one shared `SeeMore` pattern and use it on every screen you touch.
- **UI self-QA** on every UI part: `aangan-ui` checklist + screenshots at **320 px, English, Hindi, Bigger text**. Fix and re-verify before reporting.
- GitHub re-runs: your token can't. Give Aditya the run link + job name.

## 1. Before code
1. Pre-flight: `git fetch`; `main` green. Only "Backup path (local database)" red with a port error → note and continue (Part H fixes it). Anything else red → stop, tell Aditya.
2. Read `docs/STATE.md` (S6a–S10c), `docs/SEGMENTS.md` (S10d entry), `docs/PRODUCT.md`, `docs/DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/plans/S10c-fixes.md` (Part F design), `docs/PHONE-TESTS.md`, the `aangan-ui` skill, and `node_modules/next/dist/docs/` for anything you touch.
3. **Ask Aditya (each with a default; keep the 5 that matter most after reading the code):**
   - **Q1 "Your classes" on Today:** *default:* under the 3 tiles, one card per batch from **every** page, sorted by next class time, title leads with the time ("7–8:30 AM · Chess"), page name shown only when the host has 2+ pages. Three small actions per card: **Students · Edit · Extra class**. First 5 shown, then "See all".
   - **Q2 Extra class anywhere:** *default:* from each batch card and from Message; any date up to **60 days** ahead; a **second session on a class day** allowed when times don't overlap. If allowing two sessions a day needs more than an additive change, keep one per day and say so.
   - **Q3 Advanced features:** *default:* one card in Profile ("Advanced features") listing **only tools that exist today**, each with a one-line "what it does" + On/Off, **Off by default for new hosts, On for hosts who already used that tool** (no one loses anything). Propose 2–4 existing expert tools to move behind it (candidates: discounts, per-class fees, Excel export, poster/QR, make-up settings; you pick from the code + usage counts and list why). Later segments register their tools in the same list. Nudge: once a host has used the app **4 weeks AND marked attendance on 8+ days**, a one-time dismissible card on Today: "You're using Aangan a lot. Want more tools?" → Profile. Also one line at the end of host onboarding.
   - **Q4 Host / Parent pill (3.13):** *default:* small pill in the top bar showing the current mode; tap opens the existing mode switch (same as Profile). Only for people who are both host and parent.
   - **Q5 Host Today weight:** today 156.3 KB. *default:* may grow to **≤ 162 KB** for Your classes; anything bigger goes in an on-tap chunk.
   - (Decide and list yourself: sort ties, card copy, which "context links" move to the top of each screen, Hindi wording.)

## 2. Build (one green commit per part, in this order)

### Part A · Today: "Your classes" + trials always findable (3.1, 3.2, 3.5, 3.7)
- Your classes per Q1. Replaces hunting via Your page → Batches (keep that path, just not required).
- Trial requests stay visible on Today until done, including **"After the class → Enrol / Not this time"**.
- Today class cards lead with the time.

### Part B · Extra class anywhere (3.3)
- Per Q2, reusing S10b's `batch_extra_session` path and its rules (everyone in the batch expected; no absent alert on extra dates; per-class dues count it; remove via Cancel one day).

### Part C · Bottom bar + navigation (3.4, 3.6, 3.13)
- Bottom bar **always visible**, hidden only while the keyboard is open; Save buttons sit above it. Context links go at the **top** of a screen, never as changing tabs. Update DESIGN.md (this replaces the X11 rule) and the tests that assert the old rule (list them).
- Your pages: current page highlighted, smaller cards; **Close this page** at the foot of Your page (keep the 90-day confirm box).
- Mode pill per Q4.

### Part D · Mark attendance + parent view (3.8, 3.9, 3.10)
- Button reads **"Mark other {n} present"**.
- Children whose parent sent a note show **on top** (not pre-marked).
- Parent's 90-day attendance grouped by month, older months folded.
- **Mark attendance first load must not grow.**

### Part E · Advanced features switch (10.1, Q3)
- Per-profile setting (additive column or small table), read server-side so hidden tools cost no client bytes.
- Profile card, nudge card, onboarding line per Q3. Hidden tools: gone from menus, not just greyed. Turning Off never deletes data.
- pgTAP: only the owner reads/writes their switches; e2e: Off hides, On shows, existing users keep their tools.

### Part F · Age range per batch (from S10c Part F)
Build the ready design in `docs/plans/S10c-fixes.md` › Part F: nullable `batch.age_band_to` (same list minus adults; order check; equal → stored as null); save keeps the old value when an old client omits the key; read functions **add** `age_band_to` only; feed filter = any overlap; cards and class page show "Ages 5–10" (existing `ages` key, so Hindi follows).
**Aditya's decision (14 Dec): keep today's warning, don't refuse.** The trial sheet warns ("This class is for 5–10 yrs. Book anyway?") only when the child's band is outside the range. **The host's trial request shows the child's age group** next to the class range (e.g. "Age group 8–10 · class is 5–7") so the host can Decline. No new child data: the band is already stored. Existing `s10_trials` pgTAP stays valid.

### Part G · Phone alert check (read-only first)
S10c instrumented the sender; no alert has ever been delivered and no phone was subscribed. Using Aditya's test-alert result plus `push_sent` / `push_failed` / `push_gone` counters, `push_subscription` rows (origin = Production?) and Sentry: **report the evidence**. Fix only what is proven and small; anything bigger → a note for S10e. **Do not rewrite the push system.** (Two similar switches exist, Profile › Your choices "Alerts" and the phone-alerts switch; merging them is S10e, just note what you see.)

### Part H · CI fixes
- Before every `supabase start` in `.github/workflows/*`: `supabase stop --no-backup || true`, remove leftover `supabase_*` containers, check ports **54322 / 54324** (and 55322) are free; on start failure, clean up and **retry once**.
- **IST-midnight window:** tests with the midnight guard time out 23:50–00:00 IST. Make them use the fake clock (or a fixed India-date helper) so they pass at any hour. No test weakened.
- S9d-4 (first date sheet, 600 ms bound): if it failed again on S10c's merge run or fails here, apply the 45-min flaky rule.

### Part I · Tests + self-QA
e2e `tests/e2e/s10d-host-home.spec.ts`, both phones, step IDs `S10d-1…`: tap counts for the 12 tasks match the plan's "after" column; Your classes across 2 pages; trial Enrol visible on Today; extra class 60 days ahead + same-day second session (if built); bar visible except with keyboard; mode pill; "Mark other n present"; noted children on top; parent month grouping; Advanced On/Off; age range saved/shown/filtered + warning only outside range + host sees age group; Hindi + Bigger text at 320 px on every changed screen, no sideways scroll.
Screenshots (320 px, EN, HI, Bigger text) of every changed screen, attached to the PR.

## 3. Hindi
Fix Hindi only for strings **on screens you touch**. The wider leftovers (category names, Sign in, Free, Saved, Make-up, Cover, Live, Clubhouse) belong to **S10e**, unless one sits on a screen you change.

## 4. Stop conditions
Pre-flight red (other than the port clash) · plan not approved · migration fails on a fresh local DB or needs a drop/rename/rewrite · a 4th Today tile · Mark attendance grows, or Today passes the Q5 limit · any child name, flat, phone or schedule reaches a public page, feed, push, analytics or another person · a privacy/RLS/money test fails and you can't fix it · a 3rd known flake · context running out (handoff doc).

## 5. Out of scope
Resident pass for Home / My activities / Profile, V2 visual polish, the two-alert-switch merge, Hindi leftovers (**S10e**) · food/services (**S11a/b**) · insights, price helper, same UPI across pages (**S13a**) · the advanced tools themselves (CRM, campaigns, events…: post-launch) · ratings, milestones · domain switch · RLS clean-up · S12.

## 6. Done means
- PR green (CI full suite + Database migrations). Body: plan link, Aditya's answers, EXISTS/WEAKER/NEW table, tap-count table before → after, migration summary, KB table, edited tests + why, Part G evidence, Decisions I made, screenshots. **Merge on green** (merge commit, no squash, no force push); confirm Vercel Production deployed it and post-merge `main` is green.
- Docs: `docs/plans/S10d-host-home.md` (final), `docs/STATE.md`, `docs/SEGMENTS.md`, `docs/ARCHITECTURE.md` (age range, advanced switch, extra-class rules), `docs/DESIGN.md` (two-taps rule, bar always visible, SeeMore, Your classes), `docs/PRODUCT.md` (flows + screen inventory), `docs/PHONE-TESTS-MAP.md`, this prompt in `docs/PROMPTS.md`.
- Manual phone steps in `docs/PHONE-TESTS.md` › new **W13** (run in the full test): S10d-M1 do the 12 tasks on the iPhone and count taps; M2 extra class from a batch card + from Message; M3 bar with keyboard open/closed; M4 Advanced On/Off; M5 trial for a child outside the age range shows the warning, and the host sees the age group.
- Final report in plain words: what a host can now do in ≤ 2 taps, KB before/after, Part G finding, Decisions I made, anything for the pre-launch audit.


## S10c

# S10c · Fixes from Aditya's phone test (13 Dec): Claude Code prompt

> **Paste into: DESKTOP Claude Code** (browser ran S10b; alternate accounts; never two segments at once). Fresh session in the `aangan-haat` repo on latest `main`.
> **Paste only when:** `main` is green (CI + Database migrations) and Vercel Production shows `main`'s latest commit as Ready.
> **Before pasting (5 min, Aditya):** re-test the phone alert (S8-3) by marking a child **not yet marked today** as Present with the parent iPhone locked. Tell this session the result in your first reply: "alert OK" or "alert FAIL". It decides how deep Part G goes.
> If you near your limit, stop at a green commit and write `docs/plans/S10c-handoff.md` (task, ordered steps, context, definition of done).
> Written 13 Dec 2026. Plan: middle path (Aditya, 13 Dec, 22:03 IST): S10c fixes → S10d host home "two taps" → S10e resident pass + V2 polish → S11a food → S11b services → S13a host helpers → RLS → S12 → full phone test → audit → launch. **Merge on green**; phone steps wait for the full test run.

---

You are continuing Aangan Haat (repo `SpartaAdi/aangan-haat`, live at aangan-haat.vercel.app; Next.js App Router on Vercel + Supabase; webpack build; Serwist). **One Supabase database is shared by Production and previews; every push to a `seg/*` branch runs its migrations on it.** This segment is **S10c**: small fixes found in Aditya's 13 Dec phone test. **No redesign** (the "two taps" host home is S10d). If a fix starts to need a new screen or a new nav pattern, stop and leave it for S10d.

## Why (read this, it decides your trade-offs)
Each item below is a real problem a host or parent hit, or a safety gap. Ordered by risk:
- **Wrong place shown to parents.** Page creation lets a host pick **any tower** (`HostJourney.tsx` › "Where" › `TowerPicker`). Aditya lives in B2, but his Chess page says "Tower A3". After a trial Accept, the parent gets his **real** flat (B2-…). The page contradicts the address. Locked principle 8: facts only.
- **No way to remove a child's name from the demand list.** `/admin/demand` is read-only. The pre-launch "demand scrub" assumes the admin can remove a row, but today it would take SQL. Child safety (principle 7).
- **Navigation dead ends:** Message → Class cancelled → ← lands on Batches & Students, not back on Message (`time/page.tsx:55` `BackToBatches`, opened from `MessageFlow.tsx:97`). A signed-in person on a public class page has no way back to Home/Today (← only with `?from=host`).
- **Attendance can't be un-marked** after the 5-second Undo (`nextMark` flips Present ↔ Absent only).
- **Phone alerts can't be checked** by a host or parent, and one phone used by two logins silently moves alerts to the last one (`push_subscribe` "on conflict (endpoint) … set profile_id").
- **Mic:** the "Listening…" state is screen-reader only (`sr-only` in `SearchExtras.tsx`), tapping again doesn't stop it, failure is invisible, and the second use failed on Aditya's iPhone.
- **One age band per batch** (`batch.age_band`). Real classes are mixed (e.g. 5–10).
- **After a trial Accept, the parent has no one-tap way to agree details** with the host.
- **Hindi gaps + admin audit filter gaps.**

**Locked principles:** host operations first · free · bridge to WhatsApp/cash/UPI, never replace · 3 actions on host Today, **never a 4th tile** · platform never touches money · no fabricated data · child data minimal; flat + child name + schedule never together for anyone but the two parties · badges and labels state facts only.

## How this session runs
- **Plan → 3–5 questions with defaults → STOP for Aditya's answer → build.** If Aditya answers "defaults", use them. Write `docs/plans/S10c-fixes.md` first: each screen touched tagged **EXISTS / WEAKER / NEW**, the migration, the RPC/function list, the test list, paid cost (expected ₹0, say so).
- One branch **`seg/s10c`** from the latest `origin/main`, one PR, **one green commit per part**. Never commit to `main`.
- **Standing rules (every push):** lint + typecheck + unit locally before **every** push, all three green · every new e2e test waits for the **real screen, not the loading skeleton** · step IDs at the start of e2e titles + a row in `docs/PHONE-TESTS-MAP.md` · no test retried into green, skipped or `fixme`'d to pass · flaky rule: > 45 min on one flake → CI-only skip + STATE "Known flakes" (max 2), **never** for privacy, RLS or money tests · never overwrite an i18n key (add new ones, EN + HI) · writes only through security-definer functions · actions that touch student or demand data write `audit_log` (ids/counts, never names or text).
- **Migration safety (shared DB):** additive only: new columns (nullable or with defaults), new functions, `create or replace` keeping return shapes compatible with the code on Production (add keys, never remove or rename). No drops, renames or rewrites of existing rows. **Run the migration on a fresh local database (`supabase db reset`) and the full pgTAP suite before the first push. If it fails locally, stop: do not push.**
- **GitHub re-runs:** this session's token can't re-run jobs. Give Aditya the run link and job name; he presses "Re-run failed jobs".
- **Performance budget:** first load ≤ 170 KB gz per route; on-tap chunks ≤ 30 KB gz and usable < 300 ms on Fast 4G + 4× CPU; **Mark attendance and host Today may not grow** (put new code in existing on-tap chunks). Report a before/after KB table with `scripts/perf/bundle-report.mjs`.
- **Lean copy (new rule, Aditya 13 Dec):** every new line of copy is short. Detail goes behind a "More" link. Add this rule to `docs/DESIGN.md` and the copy section of the `aangan-ui` checklist.

## 1. Before you write code
1. **Pre-flight:** `git fetch origin`; latest `main` checks green. If the **only** red job is "Backup path (local database)" with a port-in-use error, note it and continue. Any other red → stop and tell Aditya the check and run link.
2. Branch `seg/s10c` from `origin/main`.
3. Read: `docs/STATE.md` (S7d student sheet, S8 push + cancel/holiday, S9 search/voice/demand, S9b mode, S10 trials, S10b), `docs/SEGMENTS.md` (standing rules), `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, `docs/PRODUCT.md`, `docs/PHONE-TESTS.md`, the `aangan-ui` skill, and the code each part names. Also the Next.js docs in `node_modules/next/dist/docs/` for anything you touch. Don't rely on memory.
4. **Ask Aditya these questions, each with its default** (keep the 5 that matter most after reading the code; the rest become "Decisions I made"):
   - **Q1 Existing pages whose tower ≠ the host's confirmed flat** (Chess = A3, Aditya = B2): *default:* never rewrite silently. Your page shows a one-time card "Your page says Tower A3. Your flat is in Tower B2. [Use B2] [It's at the clubhouse]". One tap fixes it and writes `audit_log`. A host whose flat isn't confirmed yet keeps today's picker, with the line "We'll match this to your flat once it's confirmed."
   - **Q2 Age range shape:** *default:* two pickers "From [5–7] to [8–10]" (bands in order; same band twice = today's single band). Not tick-any-boxes, because "2–4 + 11–13" means nothing. Display "Ages 5–10". Trials accept any band inside the range; search filters match any overlap.
   - **Q3 Clear a mark:** *default:* in Mark attendance, the row that opens under an Absent child (Sick · Travel · Other) gets a 4th chip **"Not marked"**. A Present child: tap → Absent → "Not marked". So any child is ≤ 2 taps from clear. Clearing sends no alert. The main one-tap marking is unchanged.
   - **Q4 Test alert:** *default:* the Phone alerts card gets **"Send me a test alert"**. It sends "Aangan test · Alerts work on this phone" to **this phone only**, max **5 a day**, no data in it. If this phone's alerts belong to another account, the card says "This phone's alerts go to another account on it. Turn on to move them here."
   - **Q5 Demand rows:** *default:* **Delete** (not hide), with a required reason chip (Child's name · Flat or phone · Other). Fresh authenticator code, as for other admin writes. `audit_log` gets `demand.deleted` + reason code (never the text). Data minimisation beats keeping a hidden copy.
   - (Decisions you make and list: exact Hindi wording; mic copy; the ← target rules.)

## 2. Build (one green commit per part)

### Part A · Tower locked to the confirmed flat (+ Q1 card)
- Page creation "Where": two chips **"At my home (Tower {code})"** (tower from `profile.tower_id` when `flat_status` is confirmed) and **"Clubhouse"**. No `TowerPicker` when the flat is confirmed. Same on any screen that edits a page's location.
- Server-side: the create/update function refuses a `tower_id` that differs from the owner's confirmed tower (location `tower`). Existing rows are untouched (Q1 card fixes them on tap).
- Q1 card on Your page (server-rendered), RPC `host_page_location_fix(page, 'mine' | 'clubhouse')` + `audit_log`.
- pgTAP: another tower refused for a confirmed host; clubhouse always allowed; the fix RPC owner-only; the unconfirmed host still works.

### Part B · Navigation fixes
- **Message → Cancel one day / Change time / Holiday:** opened from Message, ← returns to Message (pass an origin param, validated against a short allow-list, never a free URL). Opened from the batch, ← returns to the batch, as today.
- **Public class page when signed in:** a ← in the top bar. Same-site history → back; otherwise Today (host view) or Home (resident view). Signed-out visitors: unchanged.
- e2e for both, both phones.

### Part C · Attendance: clear a mark (Q3)
- Use the existing save path with status `null` (Undo already sends it). Add the "Not marked" chip in the reason row. The code lives in the existing on-tap chunk: **Mark attendance first load must not grow**.
- Push: clearing never sends an alert. Check `system_push_attendance` simply finds no row (pgTAP if anything changes).
- Per-class dues follow automatically (fee × present). Add a test that a cleared Present lowers the due.

### Part D · Phone alerts: test button + "another account" line (Q4)
- New server action → RPC that returns only the **caller's** subscription for the endpoint this phone sends; sends the fixed test payload via the existing sender; rate limit 5/day per profile (`rate_limit_hit`); counts event `push_test` (no PII).
- AlertsCard shows the "another account" line when the browser has a subscription but `push_device_on` returns false.
- e2e with the existing fake push adapter; unit test for the payload (no names).

### Part E · Mic (Bolo) fixes
- Visible status under the search box while listening: **"Listening… say what you need. It stops on its own."** Tap the mic again = stop (`abort`). On failure, a visible line **"Didn't catch that. Tap the mic to try again."**, which clears on the next tap.
- **Second-use failure on iPhone (unconfirmed cause):** investigate before changing anything: WebKit `webkitSpeechRecognition` needs `start()` inside the tap (check whether the `await import("./speech")` before `start()` loses the user gesture); previous instance not fully ended; Home Screen app vs Safari. Use the WebKit Playwright project where it helps and write what you found in STATE. Likely fix: preload the speech module when the search box gets focus, create the recogniser synchronously in the click handler, and `abort()` any earlier instance.
- Home first load must not grow (status text server-rendered or in the on-tap chunk).

### Part F · Age range per batch (Q2)
- Migration: `batch.age_band_to text null` with the same check list as `age_band` (null = single band); a check that `age_band_to` is not earlier than `age_band`. Update `batch_save` and every read path that shows or filters age (public page, feed cards, filters, trial band check `trial_request` "band", parent My activities, Excel) to treat the batch as the range. Return shapes: add keys only.
- Edit batch: "From / to" pickers per Q2. Display "Ages 5–10" (EN) and the natural Hindi form.
- pgTAP + e2e: range saved and shown; trial with a band inside the range accepted, outside refused; a filter for 8–10 finds a 5–7→8–10 batch; adults stay a separate choice (no range with adults).

### Part G · Phone alert check (depth depends on Aditya's retest)
- **"alert OK":** add one line to STATE ("one present alert per child per day, by design; S8-3 failed in the 13 Dec test because the child was already marked that day") and add that rule to the parent-facing Help text in lean form ("You get one 'present' alert per class per day.").
- **"alert FAIL":** find the cause before Part D ships: Vercel runtime logs + Sentry for `push attendance` / `push targets` errors at that time, `push_subscription` row for P1's endpoint (origin matches Production?), `last_ok_at`, and the sender's response codes. Report evidence; fix only what's proven.

### Part H · Small fixes
1. **Parent's accepted-trial card:** "WhatsApp {host}" button (the host's number is already shown to signed-in residents; no new data). Never give the parent's phone to the host.
2. **Hindi:** `roster.cardCount` gets a singular/plural form ("1 स्टूडेंट" / "2 स्टूडेंट्स"); `profile.title`, `profile.settings`, `nav.profile` and the "Host states" labels (`page.editStates`, `states.title`, `pub.hostStates`) in Devanagari Hinglish per DESIGN.md (new keys if the old ones are used elsewhere; never overwrite). Grep `messages/hi.json` for any other value that is plain English with no Devanagari, list them in the PR, and fix the obvious ones.
3. **Admin demand delete (Q5):** `admin_demand_delete(id, reason)` (admin + fresh code), button per row on `/admin/demand`, `audit_log` `demand.deleted`. pgTAP: non-admin refused; row gone; audit row has no text.
4. **Admin audit filter:** replace the hand-kept `ACTIONS` list in `src/app/admin/audit/page.tsx` with a complete list, and add a unit/pgTAP test that fails when a migration writes an `audit_log` action missing from it (`page.*`, `photo.*`, `notice.*`, `fees.exported`, `demand.deleted`, …).

### Part I · Domain readiness (plan only, nothing switched)
Aditya will buy a domain (e.g. aanganhaat.com) before launch. **Don't buy or switch anything.** Write `docs/plans/custom-domain.md`: every place the origin is used (Firebase authorized domains + SMS text, reCAPTCHA, Supabase auth redirect URLs, passkey RP ID, which forces passkeys to be re-created once, push subscription `origin` + the origin guard, VAPID, PostHog/Sentry, OG URLs, the manifest, legal pages, `wa.me` texts, env vars), the order of steps, what users notice, and the cost (domain price: Aditya checks; Vercel domain on Hobby: ₹0). Grep for hard-coded `aangan-haat.vercel.app` and replace any with the config value (code change allowed, behaviour unchanged).

### Part J · Tests
e2e `tests/e2e/s10c-fixes.spec.ts`, both phones, step IDs first:
`S10c-1` new page: "At my home (Tower B2)" / Clubhouse only; another tower refused by the server. `S10c-2` Q1 card fixes an A3 page in one tap. `S10c-3` Message → Class cancelled → ← back on Message; from the batch → ← back on the batch. `S10c-4` signed-in on a public page → ← lands correctly (host and resident view); signed out unchanged. `S10c-5` Absent → "Not marked" clears; Present → Absent → "Not marked"; per-class due drops; no alert. `S10c-6` Test alert sends to this phone only, 6th in a day refused; the "another account" line shows after a second login on the same browser. `S10c-7` mic states visible (listening / failed / stop) with a mocked recogniser; works twice in a row. `S10c-8` age range saved, shown, filtered; trial band check. `S10c-9` parent accepted trial shows "WhatsApp {host}". `S10c-10` admin demand delete + audit row. `S10c-11` Hindi + Bigger text at 320 px on every changed screen, no sideways scroll.
Update `docs/PHONE-TESTS-MAP.md`. Full suite green; list every existing test you edited and why (never weaken privacy/RLS/money).

### Part K · UI self-QA (before saying done)
`aangan-ui` checklist + screenshots at **320 px, English, Hindi, Bigger text** of: page creation "Where", the Q1 card, Mark attendance with the "Not marked" chip, the Phone alerts card (test button + another-account line), the mic listening + failed states, Edit batch age range, a feed card with a range, the parent's accepted-trial card, `/admin/demand` with Delete. Fix and re-verify. Attach to the PR.

## 3. Stop conditions
Pre-flight red (other than the port clash) · plan not approved · the migration fails on a fresh local DB · a migration would drop/rename/rewrite or change a return shape Production reads · a fix needs a new screen, a new nav tab or a 4th Today tile (→ S10d) · Mark attendance, host Today or Home first load grows · any child name, flat, phone or schedule reaches a public page, feed, OG image, push text, analytics or another person · the parent's phone would reach the host · a privacy/RLS/money test fails and you can't fix it · a 3rd known flake · context running out (handoff doc).

## 4. Out of scope (later segments)
Host home "two taps" redesign, "Your classes" list, extra class from anywhere + same-day second session, bottom bar always visible, Host/Parent mode pill, current-page highlight + Close from Your page, Advanced-features switch (**S10d**) · resident pass + V2 polish (**S10e**) · food/services (**S11a/b**) · same UPI across pages, insights, price helper (**S13a**) · ratings, milestones (after launch) · actually switching the domain · RLS clean-up · S12.

## 5. Done means
- PR green (CI full suite + "Database migrations"); body: plan link, Aditya's answers, EXISTS/WEAKER/NEW table, migration summary, KB before/after table, edited tests, "Decisions I made", the mic investigation result, screenshots. **Merge on green** (merge commit, no squash, no force push); confirm Vercel Production deployed it and post-merge `main` is green.
- Docs: `docs/plans/S10c-fixes.md` (final), `docs/plans/custom-domain.md`, `docs/STATE.md` (S10c section + Current segment + the push once-a-day note), `docs/SEGMENTS.md` (S10c as built; add S10d, S10e, S11a, S11b, S13a, RLS, S12 order per the middle path), `docs/ARCHITECTURE.md` (age range column, new RPCs, tower rule), `docs/DESIGN.md` (lean copy rule, "Where" chips, age range display), `docs/PRODUCT.md` (flows + screen inventory), `docs/PHONE-TESTS-MAP.md`, this prompt in `docs/PROMPTS.md`.
- **Manual phone steps** in `docs/PHONE-TESTS.md` › Your walk, new row **W12** (run after S10e, with the other deferred tests): **S10c-M1** mic twice in a row on the iPhone Home Screen app, Allow and Don't Allow; listening/stop/failed lines visible. **S10c-M2** "Send me a test alert" with the phone locked arrives; then sign in as another account on the same phone → the "another account" line shows. **S10c-M3** Message → Class cancelled → ← returns to Message. **S10c-M4** Mark attendance: clear a mark (both paths), Hindi + Bigger text. **S10c-M5** Q1 card fixes Chess's tower; the class page then shows Tower B2.
- Final report to Aditya in plain words: what a host and a parent can now do, KB before/after, Decisions I made, the mic finding, anything for the pre-launch audit.


## S10b

# S10b · Extra class today (one-off class) + retire the v1 roster functions: Claude Code prompt

> **Paste into: BROWSER Claude Code** (desktop ran S10; alternate accounts; never two segments at once). Fresh session in the `aangan-haat` repo on latest `main`.
> **Paste only when:** S10 PR #13 is **merged** and `main` is **green** (CI + Database migrations), and Vercel Production shows the S10 merge commit as Ready. If the S9b "Saved tap" speed test flakes again on #13, it becomes a known flake under the 45-min rule (CI-only skip, STATE "Known flakes" 1 of 2) and the merge goes ahead.
> If you near your limit, stop at a green commit and write `docs/plans/S10b-handoff.md` (task, ordered steps, context, definition of done).
> Written 13 Dec 2026. New approach: no pilot. Aditya finishes the segments, phone-tests everything himself (PHONE-TEST-RUN), polishes, then launches to the whole society. **Merge on green**; phone steps wait for the full test run.

---

You are continuing Aangan Haat (repo `SpartaAdi/aangan-haat`, live at aangan-haat.vercel.app; Next.js App Router on Vercel + Supabase; webpack build; Serwist). **One Supabase database is shared by Production and previews; every push to a `seg/*` branch runs its migrations on it.** This segment is **S10b**: the two items S10 moved here (`docs/SEGMENTS.md` › S10b, `docs/STATE.md` › S10).

## Why (read this, it decides your trade-offs)
- **Bug being fixed:** S9c's "Add a class today" opens Edit batch with today's weekday ticked. A host who wants one extra Saturday class ends up with a class **every** Saturday: students expected weekly, attendance gaps, per-class dues and seat counts wrong from then on. That is silent data damage for a non-tech-savvy host. S10b makes it a **one-off class on one date**.
- **Legal hygiene:** S10 put the consent box on `/join` and "Yes, that's us" through new `roster_invite_accept_v2` / `roster_match_answer_v2`. The old v1 functions (no consent) stayed callable so Production kept working between migration and merge. Once Production runs S10 code, **nobody should be able to link a child without consent**: the v1 functions must stop being callable.
- **Locked principles:** host operations first; 3 actions on host Today, **never a 4th tile**; radically simple; platform never touches money (per-class dues follow presence automatically, nothing new to pay); child data minimal; flat + child name + schedule never together for anyone but the two parties.

## How this session runs
- **Plan → 3–5 questions with defaults → STOP for Aditya's answer → build.** If Aditya answers "defaults", use them. Write `docs/plans/S10b-extra-class.md` first: each screen tagged **EXISTS / WEAKER / NEW**, the migration, the RPC/function list, the test list, paid cost (expected ₹0, say so).
- One branch **`seg/s10b`** from the latest `origin/main`, one PR, one green commit per part. Never commit to `main`.
- **Standing rules (every push):** lint + typecheck + unit locally before **every** push, all three green · every new e2e test waits for the **real screen, not the loading skeleton** · step IDs at the start of e2e titles + a row in `docs/PHONE-TESTS-MAP.md` · no test retried into green, skipped or `fixme`'d to pass · flaky rule: > 45 min on one flake → CI-only skip + STATE "Known flakes" (max 2), **never** for privacy, RLS or money tests · never overwrite an i18n key (add new ones, EN + HI) · writes only through security-definer functions · host actions that touch student data write `audit_log` (ids/counts, never names).
- **Migration safety (shared DB):** additive only: new table, new functions, `create or replace` of read functions **keeping their return shape compatible** with the code on Production (add keys, never remove or rename). No drops, no renames, no rewrites of existing rows. **Run the migration on a fresh local database (`supabase db reset`) and the full pgTAP suite before the first push. If it fails locally, stop: do not push.** The one non-additive step (revoking v1, Part B) is a `REVOKE EXECUTE`, reversible with a `GRANT`, and runs only after the Production check in Part B.
- **GitHub re-runs:** this session's token can't re-run jobs. If a job needs a re-run, give Aditya the run link and the job name; he presses "Re-run failed jobs".
- **Performance budget (adopted 13 Dec):** first load ≤ 170 KB gz per route; each on-tap chunk ≤ 30 KB gz and usable < 300 ms on Fast 4G + 4× CPU; soft target ≤ 155 KB for Mark attendance and host Today (both already above it: **neither may grow**; render extra-class info server-side). Report a before/after KB table with `scripts/perf/bundle-report.mjs`.

## 1. Before you write code
1. **Pre-flight:** `git fetch origin`; latest `main` checks ("CI", "Database migrations") green, and S10 (PR #13) is in `main`. If the **only** red job is "Backup path (local database)" with a port-in-use error, note it and continue. Any other red → stop and tell Aditya the check and run link.
2. Branch `seg/s10b` from `origin/main`.
3. Read: `docs/STATE.md` (S10 incl. "Decisions I made" and "Before launch"; S9c Decision 1 and V-9; S8 cancel/holiday; S6a/S6b make-ups and seats; S7 per-class dues), `docs/SEGMENTS.md` (S10, S10b + standing rules), `docs/plans/S10-trials.md` (Q9 as planned), `docs/ARCHITECTURE.md` (data model: `batch_cancel`, `batch_time_change`, `expected_students`, dues; decision log 13 Dec on v1/v2), `docs/DESIGN.md`, `docs/PRODUCT.md`, the `aangan-ui` skill, the current code (`src/app/host/today/page.tsx`, `src/app/host/today/add/page.tsx`, `BatchForm.tsx`, Mark attendance, the parent class page, the Message flow step 2), and the Next.js docs in `node_modules/next/dist/docs/` for anything you touch. Don't rely on memory.
4. **Ask Aditya these questions, each with its default** (pick the 5 that matter most after reading the code; the rest become "Decisions I made"):
   - **Q1 Which date:** the sheet opens on **today**, with a small "Another day" that allows any date in the **next 14 days** (hosts often plan a Saturday extra in advance and need to tell parents ahead). A date where that batch already has a class → "Sat 14 Dec already has this class." *Default: yes.*
   - **Q2 Flow:** Today (no class today) → **"Extra class today"** (replaces "Add a class today") → pick batch (1 batch = 0 taps) → time, prefilled with the batch's usual time, end = start + usual length → **Save** → Message step 2 opens prefilled ("Extra class: {batch} · Sat 14 Dec, 5–6 PM"), exactly as Cancel one day does; the host can skip it. Under the button, a quiet link **"Add {day} every week instead"** opens today's Edit batch flow (S9c behaviour). *Default: yes (Aditya approved this flow on 12 Dec).*
   - **Q3 Who is expected:** every **active** student of the batch is expected on the extra date (not only those whose weekdays include it); no make-ups and **no free trials** on extra dates in V1 (V1.1). *Default: yes.*
   - **Q4 Money:** monthly-fee batches: nothing changes. Per-class batches: the existing rule (fee × present) counts the extra date automatically, like any class day. Nothing new to pay, no new screen. *Default: yes.*
   - **Q5 Undo:** an extra class is removed with the existing **Cancel one day** (Message → Class cancelled on that date): it deletes the extra-session row (doesn't create a `batch_cancel`) and offers the cancel message. If attendance is already marked on it, refuse with the same red line as other attendance-locked edits. *Default: yes.*
   - **Q6 Where it shows:** host Today (that date), Mark attendance (that date, list = Q3), the parent's class page + My activities ("Extra class · Sat 14 Dec, 5–6 PM"), `/updates` via the message the host sends. The **public page and feed do not show it** (no "next class" change; keeps schedules off public surfaces). *Default: yes.*

## 2. Build

### Part A · Data (one migration, additive)
- `batch_extra_session(id, batch_id, session_date, start_time, end_time, created_by, created_at, unique(batch_id, session_date))` + index on `(batch_id, session_date)`; RLS on, privileges like `batch_cancel` (read via functions/allowed selects, writes **only** via security-definer RPCs). Session date in **IST**, `session_date >= today_ist` and `<= today_ist + 14`.
- RPCs: `host_extra_session_create(batch_id, date, start, end)` (owner check; page live; batch active; refuses a date the batch already runs, a cancelled date is allowed and becomes the extra), `host_extra_session_remove(id)` (refuses if attendance exists). Both write `audit_log`.
- Read paths that must include extra dates (`create or replace`, same return shape + new keys only): `expected_students` (Q3), host Today's sessions, Mark attendance's session list/date sheet, parent class page "next class" + My activities, per-class dues calculation, S8 attendance push (it follows marks, so check it simply works). **Not** `trial_slots`, the public page or the feed (Q3, Q6).
- pgTAP for every RPC and RLS rule: another host can't create/remove/read; a parent sees only their child's batch's extra dates; anon sees none; weekdays of the batch are unchanged after create; per-class due counts a present on an extra date; monthly due unchanged; remove refused after a mark; date outside 0–14 days refused; IST boundary at 23:30 IST.

### Part B · Retire v1 roster functions
1. `grep` the repo: no code path calls `roster_invite_accept` or `roster_match_answer` (v1) any more; only the `_v2` functions.
2. **Production check:** confirm Vercel Production's current deployment is the S10 merge commit or later (Vercel dashboard/API or the deployed build id). If you can't confirm it, stop this part and ask Aditya.
3. Migration: `revoke execute on function public.roster_invite_accept(...), public.roster_match_answer(...) from anon, authenticated, public;` (exact signatures from the S5/S8 migrations). **No DROP** (a GRANT can undo it). Update the ARCHITECTURE decision log.
4. pgTAP: `authenticated` and `anon` can't execute v1; v2 still works and still requires consent.
5. Remove any dead client code or i18n keys that only served v1 (keep the keys if anything else uses them).

### Part C · Host + parent screens
- Today: "Add a class today" → **"Extra class today"** + quiet "Add {day} every week instead" (Q2). Still exactly **3 tiles**. If today already has a class, the button stays hidden as now; "Another day" is reachable from the sheet only.
- Extra class sheet (or page, whichever keeps Today's first load unchanged): batch → date (Q1) → time → Save → "Extra class added for Sat 14 Dec." → Message step 2 prefilled.
- Mark attendance on an extra date: header line "Extra class" (server-rendered; **no new client JS on this route**).
- Parent: class page + My activities line "Extra class · Sat 14 Dec, 5–6 PM"; Hindi wording natural.
- Copy EN + HI, new keys only.

### Part D · Tests
e2e `tests/e2e/s10b-extra-class.spec.ts`, both phones, step IDs first in titles:
`S10b-1` (= old S10-10) Today with no class → Extra class today → 1 batch, 0 taps → Save → batch weekdays **unchanged** (Edit batch shows the same days); Today and Mark attendance show the class; parent class page shows "Extra class · …". `S10b-2` Message step 2 opens prefilled after Save; skip works. `S10b-3` "Add {day} every week instead" still opens Edit batch with the day ticked (S9c-13 behaviour preserved, update that test only if its button label moved). `S10b-4` per-class batch: mark present on the extra date → the parent's due rises by one class fee; monthly batch: unchanged. `S10b-5` Cancel one day on the extra date removes it; after a mark, refused with the red line. `S10b-6` date already a class day → refused message; another host / another parent / anon never see it (network responses). `S10b-7` v1 roster functions refused for a signed-in user (direct RPC call); `/join` + "Yes, that's us" still work with the consent box. `S10b-8` Hindi + Bigger text at 320 px on every new/changed screen, no sideways scroll.
Update `docs/PHONE-TESTS-MAP.md` (S10-10 → S10b-1). Full suite green; list every existing test you edited and why (never weaken privacy/RLS/money).

### Part E · UI self-QA (before saying done)
`aangan-ui` checklist + screenshots at **320 px, English, Hindi, Bigger text** of: Today with "Extra class today", the extra-class sheet (today and "Another day"), Message step 2 prefilled, Mark attendance on an extra date, parent class page + My activities line. Fix and re-verify. Attach to the PR.

## 3. Stop conditions
Pre-flight red (other than the port clash) · plan not approved · the migration fails on a fresh local DB · a migration would drop/rename/rewrite or change a return shape Production reads · Production not confirmed on S10 before the revoke · a 4th Today tile would be needed · Mark attendance or host Today first load grows · any child name, flat or schedule reaches a public page, feed, OG image, push text, analytics or another person · a privacy/RLS/money test fails and you can't fix it · a 3rd known flake · context running out (handoff doc).

## 4. Out of scope
Make-ups or trials on extra dates (V1.1) · recurring "every other week" patterns · showing extra classes on the public page or feed · new fees or payment screens · S11 food · S12 launch hardening (export, deletion, consent withdrawal) · overlapping-RLS clean-up (own segment before launch) · visual polish (V2) · admin console clean-up (V1.1).

## 5. Done means
- PR green (CI full suite + "Database migrations"); body: plan link, Aditya's answers, EXISTS/WEAKER/NEW table, migration summary (incl. the REVOKE and how to undo it), KB before/after table, edited tests, "Decisions I made", screenshots. **Merge on green** (merge commit, no squash, no force push); confirm Vercel Production deployed it and post-merge `main` is green.
- Docs: `docs/plans/S10b-extra-class.md` (final), `docs/STATE.md` (S10b section + Current segment), `docs/SEGMENTS.md` (S10b as built), `docs/ARCHITECTURE.md` (table, RPCs, read paths, v1 revoke in the decision log), `docs/DESIGN.md` (extra-class sheet), `docs/PRODUCT.md` (flow + screen inventory), `docs/PHONE-TESTS-MAP.md`, this prompt in `docs/PROMPTS.md`.
- **Manual phone steps** in `docs/PHONE-TESTS.md` › Your walk, new row **W11** (after all segments; host phone + parent phone): **S10b-M1** Host on a non-class day: Extra class today → Save → message to parents → the parent phone shows "Extra class · …" on the class page. **S10b-M2** Mark attendance on that date: tap present/absent → Undo works → the parent gets the S8 alert as on a normal day; then Edit batch shows the weekdays unchanged. **S10b-M3** Hindi + Bigger text: the sheet and the parent line read naturally, nothing cut off. **S10b-M4** Open an old invite link signed in as the test parent → consent box → link works (v1 retired, v2 path fine).
- Final report to Aditya in plain words: what a host can now do, what changed for parents, KB before/after, Decisions I made, anything for the pre-launch audit.

## S10

A previous S10 session was started and stopped early. First check whether a seg/s10 branch or any S10 migration already exists. If yes, report it before doing anything else.

## S10 · Free trials + parental consent (+ one-off class, photo count): Claude Code prompt

> **Paste into: DESKTOP Claude Code** (browser ran S9d; alternate accounts; never two segments at once). Fresh session in the `aangan-haat` repo on latest `main`.
> Paste only when **`main` is green** (CI #255 on `fb97acc` was red on the "Backup path (local database)" port clash; Aditya presses "Re-run failed jobs" first). If you near your limit, stop at a green commit and write a handoff doc in `docs/plans/S10-handoff.md`.
> Written 13 Dec 2026. Prod = S1–S9d on `fb97acc`. New approach (13 Dec): no M2 pilot. Aditya finishes all segments, phone-tests everything himself, polishes, then launches to the whole society. **Merge on green**; phone steps wait until after all segments.

---

You are continuing Aangan Haat (repo `SpartaAdi/aangan-haat`, live at aangan-haat.vercel.app; Next.js App Router on Vercel + Supabase; webpack build; Serwist). **One Supabase database is shared by Production and previews; every push to a `seg/*` branch runs its migrations on it.** This segment is **S10 · Free trials + parental consent**, plus two small data changes that S9c deferred.

### Why (read this, it decides your trade-offs)
- Discovery (S9) ends at "WhatsApp the host". S10 makes the next step one tap: a resident books a free first class, the host accepts in a tap, and the address appears only then. This is the PRD's Stage 4 (Trial) and the bridge from "found it" to "enrolled".
- **Locked principles:** host operations first; free; bridge to WhatsApp (never replace it); 3 actions on host Today, no 4th tile; **platform never touches money** (a trial is free; after converting, the existing S7 dues + host-UPI flow applies, nothing new); never fabricate data; **child data minimal**: first name + age band only, never surname, DOB, school, photo; **flat + child name + schedule never together for anyone but the two parties**; hosts never see a parent's flat; badges state facts only.
- **Legal (LEGAL.md §5 rows 3–4, §8):** "verifiable parental consent before processing a child's data" is the main open gap. Today the host types a child's name before the parent agrees to anything (interim cover: the host notice in LEGAL §4.4). S10 is where consent screens arrive. **The lawyer hour (LEGAL §7, Q1–Q3) has not happened yet**, so build the conservative design below and keep every consent wording in **one versioned place** (`text_version`, e.g. `child-1`) so the lawyer's changes are copy-only, not schema.
- What already exists (verify, don't rebuild): My activities (`/activities`) and the parent class page show attendance, dues (UPI pay + "I've paid"), notices and updates (S6b, S7, S8); enrolment status `trial` exists and counts toward seats; trial students get no dues; `consent` table with `text_version` + `locale`; S8 push + `/updates`; `/join/<key>` invites + the "Yes, that's us" card; `ARCHITECTURE.md` already sketches `trial_request(id, batch_id, parent_profile_id, child_first_name, age_band, status, slot)`.

### How this session runs
- **Plan → 3–5 questions with defaults → STOP for Aditya's answer → build.** If Aditya answers "defaults", use them. Write `docs/plans/S10-trials.md` first: each screen tagged **EXISTS / WEAKER / NEW**, the migration, the RPC list, the test list, paid cost (expected ₹0, say so).
- One branch **`seg/s10`** from the latest `origin/main`, one PR, one green commit per part. Never commit to `main`.
- **Standing rules (every push):** lint + typecheck + unit locally before **every** push, all three green · every new e2e test waits for the **real screen, not the loading skeleton** · step IDs at the start of e2e titles + a row in `docs/PHONE-TESTS-MAP.md` · no test retried into green, skipped or `fixme`'d to pass · flaky rule: > 45 min on one flake → CI-only skip + STATE "Known flakes" (max 2), **never** for privacy, RLS or money tests · never overwrite an i18n key (add new ones, EN + HI) · writes only through security-definer functions · every admin/host action that touches child data writes `audit_log` (counts/ids, never names).
- **Migration safety (shared DB):** additive only (new tables, new columns with defaults, new functions, widened `check` constraints). No drops, no renames, no data rewrites of existing rows. A preview must never push to a Production phone (keep S8's origin guard on every new push).

### 1. Before you write code
1. **Pre-flight:** `git fetch origin`; latest `main` checks ("CI", "Database migrations") green. If the **only** red job is "Backup path (local database)" with a port-in-use error, note it and continue (infra, not code). Any other red → stop and tell Aditya the check and run link.
2. Branch `seg/s10` from `origin/main`.
3. Read: `docs/STATE.md` (S5 roster, S6b notices, S7 fees, S8 push/`/updates`/"Yes, that's us", S9c "Decisions I made" 1 and Known gaps, S9d), `docs/SEGMENTS.md` (S10 + standing rules), `docs/ARCHITECTURE.md` (§ data model, decision log, security items 12–15), `docs/DESIGN.md` (S-09 listing page, StickyCTA, §6 Home/Profile order), `docs/PRODUCT.md`, `docs/legal/LAWYER-CHECKS.md`, the `aangan-ui` skill, and the Next.js docs in `node_modules/next/dist/docs/` for anything you touch (server actions, forms). Don't rely on memory.
4. **Ask Aditya these questions, each with its default** (pick the 5 that matter most after reading the code; the rest become "Decisions I made"):
   - **Q1 Who offers trials:** a per-page switch "Offer a free first class" on Your page (class pages only), **off** until the host turns it on; when off, the page keeps today's WhatsApp button. *Default: yes, off by default; the host journey asks once ("Offer a free first class? Yes / Not now").*
   - **Q2 Slot choice:** the resident picks a batch, then one of its **next 3 class dates** within 14 days (skipping cancelled days and holidays, using one-day time changes), only dates with a seat left. Button text "Book free trial · Thu 4:30 PM" uses the soonest open slot. *Default: yes.*
   - **Q3 Who the trial is for:** batch age band `adults` → "For me" (no child fields); otherwise "For my child": child **first name** (1–30 chars) + age band (pre-set to the batch's band; a different band shows "This class is for 5–7 yrs. Book anyway?"). Saved children are offered next time (pick, don't retype). *Default: yes.*
   - **Q4 Parental consent wording (versioned `child-1`, EN + HI):** one unticked box, required: "I'm {child}'s parent or guardian. I agree that Aangan keeps {child}'s first name and age group, and shares them with {host} for this trial. Attendance is kept only if we join. I can remove us any time." + link to Privacy. Logged in `consent` (new purpose `child_data`, `text_version`, `locale`, the child id). **Also shown on `/join/<key>` and on the "Yes, that's us" card before linking** (closes the "host entered the child first" gap for every parent who signs in). *Default: yes on all three screens; the lawyer may change the words before launch.*
   - **Q5 Host side:** a "Trial requests" card on Today **above the 3 tiles, only while requests are waiting** (same style as "From parents"; never a 4th tile) → one screen with Accept / Decline per request. Host sees: child first name, age band, parent first name, batch, date. Never the parent's flat or tower. Push to the host on a new request; push to the parent on accept/decline. *Default: yes.*
   - **Q6 Address reveal:** after Accept, the parent sees the host's **tower + flat**, the time, and the host's optional "What to bring" note (≤ 140 chars, set once per page). Shown on the trial card in My activities and in `/updates`, from Accept until **7 days after the trial date**, then hidden; stays visible while the child is an active student; hidden again after they leave. Never on the public page, OG image, push text, WhatsApp text, exports or analytics. *Default: yes.*
   - **Q7 After the trial:** host taps **Enrol** (→ existing student + enrolment `active` from that date; S7 dues start as today) or **Not this time** (→ request closed, child data deleted at once unless the child is already a student elsewhere with this host). Unanswered requests expire at the slot's start (parent sees "{host} didn't answer in time. WhatsApp {host}?" with the existing WhatsApp button). An accepted, unconverted trial ends 7 days after its date: its data is deleted then (not kept 90 days: no attendance was taken beyond that one class). *Default: yes.*
   - **Q8 Limits:** max 3 open requests per account; one trial per child per page; 10 requests a day per account; a declined child can't request the same page again for 30 days. *Default: yes.*
   - **Q9 One-off class (fixes S9c Decision 1):** "Add a class today" stops changing the batch's weekdays. It becomes **"Extra class today"**: pick batch (1 batch = 0 taps) → time (prefilled with the usual time) → Save. Stored as a dated extra session; Today, Mark attendance, the parent's class screen ("Extra class · Sat 14 Dec, 5–6 PM") and per-class fees (fee × present, automatic) follow; monthly fees are unchanged. After Save, Message step 2 opens prefilled (as Cancel one day does). A quiet link "Add {day} every week instead" opens the batch editor as today. *Default: yes.*
   - **Q10 Photo count on cards (S9c Q2):** the feed returns each page's live photo count; a card with ≥ 2 photos shows a small "1/3" pill on its thumbnail (no swipe inside the card). *Default: yes.*
   - **Q11 JS budget rule (proposed in S9d, never answered):** first load (until idle, before any tap) ≤ 170 KB gz per route; each on-tap chunk ≤ 30 KB gz and usable < 300 ms on Fast 4G + 4× CPU; soft target ≤ 155 KB for Mark attendance and host Today. *Default: adopt; write it into DESIGN.md + SEGMENTS.md and flag both limits in `scripts/perf/bundle-report.mjs`.*

### A. Data (one migration, additive)
- `trial_request(id, business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self bool, child_first_name null, age_band, child_student_id null, status [requested|accepted|declined|expired|cancelled|enrolled|ended], decided_at, created_at)` + indexes; RLS on, all privileges revoked, **no direct table access**: reads and writes only via security-definer RPCs (`trial_slots(code)` anon-safe: dates/times/seat-open only, no counts of children; `trial_request_create`, `trial_request_cancel`, `my_trials`, `host_trial_requests`, `host_trial_decide`, `host_trial_enrol`). Each checks owner/requester, page live, switch on, seats, limits (Q8), and IST dates.
- `business.offers_trial bool default false`, `business.trial_note text null (≤ 140)`.
- `consent.purpose` check widened with `child_data`; add nullable `subject_ref` (the child row id) so withdrawal in S12 can find it. Insert only via RPC.
- `batch_extra_session(id, batch_id, session_date, start_time, end_time, created_by, created_at, unique(batch_id, session_date))` + RLS like `batch_cancel`; `expected_students`, Today, attendance, parent class screen, per-session dues and push read it. A cancel on an extra date removes it.
- Feed / `public_page` return `photo_count` (live photos only).
- Retention: nightly job adds "declined/expired/cancelled now → child name wiped at once; accepted-not-enrolled → wiped 7 days after slot"; audit row with counts only. pgTAP for every RPC and every RLS rule, including: another host can't read a request; a parent can't see another parent's trial; the flat is returned only to that requester, only in the reveal window; anon gets no child data from `trial_slots`.

### B. Resident flow (≤ 3 taps from the listing page, consent included)
Listing page StickyCTA (class pages with `offers_trial` and an open slot): **"Book free trial · Thu 4:30 PM"** + "Free trial · no payment now"; WhatsApp stays as a secondary link. Tap → sign in if needed (return to the same step) → one sheet: slot chips · For my child / For me · child name + band (or pick a saved child) · consent box (Q4) · **Request trial**. Then: "Request sent. {host} will reply here." → My activities shows a **Trials** section on top (Waiting · Accepted with address + note · Ended/Declined, plain words, no blame). Cancel until the slot starts. No page reload; offline → "Not sent · Retry", never a false "Sent".

### C. Host flow
Your page row "Free first class: On/Off" (+ What to bring note). Today card "Trial requests (2)" only when waiting → list → **Accept** / **Decline** (Decline asks nothing; parent sees "{host} can't take a trial this time"). Accepted trials appear in that day's Mark attendance with a "Trial" chip (existing chip). After the slot: "Enrol {child}?" → **Enrol** / **Not this time** on the same card. Enrol reuses the S5 student/enrolment functions (parent already linked + `parent_confirmed`, no invite needed). Hosts never see the parent's flat or tower.

### D. Consent on the other two doors (Q4)
`/join/<key>` and the "Yes, that's us" card show the same consent box before linking; nothing links without it; the decision is logged. Existing linked parents see a one-time card on My activities: "Please confirm what we keep about {child}" with the same box (Not now keeps today's behaviour; no data is deleted by this card; logged either way).

### E. Small items folded in
- Q9 one-off class, Q10 photo pill, Q11 budget rule (only with Aditya's yes).
- Admin authenticator hint (S9c X-1): under the 6-digit box, "If it says the code didn't work, wait for the next code." (EN + HI).

### F. Budgets
Every route ≤ 170 KB gz first load (current rule; Q11 if adopted). **Mark attendance must not grow** (the Trial chip exists; Extra-class data is server-side). The trial sheet loads on tap and is preloaded on press (S9d pattern). Report before/after per touched route in the PR and STATE.

### G. Tests (both phones, Playwright; step IDs first)
`S10-1` guest taps Book free trial → sign in → back on the sheet → request sent. `S10-2` consent box unticked → can't send; ticked → consent row logged with `child-1` + locale. `S10-3` host Today shows the card only while requests wait; Accept → parent sees tower + flat + note; another resident and anon never see the flat (page source + every network response). `S10-4` Decline → parent sees the plain message; child name wiped (DB check). `S10-5` expire at slot start → WhatsApp fallback shown. `S10-6` Enrol → child in roster as active, first due appears on the parent's class page (S7). `S10-7` limits (Q8). `S10-8` seats: a full slot isn't offered; an accepted trial counts as a seat that day only. `S10-9` `/join` + "Yes, that's us" require consent. `S10-10` Extra class today: batch weekdays unchanged; Today, Mark attendance, parent screen show it; per-class fee counts it; cancel removes it. `S10-11` photo pill shows 1/3 only with ≥ 2 photos. `S10-12` Hindi + Bigger text at 320 px on every new screen. pgTAP + unit as in §A. Full suite green; existing tests edited only where behaviour moved (list them; never weaken privacy/RLS/money).

### H. UI self-QA (before saying done)
`aangan-ui` checklist + screenshots at **320 px, English, Hindi, Bigger text** of: listing page CTA, trial sheet (with consent), My activities Trials section (waiting / accepted / declined), host Today with the card, Trial requests screen, Enrol card, Extra class today, `/join` with consent, a card with the 1/3 pill. Fix and re-verify. Attach to the PR.

### I. Stop conditions
Pre-flight red (other than the port clash) · plan not approved · a migration would drop/rename/rewrite · any flat, phone or child name reaches a public page, OG image, push text, WhatsApp text, analytics or another person · a 4th Today tile would be needed · Mark attendance grows · a privacy/RLS/money test fails and you can't fix it · a 3rd known flake · context running out (write the handoff doc; if Part C/D are done, Q9–Q10 may move to S10b).

### J. Out of scope
Payment at trial (never; principle 5) · ratings, RSVP, CRM, "enquiries → trials" funnel view (V1.1) · class photos / batch-mates consent (V1.1) · account deletion, export, consent withdrawal (S12) · food (S11) · redesign/visual polish (V2) · admin console cleanup (V1.1) · overlapping-RLS clean-up (own segment before launch) · Sentry (pre-launch audit).

### K. Done means
- PR green (CI full suite + "Database migrations"); body: plan link, Aditya's answers, EXISTS/WEAKER/NEW table, migration summary, KB table, edited tests, "Decisions I made". **Merge on green** (merge commit, no squash, no force push); confirm Vercel Production deployed it and post-merge `main` green.
- Docs: `docs/plans/S10-trials.md` (final), `docs/STATE.md`, `docs/SEGMENTS.md` (S10 as built), `docs/ARCHITECTURE.md` (tables, RPCs, retention, decision log), `docs/DESIGN.md` (trial sheet, Today card, budget rule if adopted), `docs/PRODUCT.md` (new screens + flows), `docs/PHONE-TESTS-MAP.md`, `docs/legal/LAWYER-CHECKS.md` (consent wording `child-1` for the lawyer), this prompt in `docs/PROMPTS.md`.
- **Pre-launch audit items** (add to STATE "Before launch"): lawyer Q1–Q3 on `child-1` wording and on host-entered children; Privacy page lists trial requests, the consent purpose and the 7-day / immediate deletion; the demand-box text may still hold children's names typed before S9b's hint (check `/admin/demand`, scrub any); confirm PostHog events carry no child names, flats or trial text.
- **Manual phone steps** in `docs/PHONE-TESTS.md` › W10 (after all segments; Aditya as host on one phone, resident on another): S10-M1 Book a trial from phone B → push arrives on phone A → Accept → B sees tower + flat. S10-M2 Decline / expiry wording reads kindly in Hindi. S10-M3 Enrol → B pays the first due by UPI deep link as in S7. S10-M4 Extra class today on a non-class day → Mark attendance works → weekdays unchanged. S10-M5 Open an old invite link → consent box → link works.
- Final report to Aditya in plain words: what a resident and a host can now do, KB before/after, Decisions I made, the pre-launch items above.

**Aditya's answers (13 Dec 2026):** "Defaults for all 5. Two additions: (1) the migration must be additive only: no drops, renames or NOT NULL on existing columns, because the DB is shared with Production. If you can't test it locally, stop and tell me; don't push. (2) Log the 'Please confirm what we keep' card and child-1 wording as pre-launch lawyer items in docs/legal/LAWYER-CHECKS.md. Proceed"

## S9d

# S9d · Bundle diet: Claude Code prompt

> **Paste into: BROWSER Claude Code** (Aditya chose browser on 12 Dec for its spare limit, even though browser built S9c). Desktop stays idle; never two segments at once. Fresh session on latest `main`. If you near your limit, write a handoff doc in docs/plans/ and stop.
> Start a **new session** in the `aangan-haat` repo, only **after S9c is merged and `main` is green**. Paste everything below the line.
> Written 12 Dec 2026. Fix segment, no new features, no UI change. Must land before S10 (S10 adds screens on the same base).

---

You are continuing Aangan Haat (repo `SpartaAdi/aangan-haat`, live at aangan-haat.vercel.app; Next.js App Router on Vercel + Supabase, **one database shared by Production and previews**; webpack build, `next build --webpack`, Serwist service worker). Production = S1–S9c on `main`. This segment is **S9d · Bundle diet**: make the JavaScript every page downloads smaller, **without changing what anyone sees or does**.

## Why (read this, it decides your trade-offs)
- The JS budget is **our own rule**: ≤ 170 KB gzip first-load JS per route, measured the S7/S9 way (Pixel 5 profile, until idle **and** after first tap). It exists because hosts open **Mark attendance** daily on cheap Android phones on 4G, often in front of kids.
- Last numbers (S9/S9b, re-measure, don't trust): **Mark attendance 160.3 KB before first tap, 170.3 after** (at the limit; Aditya accepted 170.3 once, as an exception), Home signed-in ~167.9, host Today ~156. Every new screen now starts squeezed.
- **Hypothesis to test, not a fact:** most of each route is the shared base (Next.js/React runtime, Supabase browser client, sign-in code (Firebase phone auth, passkeys/WebAuthn, reCAPTCHA), i18n, toasts/sheets, analytics). The coordinator estimated 20–40 KB could leave every page. That is a guess (5/10).
- **Already done in S1/S2 (don't redo, verify):** `RecaptchaVerifier` is lazy-loaded when the number box is touched; Sonner, Vaul, PostHog and Sentry are lazy; `cn()` is clsx-only. So the easy wins may already be taken. **If the report (§A) shows < 10 KB realistically freeable on Mark attendance, stop after §A and report; don't refactor for a few KB.**

## How this session runs
- **Mode: measure → plan + questions → STOP for Aditya's yes → build.** Project rule for refactors: write `docs/plans/S9d-bundle-diet.md` (§B) after the measurement, post the table, the plan and the questions (§1.4), and **wait**. If Aditya answers "defaults", use them.
- One branch **`seg/s9d`** from the latest `origin/main`, one PR, one green commit per part. Never commit to `main`.
- **No change without a measured reason.** Every change names the module/chunk it moves, and the before/after KB per affected route. A change that saves < 2 KB on every route it touches doesn't ship (complexity isn't free).
- **Zero behaviour or UI change.** Same screens, same text, same taps, same order. The full e2e suite must pass **without editing any test's assertions**. If a test only fails on timing because something now loads on tap, fix the code (prefetch/preload), not the test; if you truly must change a wait, list it in the PR and never touch privacy/RLS/money tests.
- If the session runs out of room, stop at a green commit and write in `docs/STATE.md` exactly where you are.

## 1. Before you write code
1. **Pre-flight (stop if it fails):** `git fetch origin`; S9c is merged into `origin/main`; latest `main` checks ("CI", "Database migrations") green (if running, re-check every 5 min, up to 30 min). If red, stop and tell Aditya which check and the run link.
2. Branch `seg/s9d` from latest `origin/main`.
3. Read `docs/STATE.md` (JS size tables from S7–S9c, known flakes), `docs/SEGMENTS.md`, `docs/ARCHITECTURE.md` (§1 stack, adapters, decision log entries 25 Nov "first-load JS budget" and 28 Nov Firebase), `docs/DESIGN.md`, `docs/PRODUCT.md`, the `aangan-ui` skill (§ performance rules), and the Next.js docs **for the installed version** in `node_modules/next/dist/docs/` on: bundle analysis, lazy loading (`next/dynamic`, `React.lazy`), `optimizePackageImports`, server vs client components, and `"use client"` boundaries. Don't rely on remembered Next.js behaviour.
4. **Questions to ask Aditya** (after §A, pick the 3–5 that matter; give a default for each):
   - **Q1 New budget rule** (see §E): "First load (until idle, before any tap) ≤ 170 KB gz per route; each on-tap chunk ≤ 30 KB gz and the thing it opens is usable in < 300 ms on throttled 4G (Pixel 5, Fast 4G + 4× CPU)". *Default: adopt it, and keep a soft target of ≤ 155 KB first load for Mark attendance and host Today so they have room.*
   - **Q2 What may load on tap on Mark attendance:** the **Undo bar** appears right after a mark (a safety net for a wrong tap). *Default: Undo bar stays in the first-load bundle (must be instant); sheets the host opens on purpose (Add a child from another day, Change time for one day, notices) load on tap, preloaded on idle so the first open is still instant.*
   - **Q3 Library swaps:** if one dependency is heavy and a smaller one does the same job (e.g. a date library, an icon set imported whole). *Default: allowed only if behaviour is identical, it's free, it removes ≥ 5 KB, and the swap is listed with the reason. Never swap Supabase, Firebase or the i18n library in this segment; ask first.*
   - **Q4 Sign-in code split:** sign-in libraries (Firebase phone auth, passkey/WebAuthn helpers, reCAPTCHA) only on sign-in routes and on the Profile "Add this device" action. *Default: yes; Face ID sign-in still works from the sign-in screen with no extra tap.*
   - **Q5 Threshold to bother:** *Default: stop and report if < 10 KB is freeable on Mark attendance after §A.*
5. Conventions as before: writes only through security-definer functions; **no DB migration expected** (if one seems needed, stop and ask); never overwrite an i18n key; step IDs at the start of e2e titles; flaky-test rule (> 45 min → CI-only skip + STATE "Known flakes", max 2, never privacy/RLS/money).

## A. Measure (post this before any change)
1. Add `@next/bundle-analyzer` (dev dependency, behind `ANALYZE=true`, off in CI/Vercel builds) or the analyzer that the installed Next.js docs recommend for a webpack build. Commit a script `scripts/perf/bundle-report.mjs` (or extend the S9b `scripts/perf/` script) that prints, from the build output, first-load JS gz per route and the shared chunks, so it can be re-run later. Not a CI gate.
2. Measure on **Production** build and the `seg/s9d` build, the S7/S9 way: Pixel 5 profile, gz, **(a) until idle** and **(b) after first tap**, signed out and signed in (resident with a tower; host with a page). Routes: `/` Home, `/saved`, `/activities`, Profile, `/search?q=dance`, `/p/[code]`, sign-in, host Today, **Mark attendance**, Your page, Fees, parent class page, any S9c route.
3. **Post Table 1 (per route):** route · first load gz (a) · after first tap gz (b) · shared base gz · route-only gz · biggest 5 modules on this route with KB.
4. **Post Table 2 (shared base, top 15 modules):** module/package · gz KB · on how many routes · why it's in the base (which import pulls it in, file:line) · candidate fix (move to server / load on tap / sign-in only / lighter import / keep) · estimated KB saved per route.
   - Specifically check and report on: Supabase browser client (is `@supabase/supabase-js` in the client base, and do pages that only read data need it there?); Firebase (`firebase/app`, `firebase/auth`) and reCAPTCHA; passkey/WebAuthn helpers; i18n (are **both** EN and HI message files shipped to every page, or only the active one? Is the whole dictionary shipped or only the keys a route uses?); Sonner/Vaul/PostHog/Sentry (still lazy?); icons (whole set or per-icon imports?); date/time helpers; `@vercel/speed-insights` added in S9c (**measure only; change its setup only as the Standing rule at the end allows**); Serwist registration code; any polyfills.
5. **Post Table 3 (on-tap candidates on Mark attendance, host Today, Home):** sheet/dialog/bar · gz KB · how often it's opened (guess, say so) · load-on-tap OK? (per Q2).
6. One ranked list: fixes by KB saved on Mark attendance, then on all routes. State your confidence in each estimate.

## B. Plan doc (then STOP)
`docs/plans/S9d-bundle-diet.md`: Tables 1–3, the ranked fixes, for each fix **route · EXISTS / WEAKER / NEW** (expected: all EXISTS, no visible change) · what moves · files · KB saved · risk · how it's tested. Paid cost: **₹0** (say so). Include the questions with defaults. Post it and wait for Aditya's yes.

## C. Build (after approval), one commit per part, re-measure after each
Apply only fixes in the approved plan. Likely parts, in this order (skip any the numbers don't support):
1. **Part 1 · Sign-in code only where it's used:** Firebase phone auth, reCAPTCHA and passkey/WebAuthn code load only on sign-in routes and inside the Profile "Add this device" / passkey actions (dynamic import inside the handler). No sign-in behaviour change: SMS code, Google, email code and Face ID all still work; passkey failure still never blocks sign-in; the `PhoneVerifyAdapter` and its fake keep working in tests.
2. **Part 2 · Load on tap:** sheets and dialogs that open only on a deliberate tap (per Q2: Add a child from another day, Change time for one day, filters, Need help sheet, Edit batch extras, confirm dialogs) use `next/dynamic` with `ssr: false` only where safe, and are **preloaded on idle** (`requestIdleCallback` / on pointer-down / when the trigger scrolls into view) so the first open is as fast as today. The tap must show the sheet frame or content within 100 ms; no spinner on a sheet that was instant before. Undo bar per Q2.
3. **Part 3 · More server, less client:** move display-only parts of client components to server components where safe (static text, lists that don't change without a navigation, formatting helpers). Keep `"use client"` boundaries as low in the tree as possible. **Never** move anything that reads per-person data into a shared cache; S9b caching rules stand (what's cached, how long, what invalidates).
4. **Part 4 · i18n:** ship only the active language to the client, and only the keys a client component needs, if the library allows without changing keys or text. Language switch must still be instant or behave exactly as today. Never overwrite an i18n key.
5. **Part 5 · Lighter imports:** per-icon imports, `optimizePackageImports` for packages that support it, tree-shake date helpers, drop duplicate copies of a package (check the lockfile for two versions). Library swaps only per Q3.

## D. Budgets and checks
- **Mark attendance must go down, not just stay** (target per Q1; report the exact number). Host Today, Home: down or equal. Every route ≤ 170 KB gz (a) and (b). Before/after Table 1 in the PR and `docs/STATE.md`.
- **No timing regression:** re-run the S9b perf script (`scripts/perf/`) on the preview vs Production; TTFB and tab-tap response must not get worse. Report both tables.
- Privacy unchanged: no per-person data in a shared cache; Speed Insights / PostHog events unchanged (no names, phones, child data); RLS and server checks untouched.
- Service worker (Serwist): new lazy chunks are precached or fetched network-first so an on-tap sheet still opens offline where it did before (Mark attendance offline path from S6a must still work: test it).

## E. New budget rule (propose; adopt only with Aditya's yes)
Write the rule from Q1 into `docs/DESIGN.md` (performance) and `docs/SEGMENTS.md` (standing rules) **only after** Aditya says yes, and add a size check to the bundle report script that flags: first load > 170 KB, any on-tap chunk > 30 KB. A Playwright check `S9d-4` (below) covers the < 300 ms open. If Aditya says no, keep the current rule and say so in STATE.

## F. Tests
- **Full e2e suite green with no assertion edits** (see "How this session runs"). Unit, pgTAP, lint, typecheck green.
- New, both phones: `S9d-1` sign-in still works by SMS code (fake adapter), email code, Google stub and passkey (as far as CI can); Firebase/reCAPTCHA chunks are **not** requested on Home, Mark attendance or host Today (assert via network log). `S9d-2` each lazy sheet opens and works on first tap and on second tap; first-open frame within 100 ms after idle preload (log the real ms; generous CI tolerance). `S9d-3` Mark attendance: mark → Undo bar appears instantly → Undo works, also with the network throttled. `S9d-4` on throttled Fast 4G + 4× CPU, each lazy sheet usable < 300 ms on first tap (log real numbers; CI tolerance 2×; it's informational if it flakes, per flaky rule). `S9d-5` Hindi and Bigger text still apply on first paint of every route (i18n split didn't break them). `S9d-6` offline: Mark attendance and its sheets work in airplane mode as before.
- If an existing test fails only because of load-on-tap timing, fix the code first (preload); list any wait you changed in the PR.

## G. UI self-QA (before saying done)
Nothing visible should change, so prove it: `aangan-ui` checklist + screenshots at **320 px**, **English, Hindi, Bigger text** of Home, Profile, sign-in, host Today, Mark attendance (with Undo bar and one lazy sheet open), parent class page, **before and after side by side**. Any visible difference is a bug: fix and re-verify.

## H. Stop conditions
Pre-flight fails · plan not yet approved · < 10 KB freeable on Mark attendance after §A (report and stop, per Q5) · any route grows, or Mark attendance doesn't shrink · a change would alter UI/behaviour or weaken RLS/privacy · sign-in breaks for any method · a migration would be needed · a library swap outside Q3 · a privacy/RLS/money test fails and you can't fix it, or a 3rd known flake.

## I. Out of scope
New features · S10 · any visual change (V2 polish) · changing Speed Insights setup (measure only) · replacing Supabase, Firebase or the i18n library · moving off webpack/Serwist · paid tools or plans.

## J. Done means
- PR green (CI full suite + "Database migrations"); body has Tables 1–3 before/after, fixes done/skipped with KB, Aditya's answers, any changed waits, "Decisions I made".
- **Merge on green** (phone steps after S10 as for S9–S9c): merge commit, no squash, no force push. Confirm Vercel Production deployed it and post-merge `main` green. Re-run the bundle report and the S9b perf script against Production after deploy; paste both.
- Docs: `docs/plans/S9d-bundle-diet.md` (final), `docs/STATE.md` (S9d built, size tables, how to run `scripts/perf/`), `docs/SEGMENTS.md` (S9d entry In/Out; new budget rule only if approved), `docs/ARCHITECTURE.md` (decision log: what's lazy and why, what's server-only, i18n loading, any lighter import or swap), `docs/DESIGN.md` (performance rule, only if approved), `docs/PHONE-TESTS-MAP.md`, this prompt in `docs/PROMPTS.md` under S9d.
- Final report to Aditya: KB before/after per route (plain words: "Mark attendance went from X to Y"), what moved where, the budget-rule question if not yet answered, and the manual phone steps below.
- **Manual phone steps** (add to `docs/PHONE-TESTS.md`, run after S10 with the retests; real iPhone and, if borrowed, the Android): S9d-M1 Sign in with SMS code, then with Face ID: both work as before. S9d-M2 Mark attendance: tap a child → Undo bar at once → Undo. Open "Add a child from another day" and "Change time for one day": both open at once, first time too. S9d-M3 Airplane mode: Mark attendance still works as before. S9d-M4 Home, Profile, host Today in Hindi + Bigger text look exactly as before.

## Standing rule (added 12 Dec 2026 after S9c's 6 CI runs)
- Before EVERY push: run lint + typecheck + unit tests locally; all three must pass.
- Every new e2e test waits for the real screen (not the loading skeleton) before measuring.
- Also in this segment: turn Speed Insights on for Today, Mark attendance, Fees and Message ONLY if the diet frees ≥ the script's measured size there; report KB before/after and ask Aditya.
- Create docs/PRODUCT.md (flows + screen inventory) — missing since S9b.

### Aditya's answer after §A (12 Dec 2026, word for word)
Custom plan:

1. PostHog slim build.
2. Lighter offline page.
3. Preload sheets + Undo bar on touch/visibility.
4. Skip the i18n precompile.
5. Turn Speed Insights ON for all screens, including Today, Mark attendance, Fees and Message. Keep it loading after the page appears, and send route patterns only, never names or IDs. Report the KB change; I accept it.
6. FYI: Speed Insights is already enabled in the Vercel dashboard. Vercel's bot PR #10 was closed unmerged; don't recreate it.
Keep the report script and plan doc. Run lint + typecheck + unit before every push. Merge on green.

## S9c

# S9c · UX simplify: Claude Code prompt

> **Paste into: BROWSER Claude Code** (second account). Desktop built S9b; alternate accounts, never two segments at once.
> Start a **new session** in the `aangan-haat` repo, only **after S9b (PR #8) is merged and `main` is green**. Paste everything below the line.
> Written 12 Dec 2026 from Aditya's two iPhone screen recordings of prod (16:17 and 16:24 IST, before S9b), his written notes and his voice-note transcript (§2.0, points V-1 to V-15). The rest of §2 comes from stills of the recordings.
> Stills: `/mnt/project-files/ux/S9c-stills-*.png` (project folder; the build session can't read them, so everything it needs is written here).

---

You are continuing Aangan Haat (repo `SpartaAdi/aangan-haat`, live at aangan-haat.vercel.app; Next.js App Router on Vercel + Supabase, **one database shared by Production and previews**). Production = S1–S9b on `main`. This segment is **S9c · UX simplify**: make the existing screens easier for non-tech-savvy hosts and parents (Hindi + Bigger text users). **No new features, no visual redesign** (colours, fonts, illustrations stay; that is the V2 polish pass after M2). Only remove, merge, move, reorder and re-word.

## How this session runs
- **Mode: plan → STOP for Aditya's approval → build.** Project rule for large refactors: first write `docs/plans/S9c-ux-simplify.md` (§3), post it, and **wait for Aditya's yes**. Don't write app code before that.
- **Before the plan, ask Aditya 3–5 high-leverage questions, each with your recommended default** (§1.4 lists candidates). If he answers "defaults", use them.
- One branch **`seg/s9c`** from the latest `origin/main`, one PR, one green commit per part. Never commit to `main`.
- If the session runs out of room, stop at a green commit and write in `docs/STATE.md` exactly where you are.
- Every change must point to an audit row in §2 (ID like `H-2`). Anything not in §2 is out of scope unless Aditya adds it.

## 1. Before you write anything
1. **Pre-flight (stop if it fails):** `git fetch origin`; S9b (PR #8) is merged into `origin/main`; latest `main` checks ("CI", "Database migrations") green (if running, re-check every 5 min, up to 30 min). If red, stop and tell Aditya which check and the run link.
2. Read `docs/STATE.md`, `docs/SEGMENTS.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, `docs/PRODUCT.md` (screen inventory), `docs/PHONE-TESTS-MAP.md`, the **`aangan-ui`** skill (wins over generic UX rules) and, if installed, the **impeccable** skill (use its *distill* / *clarify* lenses only; no restyling). Read the Next.js docs for the installed version in `node_modules/next/dist/docs/` before touching routing or layouts.
3. **Reference patterns (free, no paid tools):** WhatsApp (one search at top, settings grouped in one list with plain rows), PhonePe (Profile = short list of grouped rows, rarely-used items one level down), Urban Company (one search, category tiles, empty state that turns into a request). Don't copy their look; borrow the structure. Mobbin is **not** bought; don't suggest it unless a screen is still unclear after Aditya's review.
4. **Questions to ask Aditya** (pick the 3–5 that matter most after reading the code; give a default for each):
   - Q1 Profile: group rarely-used rows (phone alerts, Face ID devices, admin console) under one **"Settings"** row one tap down? *Default: yes; Bigger text and the host/resident switch stay on Profile itself.*
   - Q2 Listing cards (V-2): photo swipe **inside** the small card thumbnail, or one thumbnail with a "1/3" count pill and swiping only on the listing page? *Default: one thumbnail + count pill. A swipe inside an ~96 px thumbnail fights vertical scroll and the tap-to-open, is hard for older hands, and adds carousel JS to Home. Cards without a photo show the category icon.*
   - Q3 Edit batch time: keep **only** the Starts/Ends pickers and drop the 4 PM / 4:30 / 5 / 6 PM chips, or keep chips that fill the Start picker? *Default: chips fill Start and Ends = Start + 1 hr; one source of truth.*
   - Q6 "Add a class today" (V-9): if the database can't already hold a one-off class on a day the batch doesn't run, ship only the empty-state shortcut to "Change time for one day" / Edit batch now and leave true one-off classes for S10/V1.1? *Default: yes, no migration in S9c.*
   - Q4 Parent "Remove us from this class": move from every class card into the class page's bottom, behind a confirm? *Default: yes.*
   - Q5 Food "Nobody offers this here yet" empty state: one button "Tell neighbours what you need" (same flow as search no-results) instead of two? *Default: yes.*
5. Conventions as before: writes only through security-definer functions; migrations only via the "Database migrations" Action (this segment should need **none**); never overwrite an i18n key (add new keys, retire old ones in a follow-up); step IDs at the start of e2e titles; flaky-test rule (>45 min → CI-only skip + STATE "Known flakes", max 2, never privacy/RLS/money).

## 2. Audit (from Aditya's recordings, 12 Dec)

### 2.0 Aditya's own points (must do)
- **A-1** Move the filter summary ("Showing everything near B2 · Change" / "Showing Food, Learn & Play for 5–7 near B2 · Change") from the bottom of the Home feed to the **top of Home**, directly under the search, so people see what they're looking at before they scroll.
- **A-2** **One search box.** Merge "Search dance, tiffin, tuition, tailoring…" and the separate "What are you looking for? [e.g. swimming coach] Send" box (with its 4 suggestion chips) into **one** search. Typing searches listings live. When nothing matches, the no-results state says **"Didn't find it? Tell neighbours who host what you're looking for"** with one button that sends the typed words as a demand (same backend as today's demand box, same rules: raw text admin-only, public terms only at ≥ 2 people, the S9b hint "Please don't add children's names or flat numbers." stays visible at that step). The suggestion chips become search-focus suggestions (recent searches + "What neighbours are asking for"), per `aangan-ui` §2.
- **A-3** Hide the **"Confirm your flat · Flat confirmed"** card once confirmed. Show only a small ✓ "Flat confirmed" next to the tower in Profile. Unconfirmed people still see the card.
- **A-4** Move **"Start something: ideas and kits"** out of the Help/Terms rows at the bottom of Profile. Put it (a) as a row on the host's **Your page** card ("Ideas for your next class"), and (b) in Home's empty states (no results / empty category) as a secondary link "Start one yourself: ideas and kits". Not in the bottom bar.
- **A-5** Host/resident switch **stays in Profile** (as built in S9b), as its **first row** (V-5). No new nav item.

**From Aditya's voice note (V-1 … V-15). These win over the stills-based rows below where they differ:**
- **V-1 Home top:** the hero "Your society's own haat" + both boxes are "clubbed" into one block: greeting line + the single search (A-2). No separate hero card.
- **V-2 Smaller listing cards:** today two cards fill a whole phone screen. Make **every** card a compact rectangle (about 3 cards visible at 320 px): text on the left (title, host · tower, age band · day/time, ₹ price, seats left), **one photo thumbnail on the right**. Tap opens the listing page with the big gallery. Swiping photos inside the card: see Q2 (default: no, count pill instead). Keep `aangan-ui` §2 rules: text never on the photo, save icon in a contrast pill.
- **V-3 Help, not email:** remove the "Or email us: aanganhaat.app@gmail.com" line wherever it sits under the help button (Home bottom, Profile bottom). One button **"Need help?"** opens a small sheet with two choices: **WhatsApp Aditya** · **Email us**. Complaints pages keep their email (it's a legal contact route in the Terms; don't remove it there).
- **V-4 Install:** the big "Install Aangan Haat" button becomes the quiet one-time card in H-7.
- **V-5 Profile top, compact:** order = small header row (name + "Edit profile" link; phone/email move inside Edit profile) with a **green ✓ "Flat confirmed"** next to the "Profile" title (replaces A-3's card) → **Switch to host/resident view** → one **Your page** card (V-6) → small tower row ("Tower B2 · Change", one line, not a big card).
- **V-6 One page card:** "Your page" and "Your pages" become one card: current page name + Live status, with **"Switch page · Make another (up to 3)"** inside it at the top. (= P-1)
- **V-7 Face ID:** if **this** device is already registered, hide "Add this device". It shows again only after this device's entry is deleted, or on a device not in the list. (Per device, not per account.)
- **V-8 Ideas & kits, bigger and on top:** not a small row near Terms. A real card with one line of why ("Want to start something from home? See ideas and starter kits") at the **top of Your page** for hosts and **near the top of Profile** for residents (below the switch), plus the Home empty-state link (A-4b). This replaces A-4a's "row".
- **V-9 "Add a class today" from Today:** with no class today the host has to go Your page → Batches → class → change time. Fit within the 3-action rule: **no 4th tile**. Put the shortcut in the **"No classes today" empty state** as its button: "Add a class today" → pick a batch → opens that batch's "Change time for one day" (if today is a batch day) or Edit batch with today's weekday pre-ticked. A true one-off class on a non-batch day needs a data change: see Q6 (default: not in S9c). Keep "Mark another day" as a text link below.
- **V-10 Days chips:** add **"Every day"** next to Weekdays / Weekends. Weekdays and Weekends must be selectable **together** (= every day); tapping a day chip updates which group chips look selected.
- **V-11 "Add a make-up" is unclear.** Rename to **"Add a child from another day"** with one muted line under it: "For a child making up a missed class." (Hindi too.) Plus M-1 (no empty sheet).
- **V-12 Edit your page (Your page):** rows already filled show their value, not a prompt (e.g. "About you" shows the first line of what was written). Class times appear in one place only: the "Class times" row just links to Batches; no second editor. Otherwise Aditya is fine with this screen.
- **V-13 Category tiles smaller:** Learn & Play · Food · Services & Made at home become one row of compact icon chips (one line each, ≥ 44 px tall), not tall tiles.
- **V-14 Language row:** remove from Profile's Display section; the EN/हि toggle at the top stays. (= P-3)
- **V-15 Keep as is:** host Today's big Mark attendance + Fees + Message tiles; parent "My activities" ("Your child" without the name is fine).
- **Later, not S9c:** Admin console cleanup (Aditya: "for me, work on that later") → V1.1 / after M2.

### 2.1 Resident Home (signed out and signed in)
| ID | Seen | Problem | Fix | Tag |
|---|---|---|---|---|
| H-1 | Search box, then "What are you looking for?" box + 4 chips, then category tiles, all before the first listing | Two text boxes on one screen; first listing below the fold at 320 px | A-2 merge; order = greeting → search → filter summary (A-1) → category tiles → feed | WEAKER |
| H-2 | Cards without a photo (e.g. "Aditya's Chess class") show a ~200 px empty beige area with a small icon in the corner | Wastes a screen per card; looks broken | Compact card: category icon tile on the left, text on the right (Q2) | WEAKER |
| H-3 | Signed-in Home shows a "Your page · Tes2 · Live" card in the middle of the feed | Host item interrupting resident browsing | Move to top of Home only when signed in as a host, as a one-line row; or drop it (host bar already reaches Your page). Ask in Q list if unsure | WEAKER |
| H-4 | Food → "Nobody offers this here yet" with two buttons ("Tell us what you need", "Know someone who runs one? Invite them") | Third separate way to ask; two buttons | One primary "Tell neighbours what you need" (same flow as A-2) + text link "Invite someone who runs one" + A-4 link (Q5) | WEAKER |
| H-5 | Learn & Play opens sub-chips "Movement · Learning" under the tiles | Fine; keep. Make sure the filter summary (A-1) names the sub-chip | — | EXISTS |
| H-6 | Top bar: Sign in · EN · हि, and a bell when signed in | Fine | — | EXISTS |
| H-7 | "Install Aangan Haat" big purple button + "Need help? WhatsApp Aditya" + email at the bottom of Home | Install button is louder than any listing action | Make Install a quiet card shown once (dismissible, remembered on device); keep WhatsApp help as a text row | WEAKER |

### 2.2 Profile (resident and host; one long scroll today)
Order seen today: name/phone/email · Edit name · **Your page** · **Your pages** (switch / make another) · Switch to host/resident view · Your tower · Confirm your flat · YOUR CHOICES "Send me alerts…" toggle · **Phone alerts** row · FACE ID devices + Add this device · DISPLAY Bigger text · **Language** (duplicates the EN/हि toggle at the top of every screen) · Admin console · Start something: ideas and kits · **Help and complaints** · **Terms, privacy & complaints** · Need help? WhatsApp Aditya · email · See the welcome screens again.

| ID | Problem | Fix | Tag |
|---|---|---|---|
| P-1 | "Your page" and "Your pages" are two rows for one idea | One row "Your page: Aditya's Chess class ›"; the switcher/"make another" lives inside it | WEAKER |
| P-2 | Two alert controls (toggle + "Phone alerts" row) | One row "Alerts: On ›" with both inside | WEAKER |
| P-3 | Language row duplicates the top EN/हि toggle | Remove the row (top toggle stays) | WEAKER |
| P-4 | "complaints" appears in two rows | One row "Help, complaints & terms ›" opening Help, which links to Terms/Privacy | WEAKER |
| P-5 | Admin console mid-list for the admin | Move to the very bottom (still admin-only) or under Settings (Q1) | WEAKER |
| P-6 | Confirmed-flat card | A-3 | WEAKER |
| P-7 | Ideas & kits row | A-4 | WEAKER |
| P-8 | Target order (≤ 1.5 screens at 320 px, Bigger text off): you (name, tower ✓) · Switch view · Your page (hosts) · Bigger text · Settings › (alerts, Face ID, admin) · Help, complaints & terms › · WhatsApp Aditya | — | NEW order |

### 2.3 Host screens
| ID | Seen | Problem | Fix | Tag |
|---|---|---|---|---|
| T-1 | Today: Mark attendance · Fees · Message · No classes today / Today's classes · Mark another day · WhatsApp help | Good, matches the 3-action rule | Keep; don't add anything | EXISTS |
| E-1 | Edit batch "What is it?" shows chips "+ Chess beginners", "+ Chess advanced" | Unclear if they are suggestions, the current name, or buttons that add a batch | Show the current batch name as a filled text field; suggestions below it as "Ideas: Chess beginners · Chess advanced" that fill the field | WEAKER |
| E-2 | Time chips 4 PM / 4:30 / 5 / 6 PM **and** Starts 10:30 AM / Ends 8:30 PM pickers; neither chip matches the pickers | Two controls for one value, contradicting | Q3: one source of truth; selected chip highlighted when it equals the picker | WEAKER |
| E-3 | Saved batch summary reads "Every day · 10:30 AM–8:30 PM" (10-hour class) | A 10-hour batch is almost certainly a slip; nothing warns | Soft check on save: if length > 3 hrs, one line "This class runs 10 hrs. Right?" with Yes / Fix (no block) | NEW (small) |
| E-4 | Batch page: "Change time, days, seats or fee", "Change time for one day", "Cancel one day" as three blue links, then "1 of 12 seats taken", student row, "Archive this batch", sticky "Add students" | OK but links read as one block | Keep; make the three links rows with icons and ≥ 44 px height; Archive goes last, muted | WEAKER |
| M-1 | Mark attendance → "Add a make-up" bottom sheet opens and says "Everyone in this batch is already on this day's list", and it stays over the page (grey backdrop) for 30+ s; the "Ravi · absent · Undo" toast sits on top of the sheet | Empty sheet blocks the screen; toast overlaps | When there is nobody to add, don't open a sheet: show the "Add a make-up" link disabled with that sentence under it. Toast must never overlap a sheet. **Budget: Mark attendance +0 KB** | WEAKER |
| M-2 | "Tell absent parents (1)" green button after marking | Good | Keep | EXISTS |
| Y-1 | Your page: "See your page", Edit your page (Photos, About you, Class times, Host states, Batches and students), Share on WhatsApp / Copy link / Share, Poster and QR code, "Opens in the last 7 days" | Long but clear | Add A-4 row; otherwise keep | EXISTS |

### 2.4 Parent (My activities → class)
| ID | Seen | Problem | Fix | Tag |
|---|---|---|---|---|
| C-1 | Every class card in "Your classes" shows a "Remove us from this class" link | Easy to tap by mistake; scary on the list | Move to the bottom of the class page, behind a confirm (Q4) | WEAKER |
| C-2 | Class page: "Tell Aditya: Running late · Absent today · On leave", Fees, This month, Last 90 days | Good | Keep | EXISTS |

### 2.5 Not UX: report, don't fix in S9c
- **X-1 Admin code rejected once:** at 16:27 the admin page said "That code didn't work" for 661 637 while Google Authenticator was still showing 661 637; it worked a minute later. Check the TOTP check allows ±1 time step and the server clock; report the cause in one line. Fix only if it is a one-line tolerance change with a test; otherwise list it for S10.
- **X-2 Slow skeletons (before S9b):** Your page showed a skeleton ~14 s (16:23), Home/Profile several seconds. Re-measure on Production after S9b with the S9b perf script; just report.
- **X-3 Test data on Production:** listings "Tes2" (oven photo, TestFirebase) and one with a pasted "Here's my 4-step playbook: CFO/CTO/CEO…" text are live in the feed. Don't delete anything; list them in the report so Aditya can pause them before M2.

## 3. The plan doc (write first, then STOP)
`docs/plans/S9c-ux-simplify.md`: for every screen touched, a row **screen · EXISTS / WEAKER / NEW · audit IDs · what changes · files · KB impact**. Paid cost: none expected (say "₹0"; Speed Insights must be confirmed free on Hobby). Include the answers to Aditya's questions, the new Profile order (P-8) and the new Home order (H-1) as simple text wireframes. Post it and wait.

## 4. Build (after approval), in this order
0. **Part 0 · Vercel Speed Insights (own commit, first):** Aditya wants real-phone speed numbers. Read Vercel's current Speed Insights docs and Hobby-plan limits first (project is on **Hobby**; the dashboard shows some views as "Available in Plus"). Confirm it is ₹0 on Hobby; if anything needs a paid plan, stop and ask. Then `npm i @vercel/speed-insights` and add `<SpeedInsights />` from `@vercel/speed-insights/next` to the root layout so it loads after first paint (it injects an async script; don't block rendering). Measure JS gzip per route before/after. **Mark attendance (170.3 KB) and host Today have a +0 KB rule and Aditya has not approved an exception:** report the exact delta; if either grows, don't merge until Aditya says yes (options to offer: accept the delta, or keep the component off those routes). No personal data in events: no custom events with names, phones or child data; URLs only (route patterns, no query strings with personal data). Add a Privacy-page line only if Vercel's docs say data is collected beyond anonymous performance metrics, and tell Aditya. **After deploy, Aditya enables it:** Vercel dashboard → aangan-haat → Speed Insights → Enable (the session gives him this one line in its report).
1. **Part A · Home:** V-1 + A-2 one search (+ no-results demand), A-1 summary on top, H-1 order, V-2/H-2 compact cards, V-13 small category chips, H-3, H-4, V-3 help sheet, V-4/H-7, A-4b.
2. **Part B · Profile:** V-5 order and ✓ by title, V-6/P-1, P-2, V-14/P-3, P-4, P-5, V-7 Face ID, V-8 ideas card, V-3 help sheet. P-8 order is replaced by V-5's top + the rest of P-8.
3. **Part C · Host:** V-9 Today empty-state shortcut, V-10 Every day, E-1, E-2, E-3, E-4, V-11 + M-1, V-12, V-8 ideas card on Your page.
4. **Part D · Parent:** C-1.
5. **Part E · Report-only items** X-1 (fix only if trivial), X-2, X-3.

## 5. Budgets and checks
- JS gzip (until idle + after first tap): Home ≤ 170 KB (should **drop** with one search box), Mark attendance **+0 KB**, host Today **+0 KB**, every other route ≤ 170. Before/after table in PR + STATE.md.
- No DB migration expected. If one turns out necessary, stop and ask.
- Privacy unchanged: demand raw text admin-only; public terms only at ≥ 2 people; no child names on any public surface; tower counts as in S9.
- Copy: plain words, EN + HI for every new string (new keys only), facts-only per `aangan-ui` §0.

## 6. Tests
- Update existing e2e that assert the old layout (two search boxes, Profile order, make-up sheet, remove-from-class link) **only where the behaviour moved**, and note each edited test in the PR. Never weaken a privacy/RLS/money assertion.
- New, both phones: `S9c-1` one search box on Home; typing filters; no-results shows the demand button and the hint; sending creates one demand. `S9c-2` filter summary is the first thing under search and updates with category/age chips. `S9c-3` card without photo is compact (height < X px at 320). `S9c-4` confirmed flat: no card, ✓ next to tower; unconfirmed: card shows. `S9c-5` Profile fits the P-8 order; Language row gone; one alerts row; one help row. `S9c-6` ideas & kits reachable from Your page and from a Home empty state, not from Help. `S9c-7` make-up: with nobody to add, no sheet opens; toast never covers a sheet. `S9c-8` Edit batch: one time source; > 3 hr warning shows and can be confirmed. `S9c-9` parent class card has no remove link; class page has it behind a confirm. `S9c-10` ≥ 3 compact cards visible at 320 px on Home. `S9c-11` Need help opens a sheet with WhatsApp + Email; no email line on Home/Profile. `S9c-12` Face ID: Add this device hidden when this device is registered, shown after deleting it. `S9c-13` Today with no class: "Add a class today" leads to the batch editor in ≤ 3 taps; no 4th tile. `S9c-14` Every day chip; Weekdays + Weekends together = all 7 days. `S9c-15` make-up link reads "Add a child from another day" in EN and HI.

## 7. UI self-QA (before saying done)
`aangan-ui` §7 self-audit + impeccable *distill* check on every changed screen, then screenshots at **320 px** in **English, Hindi, and Bigger text** for: Home (signed out, signed in), Home no-results, Food empty state, Profile (resident, host), Edit batch, Mark attendance (make-up case), parent class page. Nothing scrolls sideways, no clipped Hindi. Fix and re-verify; post the screenshots.

## 8. Stop conditions
Pre-flight fails · plan not yet approved · a change would weaken RLS/privacy or show child data · Home > 170 KB or Mark attendance/Today grows · a migration would be needed · a privacy/RLS/money test fails and you can't fix it, or a 3rd known flake.

## 9. Out of scope
New features · S10 (trials/booking) · colours, fonts, illustrations, motion redesign (V2 polish) · moving the mode switch out of Profile or adding a nav tab · deleting Production data · admin console redesign · paid tools.

## 10. Done means
- PR green (CI full suite + "Database migrations"), body has: audit IDs done/skipped, Aditya's answers, KB table, edited-test list, X-1/X-2/X-3 findings, "Decisions I made".
- **Merge on green** (phone steps after S10 as for S9/S9b): merge commit, no squash. Confirm Production deployed and post-merge `main` green.
- **Pre-M2 checklist item (docs only, build nothing):** add to `docs/SEGMENTS.md` (pre-M2 audit list) and `docs/STATE.md` ("Later / before M2"): *"Sentry error tracking: free plan, server-side errors first (0 KB client), Session Replay OFF, scrub phones/names/child data before send, Privacy page + LEGAL.md line. Enable before the first real M2 host."*
- Docs: `docs/plans/S9c-ux-simplify.md` (final), `docs/PRODUCT.md` (new Home and Profile order, screen inventory), `docs/DESIGN.md` (compact card), `docs/STATE.md`, `docs/SEGMENTS.md` (S9c entry), `docs/PHONE-TESTS-MAP.md`, this prompt in `docs/PROMPTS.md` under S9c.
- **Manual phone steps** (add to `docs/PHONE-TESTS.md`, run after S10 with the retests): S9c-M1 Home shows one search; search "karate" → "Didn't find it?…" → send. S9c-M2 Filter summary at top changes when you tap Food. S9c-M3 Profile fits in about one and a half screens; Bigger text still on Profile. S9c-M4 Mark attendance with everyone present: "Add a make-up" doesn't open an empty sheet. S9c-M5 Parent: remove-from-class only on the class page, with a confirm. Each in English, Hindi and Bigger text.

**Aditya's answers (12 Dec 2026):** "Defaults for all. Two additions: (1) search input uses enterkeyhint="search" so the keyboard's Search key submits; (2) Speed Insights stays off Today, Mark attendance, Fees and Message now; S9d turns it on there if the bundle diet frees the room. Proceed."

## S9b

S9b · Speed + mode switch: Claude Code prompt
Paste into: DESKTOP Claude Code (Aditya's main account). Not the browser account (it built S9; alternate accounts, never two segments at once). Start a new session in the `aangan-haat` repo. Paste everything below the line. Written 12 Dec 2026, from Aditya's iPhone feedback on prod after S9. Fix segment: must land before S10.
You are continuing Aangan Haat (repo `SpartaAdi/aangan-haat`, live at aangan-haat.vercel.app; Next.js App Router on Vercel + Supabase, one database shared by Production and previews). Production = S1–S9 on `main` (`8735654`, S9 = PR #7). This segment is S9b · Speed + mode switch: a fix segment, no new features.
How this session runs

* Mode: measure → plan → auto-proceed. Do §1 (measure) first and post the numbers and the plan. Then build without waiting, except the items marked ASK (§3.4): those need Aditya's yes. When something else is unclear, pick the option that changes less and is easier to undo, list it under "Decisions I made", and carry on.
* Order: Part 0 (docs fix) → Part A (mode switch bug) → Part B (speed) → Part C (privacy hint). One green commit per part. One branch `seg/s9b` from the latest `origin/main`, one PR. Never commit to `main` directly.
* If the session runs out of room, stop at a green commit and write in `docs/STATE.md` exactly where you are, so a new session can finish.
* No guessing on speed. Every speed change must name the measured cause it fixes and show the before/after number. A change with no measured cause doesn't ship.

0. Before you write code

1. Pre-flight (stop if it fails): `git fetch origin`. Check `git merge-base --is-ancestor 8735654 origin/main`. Check the latest `main` checks ("CI" and "Database migrations") are green (if running, re-check every 5 min, up to 30 min). If red, stop and tell Aditya which check/test and the run link.
2. Branch `seg/s9b` from latest `origin/main`.
3. Read `docs/STATE.md`, `docs/SEGMENTS.md` (S9 entry + standing rules), `docs/ARCHITECTURE.md` (§1 stack, decision log), `docs/DESIGN.md`, `docs/PRODUCT.md` (if present), `docs/PHONE-TESTS-MAP.md`, the `aangan-ui` skill, and the Next.js docs for the installed version in `node_modules/next/dist/docs/` (caching, `loading.tsx`, prefetching, `staleTimes`, `revalidatePath`/`router.refresh`, middleware). Don't rely on remembered Next.js behaviour; it changed across 14 → 15 → 16.
4. Conventions as before: writes only through security-definer functions, migrations only via the "Database migrations" Action, never edit a pushed migration, never overwrite an i18n key, step IDs at the start of e2e titles, flaky-test rule from S9 §1 (>45 min → CI-only skip + STATE "Known flakes", max 2, never privacy/RLS/money).

Part 0 · Fix STATE.md first (own commit)
`docs/STATE.md` still says S9 is "merge on green". S9 merged as PR #7, prod `8735654`, 12 Dec 2026 ~15:50 IST. Update: S9 status = merged, merge commit, CI minutes now (full suite on PRs ~21 min, push ~4 min), and add S9b as "in progress". Keep the rest as is.
Part A · Bottom bar doesn't follow the Host/Resident switch (bug)
What Aditya saw (iPhone, installed app, 12 Dec): In Profile (under More) he switched Host → Resident. The bottom bar stayed the host bar (Today · Your page · More). Tapping Today opened Mark attendance; Your page opened My page. Only a full app refresh showed the resident bar (Home · Saved · My activities · Profile).
Do:

1. Reproduce first in a failing Playwright test on both phones (`S9b-1`), before any fix. Then find the cause; write it in one line in the PR. Likely suspects to check, in this order: the bar is rendered in a shared layout that doesn't re-render on client navigation (layouts persist); the mode lives in a cookie that's set but the server tree isn't refreshed (`router.push` without `router.refresh()` / no `revalidatePath(..., 'layout')` in the action); the client Router Cache serving the old tree; the service worker serving a cached shell.
2. Fix so the bar changes instantly on switch, both directions (Resident → Host too), with no refresh, and the first tap after switching goes to a screen of the new mode. Prefer the fix that removes the stale state at the source (e.g. the switch is a server action that sets the mode and revalidates the layout, or the bar reads mode from one client source that the switch updates), not a `window.location.reload()`.
3. Guard the routes too: if someone in resident mode lands on a host-only route via a stale link or back button, they get the resident version or a redirect to Home, never a host screen in resident chrome (and the reverse). Back button after switching must not resurrect the old bar.
4. Keep the switch where it is (Profile / More). Principle 4: no new nav item, no extra bottom-bar tab. Allowed: make the switch row the first row of Profile/More and one tap (no confirm dialog) if it isn't already. Label in plain words: "Switch to resident view" / "Switch to host view" (Hindi in i18n).
5. Tests (both phones): `S9b-1` Host → Resident: bar shows Home · Saved · My activities · Profile immediately; tapping each opens a resident screen. `S9b-2` Resident → Host: host bar immediately; Today opens host Today. `S9b-3` After switching, back button + a direct host URL in resident mode never show host chrome. `S9b-4` Mode survives a full reload and a cold app start (installed-PWA path if testable; else note it for the phone walk). Unit test for whatever holds the mode.

Part B · Speed
What Aditya felt (iPhone, prod, 12 Dec): tab to tab (Home → Saved → My activities → Profile) lags on every tap; Profile → Home took ~7–8 s; a full refresh is slow. Noticeable since S9 (Home moved to server rendering: feed, chips, tower counts, demand terms). Target: a tab tap feels instant (visible response < 100 ms, skeleton or content), content on screen < 1 s for warm navigations, and Home TTFB measured before/after.
B.1 Measure first (post these numbers before changing anything)
Measure on Production (`8735654`) and on the `seg/s9b` preview, signed in (resident with a tower, and host) and signed out. Use a script you commit under `scripts/perf/` so it can be re-run later.

1. Regions: Vercel function region for this project (project settings / `vercel.json` / build output) vs the Supabase project's region. Also where Firebase/other auth calls go. Write both. (If functions run in e.g. `iad1` Washington and Supabase is in Mumbai, every DB round trip crosses the world; that alone can explain seconds.)
2. TTFB and total server time per route, 5 runs each, median + worst, cold vs warm: `/`, `/saved`, `/activities`, `/profile` (or whatever the resident Profile route is), `/search?q=dance`, `/host/today`, Mark attendance, `/p/[code]`. Measure from where you are and note your location; also use Vercel's own function duration (logs/observability) so the number isn't just your network.
3. Inside the server render: add temporary `Server-Timing` headers (or structured timing logs) per route: auth/session check, each Supabase call (count + ms each), render. List every DB call Home makes, sequential vs parallel, and flag N+1 patterns (e.g. one RPC per listing card for seats/next time/price/tower count).
4. Middleware: what runs on every request (e.g. `supabase.auth.getUser()` = a network call to Supabase Auth on every navigation, including prefetches), and its ms.
5. Caching / rendering mode: for each route, is it fully dynamic (`cookies()`/headers read at the top), static, or partially cached? Does a client tab switch refetch the whole RSC payload every time? Any `loading.tsx` per route group? Are bottom-bar links `<Link>` with prefetch, and does prefetch actually happen for dynamic routes in this Next.js version?
6. Client side: JS per route (gzip, until idle + after first tap) as in S9; long tasks on tab switch (Pixel 5 profile, 4× CPU throttle); hydration cost; anything the service worker does on navigation (network-first vs cache).
7. DB: `EXPLAIN ANALYZE` the slowest 3 queries/functions from step 3; missing indexes; `get_advisors` performance warnings if available.
8. Cold starts: how often a navigation hits a cold function (Vercel logs), and the cold vs warm difference.

Post a table: route · TTFB median/worst · server ms · DB calls (count, sequential) · middleware ms · JS gz · cause(s). Then a ranked list of causes by ms saved.
B.2 Fix the measured causes (ranked by ms saved)
Apply only what the numbers support. Candidates you'll likely need, each only if measured:

* Instant feedback: `loading.tsx` skeletons for each tab route (Home, Saved, My activities, Profile, host Today, Your page), sized to the real layout (no jump), so a tap paints immediately. Bottom bar shows the tapped tab as active at once (optimistic), with no spinner on the bar itself.
* Fewer, parallel DB calls: collapse Home's feed into one security-definer RPC returning cards with seats/next time/price/tower count computed in SQL (no per-card calls); run independent calls with `Promise.all`; dedupe the session/profile read per request (React `cache()`).
* Middleware: don't make a network auth call on every request if a local JWT/cookie check is enough for routing; skip middleware for static assets and prefetch requests where safe. Security must not weaken: RLS and server-side checks stay the source of truth.
* Cache what's public: parts identical for everyone (category chips, bucket list, "What neighbours are asking for" terms, signed-out feed) can be cached with short revalidation (e.g. 60 s) and tag invalidation on publish/pause. Never cache anything per-person in a shared cache (tower counts, saved hearts, mode, names). Write which data is cached, for how long, and what invalidates it.
* Router cache / prefetch: make tab switches reuse recent payloads where the installed Next.js version allows (e.g. `staleTimes`), as long as data the person just changed (save, mode switch, mark attendance) is still fresh right after the change.
* Service worker: navigations network-first with a fast fallback; never serve a stale HTML shell that carries the wrong mode (ties to Part A).
* Indexes for the slow queries found in B.1.7 (additive migration only).

B.3 Region or paid settings: ASK (stop and wait for Aditya)
If B.1 shows a region mismatch, or a fix needs a paid setting (Pro plan, Fluid/always-warm options with cost, a Supabase add-on, a different Supabase region = project migration), don't change it. Write to Aditya: the measured ms it would save, the exact setting and where it is, the monthly cost in ₹ (from the official pricing page, with link), whether it can be undone, and your recommendation. Continue with everything else meanwhile. A free setting change on Vercel (e.g. function region on the current plan) still needs his yes, because it affects Production for all users; give him the one-click path.
B.4 Budgets (hold or improve)

* Home ≤ 170 KB gzip (until idle + after first tap). Mark attendance: add 0 KB (it's at the limit). `/host/today`: add 0 KB. Every other route ≤ 170.
* Before/after table in the PR and STATE.md: JS sizes and the B.1 timing table re-run on the `seg/s9b` preview.

B.5 Tests

* `S9b-5` Each tab route has a `loading.tsx`; tapping a tab shows the skeleton or content within 100 ms (Playwright timing on the preview, generous CI tolerance; log the real number).
* `S9b-6` Home makes ≤ N DB round trips (N from your fix; assert via the timing header or a test hook, not by reading prod logs).
* `S9b-7` After save/unsave, mode switch and mark attendance, the next view shows the fresh state (no stale cache).
* `S9b-8` Signed-out cached Home never contains per-person data (privacy guard: run as resident A, then signed-out, then resident B of another tower; no tower count or heart state leaks). Add `/`, `/saved` to the `phone-resident` privacy guard if not already.
* pgTAP for any new/changed RPC (live pages only, public fields only, tower count rules from S9 unchanged: signed-in, own tower, ≥ 2).
* A committed perf script (`scripts/perf/`) that prints the B.1 table, documented in STATE.md. Not a CI gate (network noise); run it manually.

Part C · Privacy hint under the demand box
Under "What are you looking for?" add one muted line: "Please don't add children's names or flat numbers." (Hindi in i18n; DESIGN §8 copy rules, no new i18n key overwritten). No other change to the demand box. Test `S9b-9`: the hint shows in EN and HI at 320 px with Bigger text, no clipping. (Background: demand texts are free text and may hold names; raw texts stay admin-only as built in S9.)
Admin: make ideas/kits publishing findable
Aditya didn't know how to publish the S9 idea and kit drafts. Don't build anything new for this. In your final report, give him the exact URL of the admin screen where drafts are published (e.g. `/admin/ideas`), what to tap, and confirm it works on a phone browser. If there's no publish control at all, stop and say so instead of building one.
7. Stop conditions

* Pre-flight fails.
* Any ASK item (§B.3).
* A fix would weaken RLS, put per-person data in a shared cache, or skip a server-side auth check.
* Home over 170 KB, or Mark attendance / Today would grow.
* A migration can't be additive (Production runs on the same DB the moment you push).
* A privacy/RLS/money test fails and you can't fix it, or a 3rd known flake.
* Measurements show the slowness is mostly outside the app (e.g. Aditya's network or device): report the numbers and stop before refactoring.

8. Out of scope
New features of any kind · S10 (trials/booking) · visual redesign (V2 polish) · moving the mode switch out of Profile or adding a nav item · changing the host's 3-tile Today · a different hosting or DB provider · paid plans or region changes without Aditya's yes.
10. Done means

* Every check green on the S9b PR (CI full suite + "Database migrations"); PR body has the cause of the bar bug, the B.1 before/after timing table, the JS size table, and "Decisions I made".
* Merge on green (phone steps deferred to after S10, as for S9): merge commit, no squash, no force push. Confirm Vercel Production deployed it and post-merge `main` checks are green. Re-run the perf script against Production after deploy and paste the numbers.
* Docs: `docs/STATE.md` (S9 merged fix from Part 0, S9b built, timing + size tables, known flakes, perf script usage), `docs/SEGMENTS.md` (S9b entry, In/Out), `docs/ARCHITECTURE.md` (decision log: mode-switch mechanism, what's cached and for how long, middleware auth approach, any new RPC/index, regions as measured), `docs/PRODUCT.md` (mode switch flow; skeletons on tab routes), `docs/PHONE-TESTS-MAP.md`, this prompt in `PROMPTS.md` under S9b.
* UI self-QA: `aangan-ui` checklist + screenshots at 320 px, Hindi and Bigger text, for Profile (switch row), both bottom bars, each skeleton, and the demand hint. Fix and re-verify before reporting done.
* Final report to Aditya: what was slow and why (numbers), what changed, any ASK items with cost, the admin URL for publishing ideas/kits, and the manual phone steps below.
* Manual phone steps (real iPhone, installed app, after S10 with the retests; add to `docs/PHONE-TESTS.md`):
   1. S9b-M1 Profile → Switch to resident view → bar changes at once to Home · Saved · My activities · Profile; tap each, all resident screens. Switch back → host bar at once; Today opens host Today.
   2. S9b-M2 Close the app fully, reopen: same mode as you left it, correct bar.
   3. S9b-M3 Tap Home → Saved → My activities → Profile → Home: each tap responds at once (skeleton or content), content within ~1 s on 4G. Note any tap over 2 s with the time of day.
   4. S9b-M4 Pull to refresh / reopen from the Home Screen: Home shows content in under ~2 s on 4G.
   5. S9b-M5 Demand box shows "Please don't add children's names or flat numbers." in English and Hindi.
