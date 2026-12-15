# M2 · Host pilot runbook

For Aditya. What to do before, during and after putting the first 1–3 real hosts on Aangan for two weeks (SEGMENTS.md → M2). Written 11 Dec 2026 (S7c).

---

## 1. Before host #1: go / no-go
Tick every line. One "no" means wait.

| # | Check | How |
|---|---|---|
| 1 | S6c → S6d → S7 → S7b → S7c each got your PASS and are merged in that order | STATE.md says so; Production shows "Terms, privacy & complaints" under Profile |
| 2 | `BACKUP_PASSPHRASE` added in GitHub, **and saved in your password manager** | GitHub → repo → Settings → Secrets and variables → Actions. Without it there is no backup, and if you lose it the backups can't be opened |
| 3 | One green Production backup run | Actions → **Database backup** → Run workflow (on `main`) → green, summary says "Restored and checked: N tables, counts match" |
| 4 | Old preview domains removed from Firebase Authorized domains and the reCAPTCHA key | List in STATE.md. Keep only Production and the preview you are testing |
| 5 | Production env checked in Vercel | `PASSKEYS=on` · `CRON_SECRET` set · `NEXT_PUBLIC_HELP_WHATSAPP` set (the /contact page and "Need help? WhatsApp Aditya" use it) · Sentry DSN optional |
| 6 | Test pages on Production | /admin → Pages: count the live and draft pages you made while testing. For each one, choose: keep it hidden (draft or paused) or delete the draft. A real resident must not find a test page on the live service |
| 7 | You have read /terms, /privacy and /contact on Production, slowly | And answered what you can in `docs/legal/LAWYER-CHECKS.md` |
| 8 | PostHog "Discard client IP data" switched on | PostHog → Project settings. The Privacy Notice says PostHog sees IPs; switching this on makes that smaller |

---

## 2. Onboarding a host, step by step
Uses only tools that already exist. Allow ~30 minutes with her, in person if possible.

1. **Draft her page (you).** /admin → Drafts → New draft: business name, type, category, tower, timings, her mobile and first name (from the flyer or from her). Save.
2. **Send her the claim link (you).** From the draft, "Message" opens WhatsApp with her claim link. She signs in with her own mobile number.
3. **Her page (her).** She checks the name, bio, "Host states", photos of the space (never children), and goes live when happy. You check photos in /admin → Photos if they wait for review.
4. **First batch (her).** Your page → Batches and students → Add batch: days, time, seats, fee.
5. **The parent notice (her, before adding anyone).** She sends **section 3's notice** to each parent from her own WhatsApp, and waits a day for any NO. Only once the pilot-1 Privacy page is live on Production (after S7c merges).
6. **Add students (her).** Only the parents who didn't say NO. Batch → Add students (type, paste, or pick from contacts). Child's first name is optional; age group only.
7. **Parent invites (her).** From the batch, she sends each parent their invite on WhatsApp. When the parent taps it and confirms, the child shows as linked.
8. **UPI (her).** Fees → UPI ID → her own UPI ID → **Test: pay ₹1 to yourself** on her phone (Android or iPhone with a UPI app). It should open her UPI app paying herself ₹1.
9. **First class (her).** Today → Mark attendance. Show her Fees and "Download this month (Excel)" so she knows her records are hers.

---

## 3. The notice the host sends each parent (copy as is)
The host sends this from **her own WhatsApp**, before adding the child. Replace `{parent}`, `{child}`, `{host}`.

**English**
```
Hi {parent}! My class records will now be on Aangan Haat, a free app for Tulip Violet. It keeps your name, mobile number, {child}'s first name and age group, attendance and fees. Only you and I can see them. Aangan never handles payments. Privacy: aangan-haat.vercel.app/privacy. If you'd rather not be added, just reply NO. — {host}
```

**हिंदी** — *check the tone with a Hindi-first resident before the first host uses it*
```
नमस्ते {parent}! अब मेरी क्लास का रिकॉर्ड Aangan Haat पर रहेगा — Tulip Violet के लिए एक मुफ़्त ऐप। इसमें आपका नाम, मोबाइल नंबर, {child} का पहला नाम और उम्र-वर्ग, हाज़िरी और फ़ीस रहेगी। इसे सिर्फ़ आप और मैं देख सकते हैं। Aangan पैसों को कभी नहीं छूता। प्राइवेसी: aangan-haat.vercel.app/privacy। अगर आप नहीं जुड़ना चाहते, तो बस NO लिख दें। — {host}
```

This text is **not** in the app's invite message. Adding it there changes a flow, so it belongs to a later segment.

---

## 4. Two lines to send (WhatsApp-ready)

**To a host (EN)**
```
Aangan Haat is a free app for Tulip Violet to run your class: attendance, fees and parent updates in one place. It's a two-week pilot, you can download all your records to Excel anytime, and Aangan never touches your money — parents pay you directly by UPI or cash.
```
**To a host (HI)**
```
Aangan Haat, Tulip Violet के लिए एक मुफ़्त ऐप है — हाज़िरी, फ़ीस और पेरेंट्स को अपडेट, सब एक जगह। यह दो हफ़्ते का पायलट है, आप कभी भी अपना पूरा रिकॉर्ड Excel में डाउनलोड कर सकती हैं, और Aangan आपके पैसों को कभी नहीं छूता — पेरेंट्स सीधे आपको UPI या कैश से देते हैं।
```
**To a parent (EN)**
```
{host}'s class is trying Aangan Haat, a free Tulip Violet app, for two weeks: you'll see {child}'s attendance and fees in one place. Payments still go straight to {host} by UPI or cash — Aangan never touches money.
```
**To a parent (HI)**
```
{host} की क्लास दो हफ़्ते के लिए Aangan Haat आज़मा रही है — Tulip Violet का मुफ़्त ऐप, जिसमें {child} की हाज़िरी और फ़ीस एक जगह दिखेगी। पेमेंट पहले की तरह सीधे {host} को UPI या कैश से जाएगा — Aangan पैसों को कभी नहीं छूता।
```
Hindi lines: check the tone with a Hindi-first resident too.

