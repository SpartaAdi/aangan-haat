# Launch clean-up runbook (S12b)

**Nothing here has been done on Production.** Q4 (Aditya, 21 Dec 2026): keep the test data until the full phone test is finished, then remove it as a pre-launch audit step. Deleting an account has a **7-day wait**, so start by **29 Dec 2026** for a first-week-of-January launch.

Order: (1) accounts → (2) pages → (3) test numbers → (4) preview-only settings → (5) old settings → (6) check with the count query. §7 (the blocking security header) has its own gate and can go before or after.

## 1 · Test accounts (the S12a "Delete my account" flow)
For each account below: sign in on a phone → Profile → Privacy & data → **Delete my account** → confirm. Its pages close at once. The account goes after 7 days (nightly step), and backups roll off within 30 days.

| Account | How it signs in | Notes |
|---|---|---|
| Firebase test number +91 99999 00011 | SMS (fixed code, Firebase test list) | Used as parent/resident in the phone tests. Has a page from 4 Dec (see §2). |
| Firebase test number +91 99999 00022 | SMS (fixed code) | Second parent (S5 invites). |
| Supabase test numbers 9999900001, 9999900002, 9999900003 | SMS (fixed code, Supabase test list; never reach the hook). **The code used until 24 Dec 2026 was in this public file: change it in the dashboard, or remove the numbers** (§3) | Most were deleted by hand on 30 Nov. Run the count query to see if any still exist. |
| Any other sign-up Aditya made only to test | as used | Check Profile → name. Keep Aditya's own admin account. |

If an account can't sign in any more (number already removed from a test list), use `/admin` → the account's request flow, or ask in the next segment for a one-off admin action that writes `audit_log`. Never delete rows by hand (CLAUDE.md).

## 2 · Test pages
Each closes at once when its owner's account is deleted (§1). If the owner is a real account you're keeping, the owner taps Your page → More → **Close this page** instead.

| Page | Where it came from |
|---|---|
| "Tes2" (oven photo) | Firebase test sign-up (S4 phone test) |
| The page whose bio starts "Here's my 4-step playbook: CFO/CTO/CEO…" | pasted test text |
| The page made by +91 99999 00011 on 4 Dec | phone test |

## 3 · Test numbers (dashboards)
1. **Firebase** console → Authentication → Sign-in method → Phone → *Phone numbers for testing*: delete +91 99999 00011 and +91 99999 00022. (Security review F5: these work on Production too.)
2. **Supabase** dashboard → Authentication → Sign In / Providers → Phone → *Test phone numbers*: remove 9999900001–03.
3. While there (security review F2): Supabase → Authentication → Phone → **OTP expiry = 60 seconds**.

## 4 · Preview-only settings (Vercel → Settings → Environment Variables)
Names only. Check each is **not** set for Production:
- `ROSTER_TEST_TOOLS` (preview test buttons)
- `PERF_TRACE` (timings; off on Production unless `1`)
- `FAKE_PUSH_LOG` (dev only)

## 5 · Old settings to remove (VerifyNow is gone since S12b)
In Vercel → Environment Variables, delete if present (all environments):
- `MESSAGE_CENTRAL_CUSTOMER_ID`
- `MESSAGE_CENTRAL_PASSWORD`
- `MESSAGE_CENTRAL_KEY`
- `PHONE_VERIFY_PROVIDER` if it says `verifynow` (it now reads as `firebase`, so it's harmless, but untidy)

## 6 · Check: this read-only query should return 0 in every column
Run in Supabase → SQL editor (read-only, changes nothing). Run it 8 days after §1 (after the 7-day wait and the nightly step).

```sql
select
  (select count(*) from auth.users
    where phone in ('919999900011', '919999900022', '919999900001', '919999900002', '919999900003'))          as test_accounts,
  (select count(*) from public.profile
    where phone in ('919999900011', '919999900022', '919999900001', '919999900002', '919999900003'))          as test_profiles,
  (select count(*) from public.business
    where closed_at is null and status in ('live', 'paused', 'draft')
      and (name ilike 'tes2' or bio ilike '%4-step playbook%'))                                              as test_pages_open,
  (select count(*) from public.account_deletion where cancelled_at is null and due_at < now() - interval '1 day') as deletions_overdue;
```

If `test_pages_open` is not 0 but the owner is a real account, close the page from that account (§2). If `deletions_overdue` is not 0, the nightly step hasn't run: check the "Database backup" and cron runs before anything else.

## 7 · Turn on the blocking security header (CSP) on Production (S12c, security review F7)
The switch is built and **off on Production**. CI and every Preview run it on (`CSP_ENFORCE=1`). Nothing in the code changes when you turn it on.

**Gate, in this order:**
1. **W22 passes on the phone**, with M6 = every sign-in way (SMS, email code, Google, Face ID / fingerprint), a photo upload, and turning alerts on.
2. **7 days of 0:** after that, the CSP line on `/admin` shows **0** violations for 7 days. If it shows any, each one is explained in STATE and either allowed in the policy (`src/lib/security/csp.ts`, by a fix segment) or shown to be noise (for example a browser extension).
3. **Switch on:** Vercel → Settings → Environment Variables → add `CSP_ENFORCE` = `1` for **Production** only → Deployments → Redeploy the latest Production deployment.
4. **W23-M1 the same day** (docs/PHONE-TESTS.md): SMS sign-in on the iPhone and the Android, then email code and Google; `/admin` CSP line still 0.

**Way back (about 2 minutes):** Vercel → Environment Variables → delete `CSP_ENFORCE` (Production) → Redeploy. The header goes back to Report-Only; nothing else changes.

**Check it's on:** open any page on Production in a desktop browser → developer tools → Network → the page → Response headers show `content-security-policy` (not `…-report-only`).

