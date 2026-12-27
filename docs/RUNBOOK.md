# When something goes wrong

For Aditya. Four pages: **1 data breach · 2 child-safety report · 3 app down or a bad release · 4 lost admin phone**. The backup steps are at the end.
Written 24 Dec 2026 (S-AUDIT run 2a). Print it, or keep it where you can read it without Aangan and without your usual phone.

**Look at Aangan Admin twice a day, morning and evening** (`aanganhaat.com/admin`). An alert also comes to your phone when a report or complaint arrives, but an alert can fail: no internet, alerts off, phone changed. The red counts in Admin never depend on it.

**Fill these in once** (nobody can do it for you):

| What | Write it here, on paper, never in this file |
|---|---|
| Nearest police station, and the Gurugram Special Juvenile Police Unit: phone numbers | |
| Your lawyer: name, phone | |
| One person who can reach you when your phone is gone | |
| Where the backup passphrase and the authenticator recovery details are kept | |

---

## Page 1 · Data breach
> **Lawyer to check** (LAWYER-CHECKS row 76). Until then this is our best reading, not legal advice.

**It is a breach when** someone saw, copied, changed or lost personal data they shouldn't have. Examples: a parent sees another family's child; a password, key or backup passphrase is public; a phone or laptop with Excel lists is stolen; a wrong list is sent on WhatsApp. If you aren't sure, treat it as one.

### First ten minutes
1. **Write down the time you noticed.** Two clocks start now (below).
2. **Take screenshots** of what you see, with the time on them. Delete nothing.
3. **Stop it from getting bigger.** Pick the line that fits:
   - One page shows something it shouldn't → Admin → **Pages** → **Pause**.
   - A key or password leaked → change it at the service it belongs to (GitHub, Vercel, Supabase, Google, Firebase, PostHog). Change it first, look for the cause later.
   - The app itself shows people the wrong data → take Aangan offline: Vercel → the project → **Settings** → **General** → **Pause Project**. Visitors see an error page. **Resume Project**, in the same place, brings it back.
4. **Open a Claude Code session** on the repo and write: "Possible data breach. Noticed at {time}. {What I saw}. Read docs/RUNBOOK.md page 1. Look only, change nothing yet."

