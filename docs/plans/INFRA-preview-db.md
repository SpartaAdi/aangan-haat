# Preview database (S-INFRA Part C, 15 Dec 2026)

Goal: a push to a `seg/*` branch never touches Production's database. Previews run on their own Supabase project
with fake SAMPLE data only.

## Already decided (Aditya, S-INFRA brief)
- Previews sign in by **email code**; phone + Google stay Production-only.
- Fake data only: towers A1–A6, B1–B24 (from the migrations) + 4 "SAMPLE" hosts (`supabase/preview-seed.sql`).
- New preview-only GitHub secrets; Production secrets untouched.
- A sleeping preview database stops a branch push with a plain "wake it" message.

## What the code does now (built in S-INFRA)
| Push | Database job | Uses secrets |
|---|---|---|
| `main` | backup → migrate **Production** (unchanged) | `SUPABASE_*` |
| `seg/**` | migrate **preview** → add SAMPLE data the first time → list migrations | `PREVIEW_SUPABASE_*` only |
| `seg/**` before the preview secrets exist | says "Preview database not set up yet", migrates nothing | none |

Before this segment a branch push migrated Production. From the S-INFRA merge on, it can't.

## Aditya's steps (only he can do these) — then say "done"
1. **Create the project.** supabase.com → New project → name `aangan-preview`, region Mumbai (ap-south-1), Free plan.
   Save the database password in your password manager. (Free plan allows 2 active projects; if Supabase refuses,
   tell me and we pick another route.)
2. **Email sign-in by code.** In `aangan-preview`: Authentication → Sign In / Providers → Email: on, "Confirm email"
   on. Then Authentication → Emails → Templates, for each of **Confirm signup**, **Magic link** and **Change email
   address**: subject `Your Aangan Haat code: {{ .Token }}`, body = the text of `supabase/templates/email-code.html`
   (the same as Production), Save. Leave Phone and Google off. **On the same Email page: "Email OTP length" = 6, Save.**
   A new project may stand at 8, and the app has 6 boxes: then no code can ever work (found 30 Dec 2026, R5a; since then
   every push and every "Try it · fresh start" checks the number, `scripts/ci-code-length.sh`). (Without your own mail
   server, Supabase only sends to members of your Supabase organisation, a few an hour. The preview has one: its mails
   come from "Aangan Haat (preview)".)
3. **Sign-in addresses.** Authentication → URL Configuration → Site URL: your preview link base
   `https://aangan-haat-git-seg-s-infra-spartaadis-projects.vercel.app`. Redirect URLs → Add:
   `https://*-spartaadis-projects.vercel.app/**`. Save.
4. **Three GitHub secrets** (github.com/SpartaAdi/aangan-haat → Settings → Secrets and variables → Actions →
   New repository secret):
   - `PREVIEW_SUPABASE_PROJECT_REF` = the project's Reference ID (Project Settings → General).
   - `PREVIEW_SUPABASE_DB_PASSWORD` = the password from step 1.
   - `PREVIEW_SUPABASE_ACCESS_TOKEN` = a new token from supabase.com → Account → Access Tokens → Generate
     (name it `github-preview`).
5. **Vercel Preview settings** (vercel.com → aangan-haat → Settings → Environment Variables). For each name below:
   open it, and if it applies to "Preview", change only the **Preview** copy (untick Preview on the shared one and
   add a new one for Preview only). Production stays exactly as it is.
   - `SUPABASE_URL` = `https://<Reference ID>.supabase.co`
   - `SUPABASE_PUBLISHABLE_KEY` = aangan-preview → Project Settings → API Keys → Publishable key
   - `SUPABASE_SECRET_KEY` = same page → Secret key
6. Tell me "done". I then push `seg/s-infra` once: its database job should migrate the preview project, add the
   SAMPLE data and list the migrations, while Production's list stays the same (I'll show both).

## Known limits on previews (questions for Aditya)
1. The Phone and Google buttons still show on previews but won't work there (phone falls back to "Sign in with
   Google or email instead"). Hiding them is an app change. **Recommended: leave as is.**
2. Hosts must add a mobile, and previews have no SMS, so host screens can't be signed into on a preview with a new
   account. **Recommended:** later, a manual "make my preview account a host" button in GitHub Actions (preview
   only). Not in this segment.
3. Pushes and push alerts (`VAPID_*`, Firebase) keep their current Preview values; they don't touch the database.
4. Stronger guard, optional: move Production's three secrets into a GitHub **Environment** "production" that only
   `main` can use. Then even an edited workflow on a branch can't read them. This changes where Production secrets
   live, so only with your OK.
