# Security review · S12b · 21 Dec 2026

An independent, read-only review of everything **outside** the database's row rules (those were covered in `docs/RLS-AUDIT.md`, S-RLS). A separate review agent did the review with read-only access and no knowledge of the fixes; it wrote the findings, and the main session fixed them. Scope: storage buckets, admin routes and actions, every server action and API route, the client (public env values, HTML injection, redirects, deep links), and dependencies.

## In plain English
- **Nothing Critical or High.** Four Medium findings and five Low ones.
- **Fixed in this PR:** the sign-in redirect could be tricked with an invisible character (F1). Someone could ask Supabase for phone codes directly and try to guess them, or use up the hourly SMS limit (F2, F3). The alerts switch accepted any web address (F6). Opening a flat-proof file could, in a database blip, go unlogged (F8). Three library advisories are patched (F9, part). The security header (CSP) is added in report-only mode (F7).
- **For Aditya to decide (a person would notice):** F4. Any signed-in account can pause a page at once with a child-safety report. That is the S12a promise (act first, review within 6 hours), but a throwaway email account can use it too.
- **For Aditya (dashboard steps):** F2, F5. Set Supabase's phone code expiry to 60 seconds. Remove the Firebase test numbers before launch (in `docs/LAUNCH-CLEANUP.md`).

| Verdict | Count |
|---|---|
| Critical | 0 |
| High | 0 |
| Medium | 4 (3 FIX, 1 for Aditya) |
| Low | 5 (4 FIX, 1 runbook) |

## Findings

| # | Area | File | Severity | Verdict | What, and why |
|---|---|---|---|---|---|
| F1 | Open redirect | `src/lib/auth/flow.ts` (`safeNext`, `safeReturn`) | Medium | **FIX** | `next=` refused `//` and `/\` but not a tab, newline or space after the first slash, which browsers strip, so `/\t/evil.example` became another site after sign-in. Now one check (`isSameSitePath`) refuses control characters and backslashes and confirms the parsed address stays on this site. Test: `auth.test.ts` "S12b F1" (`@critical` unit). |
| F2 | Phone sign-in | `src/app/api/auth/sms-hook/route.ts`, `src/lib/adapters/auth/supabase.ts` | Medium | **FIX** | The Send SMS hook kept Supabase's code for any request, including one someone made to Supabase directly, which they could then try to guess. Now `bridgePhone` (after checking the Firebase token) writes a 30-second mark first (`sms_expect_put`), and the hook keeps a code only if it can take that mark (`sms_expect_take`, single use). Otherwise it answers 403 and keeps nothing. Tests: `sms-hook/route.test.ts`, pgTAP `s12b_launch` (service role only, single use). **Aditya:** also set Supabase → Authentication → Phone → OTP expiry to 60 s. |
| F3 | Phone sign-in limit | same as F2 | Medium | **FIX (reduced) · watch item** | Those direct requests also counted toward the project's hourly SMS limit. With the hook refusing them, Supabase gets an error and keeps no code. **S12c (21 Dec 2026) docs check:** Supabase's docs don't say whether a send the Send SMS hook refuses still counts. The Production checklist (supabase.com/docs/guides/deployment/going-into-prod, "Auth rate limits") counts `/auth/v1/otp` as "sum of combined requests" (360 OTPs an hour, changeable in Authentication → Rate Limits), which suggests every request counts, refused or not; the Send SMS hook page (guides/auth/auth-hooks/send-sms-hook) doesn't mention limits. Not settled: it stays a phone-test watch item ("too many requests" during the phone test → raise the limit in Authentication → Rate Limits). |
| F4 | Page reports | `src/app/report/[code]/actions.ts` → `page_report_open` | Medium | **DECIDED (Aditya, 21 Dec 2026) → FIX in S12c** | Any signed-in account could pause any live page at once with "child safety", up to 5 a day. Aditya kept "pause first" and chose limits over a confirmed-flat rule. S12c: **2 child-safety reports a day per account** (3rd → "call 112" screen, nothing filed, page untouched); **reporter hold**: an account with 2 child-safety reports closed with no finding (Resumed / No action) in 30 days still files, but its report doesn't pause; `/admin` shows it red ("reporter had 2 no-finding reports"); the reporter is never told. The S12a page hold stays. Tests: pgTAP `s12c_report_limits`, e2e `s12c-reports.spec.ts` (@critical). |
| F5 | Firebase test numbers | Firebase project (console) | Low | **Runbook** | The two fictional numbers (+91 99999 00011 / 00022, fixed code) sign in on Production too. Kept for the phone test (Q4); removal steps are in `docs/LAUNCH-CLEANUP.md`. |
| F6 | Push endpoint | `src/app/alerts/actions.ts` | Low | **FIX** | A subscription could be any `https://` address, so the server would send alerts to a made-up address. Now only the push services browsers hand out (Apple, Google FCM, Mozilla, Microsoft) are accepted; dev/CI's fake address only in fake mode. Test: `src/lib/push/endpoint.test.ts`. |
| F7 | No CSP | `src/proxy.ts` | Low | **FIX (switch built, S12c 21 Dec 2026)** | Nonce-based Content-Security-Policy (S12b, Report-Only). S12c adds the server switch `CSP_ENFORCE`: unset = Report-Only, `1` = blocking (same policy, still reporting to `/admin`). CI runs every phone test with `CSP_ENFORCE=1`; `s12c-csp.spec.ts` (@critical) checks sign-in, uploads, alerts, Excel, WhatsApp/UPI and admin see zero violations. **On in Production = Aditya's step** after the 4-step gate in `docs/LAUNCH-CLEANUP.md` §7. |
| F8 | Admin audit | `src/app/admin/actions.ts` (`adminOpenFile`) | Low | **FIX** | The 2-minute link to a flat-proof file was made even if the audit call failed. Now the audit row is written first, and no audit row means no link. Test: `src/app/admin/open-file.test.ts`. |
| F9 | Dependencies | `pnpm-lock.yaml` | Low | **FIX (part) / ACCEPTED** | `pnpm audit --prod`: 5 high, 3 moderate, 2 low. Patched with overrides: `websocket-driver` → 0.8.3 (3 high), `semver` → 7.8.6, `minimatch` → 11.0.10. **Accepted (not reachable):** `@grpc/grpc-js` <1.13.6 (high + low; only in Firestore, which the app never imports; firebase pins 1.9); `unzipper` ≤0.12.4 Zip Slip (high; through exceljs, and the app only reads Excel in memory, never extracts to disk; admin-only upload); `uuid` <11.1.1 (moderate; exceljs uses v4 only); `glob` (moderate; exceljs writing only, no user patterns). Recheck when firebase or exceljs ship a release that pulls the fixed versions. **S12c recheck (21 Dec 2026):** `firebase` 13.5.1 pulls `@grpc/grpc-js` ~1.14.7 (fixed) (fixed), tried in a scratch copy: `pnpm audit --prod` 5 → 3, but 9 routes grow by 0.1 KB gz and the brief allows no growth, so **not upgraded in S12c**; `@grpc/grpc-js` stays ACCEPTED (Firestore is never imported, so it never loads) and the upgrade is on the STATE list; `exceljs` has no release since 4.4.0 (Dec 2024), so `unzipper`, `uuid` and `glob` stay ACCEPTED as above. |

