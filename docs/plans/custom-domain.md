# Custom domain aanganhaat.com: plan and status

**S-DOMAIN, 21 Dec 2026: the code side is DONE.** Domain: `aanganhaat.com` (apex is the main address; `www` redirects to it). Status per row below: **DONE** (in the code, S-DOMAIN) · **Aditya** (dashboard step, `DOMAIN-SWITCH-STEPS.md`) · **automatic**.

S10c Part I, 13 Dec 2026 (the plan); S-DOMAIN, 21 Dec 2026 (the switch).

## What changes for people
- **Old links and QR codes keep working:** `aangan-haat.vercel.app` stays as a permanent redirect to the new domain (ARCHITECTURE.md §9, 25 Nov).
- **Passkeys (fingerprint / Face ID) must be made again once.** A passkey belongs to one domain. Everyone falls back to an SMS or email code and is offered a new passkey.
- **Phone alerts must be turned on again once.** Each phone's alert subscription is saved with the site's address, and a deployment only sends to its own address (origin guard). People see "Phone alerts on this phone" as Off and tap it again.
- Signed-in sessions: cookies belong to a domain, so everyone signs in once more on the new domain.

## Every place the address is used
| # | Where | What to change | Who | Status (21 Dec 2026) |
|---|---|---|---|---|
| 1 | Code: `src/lib/origin.ts` (canonical origin for links, QR, OG, push guard) | Set env `NEXT_PUBLIC_SITE_ORIGIN=https://<domain>` in Vercel Production. Since S10c no hard-coded address is left in app code (only in tests and comments). | Aditya (env) | **DONE** in code: the fallback is now `https://aanganhaat.com` (a missing env var gives the domain, not vercel.app). Aditya still sets the env var (belt and braces). |
| 2 | Vercel project › Domains | Add the domain; set it as Production; make `aangan-haat.vercel.app` redirect (308) to it | Aditya | **Aditya** (Domains: add apex + www, www → apex). **Changed:** Vercel can't redirect the project's own `.vercel.app` name, so the old-address redirect is **DONE in code** (`src/proxy.ts`, 308, Production only, exact host). Off switch: `OLD_HOST_REDIRECT=off` in Vercel Production + redeploy. |
| 3 | Supabase › Auth › URL configuration | Site URL = new domain; add `https://<domain>/**` to redirect URLs (keep the old one until the switch is done) | Aditya | **Aditya** |
| 4 | Supabase › Auth › Passkeys | RP ID = `<domain>`, allowed origin `https://<domain>` (passkeys made on the old RP ID stop working: see above) | Aditya | **Aditya** (RP ID `aanganhaat.com`) |
| 5 | Google OAuth client (Google Cloud console) | Add the new authorised JavaScript origin + redirect URI | Aditya | **Aditya** |
| 6 | Firebase (phone SMS) › Authentication › Authorized domains | Add the domain; the SMS text names the Firebase app, check it reads right | Aditya | **Aditya** |
| 7 | reCAPTCHA (used by Firebase phone sign-in) | Add the domain to the key's allowed domains | Aditya | **Aditya** |
| 8 | Web Push (VAPID) | Keys stay the same. The subject (`VAPID_SUBJECT`) is an email, so it doesn't change | — | No change |
| 9 | Push subscriptions in the database | Not rewritten (shared DB rule). Old rows (old origin) stop getting alerts and are removed after 60 days by the nightly job | Automatic | **automatic** (nightly job, 60 days) |
| 10 | PostHog | Add the domain to authorised URLs / toolbar; events keep flowing | Aditya | **Aditya** |
| 11 | Sentry | Add the domain to allowed domains, if the filter is on | Aditya | **Aditya** |
| 12 | OG images and share links (`/og/p/...`, `metadataBase`) | Follow #1 automatically | — | **automatic** (follows #1; previews use their own host) |
| 13 | Web app manifest (`src/app/manifest.ts`) | Relative paths: nothing to change. Installed Home Screen apps keep the old address: people add the app again from the new domain (the old one redirects) | People, once | **People, once** (PHONE-TESTS: re-add the Home Screen app) |
| 14 | Legal pages (Terms, Privacy) | Replace any written address; mention the new domain | Claude (copy) | **DONE** (Terms, Privacy, Host Agreement, Contact; en + hi summaries; non-material fix to `launch-1`) |
| 15 | `wa.me` texts (share, claim, trial, help) | Built from #1: nothing to change | — | **automatic** (follows #1) |
| 16 | Printed posters already on noticeboards | QR goes to the old address, which redirects: still fine | — | **automatic** (old address redirects in code) |

## Order on the day
1. Buy the domain (Aditya checks the price). Add it in Vercel (#2) **without** redirecting yet; wait for HTTPS.
2. Add the domain to Supabase redirect URLs (#3), Google (#5), Firebase (#6), reCAPTCHA (#7), PostHog/Sentry (#10, #11).
3. Set `NEXT_PUBLIC_SITE_ORIGIN` (#1) and the Supabase Site URL (#3); redeploy Production.
4. Switch the passkey RP ID (#4).
5. The redirect from `aangan-haat.vercel.app` is in the code: it starts on the first Production deploy after the merge (no dashboard step).
6. Phone test: sign in by code, make a passkey, turn alerts on and send a test alert, share a page, scan an old QR code.

## Cost
- Domain: Aditya checks the registrar's price (₹ per year).
- Vercel custom domain on Hobby: ₹0. Supabase, Firebase, Google, PostHog, Sentry: ₹0 for this change.