---

## 5. Daily watch (5 minutes)
1. **/admin home:** red "overdue" boxes first. Then Complaints open / overdue, Requests open, Flat checks, Photos waiting.
2. **/admin → Complaints:** each one shows its timer. Acknowledge within 24 h; child-safety reports need a first reply within 6 h.
3. **/admin → Requests:** data requests (see / correct / delete) are done by hand within 15 days.
4. **GitHub → Actions → Database backup:** last night's run is green (02:30 IST). A red run: open it; the summary says which step failed. Nothing is uploaded unencrypted.

---

## 6. What M2 measures
Only numbers the app already computes. No targets were set; look at them together after two weeks.

| Question | Where the number is |
|---|---|
| How many hosts are live? | /admin home → Pages live |
| How many students did each host add, and how many parents confirmed? | Host → Batches and students (each batch's list; linked parents show as confirmed) |
| Did hosts mark attendance on class days? | Host → Today / Mark attendance (marked days show as marked) |
| Did fees get collected through the app's flow? | Host → Fees: Collected and Not paid yet, per month (also in the Excel export) |
| Did parents use "I've paid"? | Host → Fees: the "Parents say paid — please check" list |
| Did anything go wrong? | /admin home → Complaints open / overdue; /admin → Audit |
| Did people sign up? | /admin home → Accounts |

Plus what hosts and parents **tell you**. That is the main output of M2.

---

## 7. Known risk: previews share the Production database
Every `seg/*` push runs the migrations on the **live** database, and preview tests write test data next to real hosts' data. During M2 that means:
- A broken migration on a branch could break Production before any merge.
- Test pages, students and fees created on a preview are real rows in the live database.

**Recommendation:** a separate preview database before S8 (not built in S7c). It needs from you:
1. A second Supabase project (Free plan is fine), region Mumbai.
2. Its URL, anon key and service key as Vercel **Preview** env vars, and its DB URL/password as GitHub secrets for a preview db-push.
3. Firebase: either a second Firebase project, or the same one with the preview domain (simpler).

Until then: during M2, avoid pushing migrations to `seg/*` branches on days hosts use the app, and never create test data that looks real.

---

## 8. Rollback
If a merged segment breaks something for real hosts:
1. Vercel → Project → Deployments → the previous **Production** deployment → **Promote to Production** (or Redeploy).
2. The database stays as it is. Migrations only add things, so the older app keeps working.
3. Tell me what broke; the fix goes on a branch and through a PASS like any other change.

---

## 9. Backups

**What Supabase already does.** On the Free plan, Supabase makes **no** automatic backups. Pro keeps 7 days of daily backups. Storage files (photos) are never in Supabase database backups. Source: <https://supabase.com/docs/guides/platform/backups>. Check your plan: Supabase dashboard → Organization → Billing. Ours is extra, not a replacement.

**What ours does** (`.github/workflows/db-backup.yml`):
- Runs every night at 02:30 IST, on the Run workflow button, and before every Database migrations run (so a bad migration has a fresh copy from just before it).
- Dumps roles, schema and data of the database (all app tables, sign-in accounts, storage file *records*).
- Encrypts it with AES-256 using `BACKUP_PASSPHRASE` before it leaves the GitHub runner. Only the encrypted file is uploaded. It is kept for 30 days and then deleted by GitHub.
- Then restores that same encrypted file into a throwaway database on the runner and checks every table's row count. The summary says "Restored and checked: N tables, counts match", or the run goes red.
- **Not included:** the photo files themselves (Supabase Storage). Losing them means hosts re-upload photos.
- Cost: each run takes ~3–5 minutes of GitHub Actions time. Nightly ≈ 150 minutes a month, plus one run per migration push. The free allowance for a private repo is 2,000 minutes a month.

**Restore runbook: look at a backup on your own computer** (safe; touches nothing live)
Needs Docker, the Supabase CLI and this repo on your computer. Ask me to do it with you the first time.
1. GitHub → Actions → **Database backup** → the run you want → Artifacts → download `db-backup-<date>-<sha>`. Unzip it: you get one `.tar.gz.gpg` file.
2. In the repo folder, type your passphrase when asked (nothing shows while you type, and it isn't saved in your shell history), then decrypt:
   ```bash
   read -rs BACKUP_PASSPHRASE && export BACKUP_PASSPHRASE
   ```
   ```bash
   scripts/db-backup.sh decrypt ~/Downloads/db-backup-XXXX.tar.gz.gpg /tmp/restore
   ```
3. Restore into a fresh local database and check the counts. `17` is the Postgres version: use the number after "Server: Postgres" in that run's log.
   ```bash
   scripts/db-backup.sh prepare /tmp/restore-proj 17
   ```
   ```bash
   scripts/db-backup.sh restore-check /tmp/restore-proj /tmp/restore
   ```
   It prints a table of every table's row count, matching the backup.
4. Look at the data with any Postgres tool at `postgresql://postgres:postgres@127.0.0.1:25322/postgres`.
5. When done: `scripts/db-backup.sh stop /tmp/restore-proj`, then delete `/tmp/restore` (it holds unencrypted data).

**Restoring into Production** replaces the live data and loses everything since the backup. It is **never automated** and only happens with your explicit go, typed in a session. When it's needed, I write the exact steps for that day first (which backup, what is lost, put the app in maintenance, restore, check counts, re-open) and you approve them before anything runs.