### Who to tell, and by when
| Who | By when | How |
|---|---|---|
| **The people affected** | The same day | WhatsApp, one by one, never a group. Text below |
| **CERT-In** (India's cyber incident team) | Within **6 hours** of noticing | `incident@cert-in.org.in` or 1800-11-4949, form on cert-in.org.in. Their 2022 rule names service providers and intermediaries. Lawyer to confirm it covers one person's free app; until then, report |
| **Data Protection Board of India** | From **13 May 2027**: at once, then the details within **72 hours** | The Board's website. The DPDP Rules' breach duty starts on that date. Before it, ask the lawyer |
| **Your lawyer** | The same day | Phone |

**Write down for all of them:** what happened, when, whose data (how many people, any children), what kind (name, number, flat, child's first name), what you did, what happens next.

### Ready texts
**To a person affected (EN)**
```
Hi {name}, this is Aditya, who runs Aangan Haat. On {date} at about {time}, {what happened, in one plain sentence}. Your details involved: {for example: name, mobile number}. We stopped it at {time}. What you can do: {for example: be careful with calls or messages that mention your class; never share a sign-in code}. I'm sorry this happened. Ask me anything here, or at the contact on aanganhaat.com/contact.
```
**To a person affected (HI)**
```
नमस्ते {name}, मैं आदित्य, Aangan Haat चलाता हूँ। {date} को क़रीब {time} बजे {क्या हुआ, एक सीधी लाइन में}। आपकी ये जानकारी इसमें थी: {जैसे: नाम, मोबाइल नंबर}। हमने इसे {time} बजे रोक दिया। आप क्या करें: {जैसे: क्लास का नाम लेकर आने वाले कॉल या मैसेज से सावधान रहें; साइन-इन कोड किसी को न दें}। इसके लिए माफ़ी चाहता हूँ। कुछ भी पूछना हो तो यहीं पूछें, या aanganhaat.com/contact पर।
```
**While Aangan is offline (society group, EN / HI)**
```
Aangan Haat is off for a while. We found a problem and are fixing it before we open again. Your classes go on as usual. I'll write here when it's back. Aditya
```
```
Aangan Haat थोड़ी देर के लिए बंद है। एक दिक़्क़त मिली है, उसे ठीक करके ही दोबारा खोलेंगे। आपकी क्लास पहले की तरह चलेंगी। चालू होते ही यहाँ लिखूँगा। आदित्य
```

### Never
- Never say "no data was lost" or "it's safe now" before you know.
- Never delete logs, rows or messages to tidy up. They show what happened.
- Never post names, numbers or screenshots of people's data in a group, a chat with Claude, or GitHub (the repo is public).
- Never wait for the full story before telling the people affected.

---

## Page 2 · Child-safety report
> **Lawyer to check** (LAWYER-CHECKS row 76) before the first real host is on Aangan.

You get an alert that says only "Something new in Admin". Admin → **Reports** shows it in red. We promise a first reply **within 6 hours, during reply hours** (8 am to 10 pm).

### First ten minutes
1. **Is a child in danger right now? Call 112.** Say what you know and where. Do this before anything else, at any hour.
2. Open Admin → **Reports** and read it. **Check that the page is paused.** If it isn't: **Pause page**, reason child safety. Pausing is right even if you doubt the report.
3. **Write down** the date and time, the R number and the exact words, as they were told to you. Don't correct them and don't add your opinion.
4. **Reply to the person who reported** (text below), if they left a way to reach them.
5. **Call Childline 1098** (free, day and night) if you are unsure what to do. Tell them what was reported and do what they say.

### Who to call
| Who | When |
|---|---|
| **112** | A child is in danger now |
| **Childline 1098** | Any worry about a child, any hour. They can send someone |
| **Special Juvenile Police Unit**, or the nearest police station | The report describes abuse, or you have reason to fear it. Under the POCSO Act, section 19, anyone who knows of or fears such an offence must tell them. **It isn't your job to decide if it's true** |
| **Your lawyer** | The same day |

### Ready texts
**To the person who reported (EN / HI)**
```
Thank you for telling us. I have read it myself and the page is paused while this is looked at. If a child is in danger now, please call 112. You can also call Childline on 1098 at any hour. I won't tell the host who reported. I may not be able to share what happens next. Aditya, Aangan Haat
```
```
बताने के लिए धन्यवाद। मैंने इसे ख़ुद पढ़ा है और जाँच होने तक पेज रोक दिया है। अगर कोई बच्चा अभी ख़तरे में है, तो 112 पर कॉल करें। चाइल्डलाइन 1098 पर भी किसी भी समय कॉल कर सकते हैं। होस्ट को नहीं बताऊँगा कि रिपोर्ट किसने की। हो सकता है आगे क्या हुआ, यह न बता पाऊँ। आदित्य, Aangan Haat
```
**To the host, only if they ask, and only if the police haven't told you to stay silent (EN / HI)**
```
Aangan got a report about your page, so it is paused while it is looked at. I can't share what it says or who sent it. Your records stay as they are. If you want to add something, write it here and I will read it. Aditya
```
```
आपके पेज के बारे में एक रिपोर्ट आई है, इसलिए जाँच होने तक पेज रुका हुआ है। उसमें क्या लिखा है या किसने भेजी, यह नहीं बता सकता। आपके रिकॉर्ड वैसे ही रहेंगे। कुछ कहना हो तो यहाँ लिखें, मैं पढ़ूँगा। आदित्य
```

### Never
- **Never investigate.** Don't visit, don't ask neighbours, don't look for proof.
- **Never question the child**, and never ask the parent to question the child.
- Never tell the host what was reported, by whom, or that the police are involved.
- Never name the child, the family or the host to anyone except 112, 1098, the police and your lawyer. Never in a group.
- Never lift the pause because the host is upset, or because nothing has happened for a few days. Lift it when the police, 1098 or your lawyer say it's fine, and write down who said so.
- Never delete the report, the page or a message. If the police or your lawyer ask you to keep something, open a Claude Code session **the same day** and say so: some records are cleaned up by themselves (a deleted account after 7 days, a closed report after 1 year).

---

## Page 3 · App down, or a bad release

### First ten minutes
1. **Is it only you?** Open `aanganhaat.com` on mobile data, not Wi-Fi. Ask one other person.
2. **Is it a service we use?** Look at vercel-status.com and status.supabase.com. If one is red: send the text below, and wait. There is nothing to fix.
3. **Did a new version go live in the last day?** (Vercel → the project → Deployments.) If yes, **roll back**:
   Vercel → the project → Production Deployment → **Instant Rollback** → Continue → **Confirm Rollback**. It takes seconds.
4. **Check it:** open Aangan, sign in, open one class.
5. Open a Claude Code session and write: "Aangan is down since {time}. I did / didn't roll back. Read docs/RUNBOOK.md page 3. Find the cause."

### Know this before you roll back
- **On Vercel's free plan you can go back one version only**, to the one just before. If two bad versions went out, it won't help: ask Claude for a fix instead.
- **After a rollback, new versions stop going live by themselves.** When the fix is merged: Vercel → the project → **Manage** (on the Production tile) → choose the newest deployment → **Confirm**. Until then every fix is stuck.
- The database isn't rolled back. That is fine: database changes only add things, so the older app still works.
- **Back to a version from before 27 Dec 2026 (R4a)?** Then a *new* host's page can't go live, because the old app has no "Page is fine" button. Pages that are live, hidden or were live before work as always.

### Other things that look like "down"
| What people say | What to do |
|---|---|
| "The code doesn't come" | Tell them to use email code or Google. Check status.firebase.google.com |
| Everyone is signed out, or nothing loads after sign-in | Supabase → the project. If it says **Paused**, press the button that brings it back |
| A host's records are missing or wrong | Don't touch anything. Write down the host's page and the time. Open a Claude Code session. **Never restore a backup yourself:** it replaces everyone's data |

### Ready text (society group, EN / HI)
```
Aangan Haat isn't opening right now. We're on it. Your records are not affected as far as we know, and classes go on as usual. For anything urgent, message your host directly. I'll write here when it's back. Aditya
```
```
Aangan Haat अभी नहीं खुल रहा है। हम इसे ठीक कर रहे हैं। जहाँ तक पता है, आपके रिकॉर्ड ठीक हैं, और क्लास पहले की तरह चलेंगी। ज़रूरी बात हो तो होस्ट को सीधे मैसेज करें। चालू होते ही यहाँ लिखूँगा। आदित्य
```
Take out the line about records if you don't know that yet.

### Never
- Never restore a backup into the live app by yourself. It is done only together, with exact steps written for that day, and it loses everything since that backup.
- Never press **Delete Project** at Vercel, or **Pause project** at Supabase, to "restart" something.
- Never merge a second fix while the first one is still going live.

---

## Page 4 · Lost admin phone
You are the only admin. Whoever holds your unlocked phone may have your Aangan sign-in, your authenticator app, your SMS and your email. **Order matters: shut the phone out first, set up the new one last.**

### First ten minutes (from any computer or another phone)
1. **Lock and erase the phone.** iPhone: icloud.com/find → Mark as Lost, then Erase. Android: google.com/android/find.
2. **Block the SIM.** Call your mobile company from another phone. Ask for a new SIM with the same number.
3. **Block your own Aangan account for a day.** Supabase → the project → Authentication → Users → find yourself → ⋮ → **Ban user** → 24 hours. No new sign-in works, and the lost phone is out **within 1 hour**.
4. **Change your email password** and sign out all devices there. Then GitHub, Vercel, Supabase, Google/Firebase: sign out other sessions, change the password.
5. Do you think someone used Aangan with your phone? Then also do **page 1**.

### Before the day is over, once the SIM is blocked or the phone is erased
Steps 6 to 9 go together, in this order.
6. **Remove the old sign-ins.** Supabase → SQL Editor → paste this one line → Run. This is the only line you ever run there by hand. It signs admins out everywhere and deletes nothing else.
   ```sql
   delete from auth.sessions where user_id in (select id from public.profile where 'admin' = any(roles));
   ```
7. **Remove the old authenticator.** Same user page → remove the multi-factor (MFA) factor. Your admin role stays.
8. **Lift the ban.** Same place → **Unban user**.
9. **At once, on the new phone:** sign in to Aangan → open `/admin` → scan the new QR code → type the code. Never leave a gap between steps 7 and 9.
10. Profile → remove the old Face ID / fingerprint entry, turn alerts on, and send a test complaint (Profile → Help and complaints) to see that the alert comes.
11. Admin → **Audit log**: read the lines since the phone was lost. Anything you didn't do → page 1.

**New number for good?** GitHub → the repo → Settings → Secrets → Actions → change `FIRST_ADMIN_PHONE`. Sign in to Aangan once with the new number, then Actions → **Grant admin** → Run. Ask Claude to take the role off the old account.

### Ready text (to hosts and parents you message, EN / HI)
```
Hi, Aditya from Aangan Haat. My phone is lost, so please ignore any message from my number until I write again from a phone you can call back. I will never ask you for a code or for money.
```
```
नमस्ते, Aangan Haat से आदित्य। मेरा फ़ोन खो गया है। जब तक मैं दोबारा न लिखूँ, मेरे नंबर से आए किसी भी मैसेज पर ध्यान न दें। मैं आपसे कभी कोड या पैसे नहीं माँगूँगा।
```

### Never
- Never remove the authenticator first. That alone doesn't sign the lost phone out.
- Never read a sign-in code to anyone, not even "Supabase support".
- Never put the backup passphrase, a recovery code or a password in a chat with Claude, in GitHub or in WhatsApp.

*Checked on a local copy, 24 Dec 2026: removing the authenticator leaves an open sign-in working; a ban refuses it; after the ban ends an old sign-in works again unless step 6 was done.*

---

## Backups

### Where they are
| | |
|---|---|
| When | Every night at 02:30 IST, and before every database change |
| Where | The private repository **`aangan-backups`** → Releases, one per backup. Until its token is set up (below), they stay in this repo → Actions → Database backup → the run → Artifacts |
| How long | 30 days, then deleted by the same job |
| What | The whole database, encrypted. **Not** the photo files |
| Proof | Each run downloads the file again from where it is kept, restores it into a throwaway database and compares every table. The run's summary says "Restored and checked: N tables, counts match" |

Supabase's free plan makes no backups of its own. A red **Database backup** run means last night has no proven backup: open it, read the summary, and tell Claude the same day.

### The token, and the date it stops working
| | |
|---|---|
| Name | `BACKUP_REPO_TOKEN` (GitHub secret in the `aangan-haat` repo) |
| Can do | Read and write files in `aangan-backups`, nothing else |
| **Stops working on** | **____________ ← write the date GitHub shows when you make it** |
| Put in your calendar | Two weeks before that date |

When the token is refused or expired the backup job goes **red**, and no database change goes live until a new token is in place. That is on purpose. Make a new one with the same steps, save it under the same name, run **Database backup** once and write the new date here.

**First set-up**, one click at a time:
1. github.com → **+** → **New repository** → name `aangan-backups` → **Private** → **Create repository** with "Add a README file" ticked (an empty repository can't hold releases).
2. Your picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
3. Name `aangan backups`. Expiration: the longest offered. Repository access: **Only select repositories** → `aangan-backups`. Permissions → Repository → **Contents** → **Read and write**. **Generate token** → copy it.
4. The `aangan-haat` repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** → name `BACKUP_REPO_TOKEN` → paste → **Add secret**. Never paste it anywhere else.
5. **Actions** → **Database backup** → **Run workflow** (branch `main`) → wait for green.
6. Only then: **Actions** → **Delete old backups (public repo)** → **Run workflow** → type `delete` → Run. It refuses if step 5 wasn't green. It deletes only the old backup files (152 on 24 Dec 2026), not the test reports.

### Look at a backup on your own computer (touches nothing live)
Needs Docker, the Supabase CLI and this repo. Ask Claude to do it with you the first time.
1. `aangan-backups` → **Releases** → the one you want → download the `.tar.gz.gpg` file.
2. In the repo folder, type the passphrase (nothing shows while you type), then decrypt:
   ```bash
   read -rs BACKUP_PASSPHRASE && export BACKUP_PASSPHRASE
   ```
   ```bash
   scripts/db-backup.sh decrypt ~/Downloads/db-backup-XXXX.tar.gz.gpg /tmp/restore
   ```
3. Restore into a fresh local database and compare. `17` is the Postgres version: use the number after "Server: Postgres" in that run's log.
   ```bash
   scripts/db-backup.sh prepare /tmp/restore-proj 17
   ```
   ```bash
   scripts/db-backup.sh restore-check /tmp/restore-proj /tmp/restore
   ```
4. Look at it with any Postgres tool at `postgresql://postgres:postgres@127.0.0.1:25322/postgres`.
5. When done:
   ```bash
   scripts/db-backup.sh stop /tmp/restore-proj
   ```
   Then delete `/tmp/restore`. It holds readable personal data.

**Restoring into the live app** replaces everything and loses what happened since that backup. It is never automated. Claude writes the exact steps for that day first, and you approve them before anything runs.

---
*Sources, read 24 Dec 2026: [CERT-In contact page](https://www.cert-in.org.in/s2cMainServlet?pageid=CONTACTUS) · [DPDP Rules, rule 7 and its start date (DSCI brief)](https://www.dsci.in/files/content/knowledge-centre/2025/Insight-Brief-on-DPDP-Rules.pdf) · [Vercel: Instant Rollback](https://vercel.com/docs/instant-rollback) · [Vercel: pausing a project](https://vercel.com/docs/projects/managing-projects#pausing-a-project) · [Child helpline 1098 and 112 (PIB)](https://pib.gov.in/PressReleasePage.aspx?PRID=1942873).*