## Checked and found OK
- **Storage.** `verification` and `photo-review` are private: owners can only upload into a path the database reserved, and can't list or overwrite. Admins read through `is_admin()` (aal2 + TOTP < 12 h). Signed read links last 120 s. `space-photos` is public by exact address only, with no list or write policy, and unguessable UUID paths. There is no export or backup bucket: Excel files are made in memory.
- **Admin.** Every admin server action re-checks the gate on the server, not only in the layout. Every admin write goes through a user-scoped `admin_*` function, so the database's `is_admin()` applies even to a direct POST. Non-admins get a 404.
- **Server actions and API routes.**
  - The SMS hook checks its signature in constant time.
  - The Firebase token is checked properly (RS256, audience/issuer/age, phone provider, number match, limits, single use).
  - Cron routes check their secret in constant time.
  - Exports accept POST only, same origin, `no-store`, with a daily limit and audit in the database. Excel cells hold values, never formulas.
  - IDOR: every id from the phone goes to a user-scoped function or table, so the database enforces ownership.
  - Errors are fixed codes, and action arguments are kept out of the logs.
- **Client.**
  - Every `NEXT_PUBLIC_*` value is public by design.
  - `dangerouslySetInnerHTML` appears only with the app's own data: the perf JSON (escaped), the Speed Insights snippet and the QR SVG. It never holds user text.
  - WhatsApp and UPI links are built from normalised and encoded values only.
- **Flags.** None bypasses sign-in. `/dev/ui` is hidden on Production, and the Firebase e2e mode is refused there.

## How it was done
- Review agent: a Claude Code subagent with read-only tools, given the brief's checklist and pointed at `docs/RLS-AUDIT.md` so it would not redo the database. Its raw notes stayed in the session; this file is the record.
- Fix rule (S-RLS Q2): fix every Critical / High, and every Medium that only tightens (a person sees no change). Anything a person would notice goes on Aditya's list. F4 is the one such item.
