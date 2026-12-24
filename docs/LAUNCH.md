# Launch: bringing real hosts and parents on

For Aditya. What to check first, how to bring a host on, and the exact texts to send. Written 24 Dec 2026 (S-AUDIT run 2a). It replaces the pilot runbook.
When something goes wrong: [`docs/RUNBOOK.md`](RUNBOOK.md). Its last part is about backups.

Address: **aanganhaat.com** · legal version: **`launch-1`** · Aangan is free, for everyone, with no end date.

---

## 1. Before the first real host
Tick every line. One "no" means wait.

| # | Check | How |
|---|---|---|
| 1 | The lawyer has answered the "before launch" rows | `docs/legal/LAWYER-CHECKS.md`: 23, 24, 70 to 76. Today: waiting |
| 2 | One green **Database backup**, from the private place | `docs/RUNBOOK.md` → Backups |
| 3 | `BACKUP_PASSPHRASE` is in your password manager | If you lose it, no backup can be opened |
| 4 | You have read the four pages of `docs/RUNBOOK.md` and filled in the phone numbers | On paper |
| 5 | The alert reaches your locked phone | `docs/PHONE-TESTS.md`, step 149 |
| 6 | No test page is live | Admin → **Pages**. Close or unpublish each one you made while testing. A real resident must never find a test page |
| 7 | Test accounts and test sign-in codes are gone | `docs/LAUNCH-CLEANUP.md` |
| 8 | You have read /terms, /privacy, /contact and /host-agreement on the live app, slowly | – |
| 9 | PostHog → Project settings → "Discard client IP data" is on | Privacy says PostHog sees internet addresses; this makes that smaller |

---

## 2. Bringing a host on
About 30 minutes, in person if you can.

1. **You: draft the page.** Admin → **Drafts** → **New draft**: name, type, category, tower, timings, mobile and first name, as the host gave them to you.
2. **You: send the claim link.** From the draft, **Message** opens WhatsApp. The host signs in with their own mobile number and taps **Yes, it's mine**.
3. **Host: finish the page.** The app shows a list; nothing goes live until every line is done:
   - a confirmed mobile number, and a confirmed flat (one document, deleted after you check it: Admin → **Flat checks**);
   - at least **2 approved photos** of the space, never children (Admin → **Photos**);
   - About, timings and "Host states";
   - food pages: a 14-digit FSSAI number you have checked (Admin → **FSSAI**), a menu, and every line of the food declaration;
   - **the Host Agreement**, ticked by the host, after reading it.
4. **Host: Publish my page.**
5. **Host: first batch.** Your page → Batches and students → days, time, seats, fee.
6. **Host: ask each parent first.** Send the text in section 3 from the host's own WhatsApp. **Add only the parents who clearly said yes.** No answer means no.
7. **Host: add those students.** Name and number of the parent, and the age group. **Leave the child's name blank until the parent has joined.**
8. **Host: invite each parent.** From the batch, **Invite on WhatsApp**. The parent signs in, reads what Aangan keeps, ticks one box and confirms. After that the host can add the child's first name.
9. **Host: UPI.** Fees → UPI ID → the host's own UPI ID → **Test: pay ₹1 to yourself**.
10. **Host: first class.** Today → Mark attendance. Then show Fees, and the Excel files: **Download all students (Excel)** and, in Fees, **Download this month (Excel)**. Payments of tiffin customers are not in an Excel file yet, so don't promise that.

---

## 3. The text a host sends each parent, before adding anyone
From **the host's own WhatsApp**. Replace the words in { }.

**English**
```
Hi {parent}! I'd like to keep my class records on Aangan Haat, a free app for Tulip Violet. If you say yes, it will keep your name, mobile number, your child's age group, class days, attendance and fees. Aangan keeps this for me: I see it for my class, and Aditya Singh, who runs Aangan, and the companies named in its Privacy Notice store it. Your child's first name comes only after you join and agree. Payments stay between us; Aangan never handles money. Privacy: aanganhaat.com/privacy
Shall I add you? Please reply YES. If you don't reply, I won't add you. — {host}
```

**हिंदी** (*ask one Hindi-first neighbour to read it before the first host uses it*)
```
नमस्ते {parent}! मैं अपनी क्लास का रिकॉर्ड Aangan Haat पर रखना चाहती/चाहता हूँ, यह Tulip Violet के लिए एक मुफ़्त ऐप है। आप हाँ कहें, तो इसमें आपका नाम, मोबाइल नंबर, आपके बच्चे का उम्र का ग्रुप, क्लास के दिन, अटेंडेंस और फ़ीस रहेगी। Aangan यह मेरे लिए रखता है: मैं इसे अपनी क्लास के लिए देखती/देखता हूँ, और Aangan चलाने वाले आदित्य सिंह और प्राइवेसी नोटिस में लिखी कंपनियाँ इसे स्टोर करती हैं। बच्चे का पहला नाम तभी आएगा जब आप जुड़कर सहमति देंगे। पेमेंट हमारे बीच ही रहेगा, Aangan पैसों को कभी नहीं छूता। प्राइवेसी: aanganhaat.com/privacy
क्या मैं आपको जोड़ूँ? कृपया हाँ लिखकर जवाब दें। जवाब नहीं आया, तो मैं नहीं जोड़ूँगी/जोड़ूँगा। — {host}
```

---

## 4. Short texts for WhatsApp

**To a host (EN)**
```
Aangan Haat is a free app for Tulip Violet to run your class or home business: attendance, fees and messages to parents in one place. You can download your student list and each month's fees to Excel anytime. Aangan never touches your money: parents pay you directly by UPI or cash. Want me to set up your page with you? It takes about 30 minutes. Aditya
```
**To a host (HI)**
```
Aangan Haat, Tulip Violet के लिए एक मुफ़्त ऐप है, आपकी क्लास या घर के बिज़नेस के लिए: अटेंडेंस, फ़ीस और पेरेंट्स को मैसेज, सब एक जगह। स्टूडेंट की लिस्ट और हर महीने की फ़ीस कभी भी Excel में डाउनलोड करें। Aangan आपके पैसों को कभी नहीं छूता: पेरेंट्स सीधे आपको UPI या कैश से देते हैं। क्या मैं आपके साथ मिलकर पेज बना दूँ? क़रीब 30 मिनट लगेंगे। आदित्य
```
**To a parent who has joined (EN)**
```
You're on Aangan Haat now. In My activities you'll see {child}'s class days, attendance and fees, and you can tell me if {child} will miss a class. You pay me directly, as before. You can take {child}'s details back anytime in Profile → Privacy & data. — {host}
```
**To a parent who has joined (HI)**
```
अब आप Aangan Haat पर हैं। "मेरी ऐक्टिविटी" में {child} की क्लास के दिन, अटेंडेंस और फ़ीस दिखेगी, और {child} किसी दिन न आए तो वहीं बता सकते हैं। पेमेंट पहले की तरह सीधे मुझे। {child} की जानकारी कभी भी वापस ले सकते हैं: प्रोफ़ाइल → प्राइवेसी और डेटा। — {host}
```
**To the society group (EN)**
```
Neighbours, Aangan Haat is a free app only for Tulip Violet: see the classes and small businesses our neighbours run from home, with timings and prices. You can look around without signing in. Nothing is sold by Aangan, and nobody is ranked. aanganhaat.com. Questions: Aditya, Tower B2
```
**To the society group (HI)**
```
पड़ोसियों, Aangan Haat सिर्फ़ Tulip Violet के लिए एक मुफ़्त ऐप है: देखिए हमारे पड़ोसी घर से कौन सी क्लास और छोटे बिज़नेस चलाते हैं, समय और क़ीमत के साथ। बिना साइन इन किए भी देख सकते हैं। Aangan कुछ नहीं बेचता, और किसी को ऊपर-नीचे नहीं रखता। aanganhaat.com। सवाल हों तो: आदित्य, टावर B2
```

**Never write in any text:** that only the host and the parent can see the records; that Aangan checks, approves or guarantees a host; that no answer means yes; "pilot", "free for now" or an end date.

---

## 5. Every day (5 minutes, twice: morning and evening)
1. **Admin home.** Red first: child-safety reports, then overdue complaints. A child-safety report → `docs/RUNBOOK.md`, page 2.
2. **Admin → Reports.** Everything about a page. First reply to a child-safety report within 6 hours, during reply hours (8 am to 10 pm).
3. **Admin → Complaints.** Acknowledge within 24 hours, resolve within 15 days.
4. **Admin → Flat checks, Photos, FSSAI.** Hosts can't publish until you look.
5. **Admin → Requests.** Data requests: within 15 days.
6. **GitHub → Actions → Database backup.** Last night's run is green.

## 6. Every month
- Admin → **Hosts**: who may need a call. Admin → **Asked for**: what neighbours look for, and nobody offers.
- Check the date in `docs/RUNBOOK.md` → Backups → the token.
- Try to open one backup by hand, at least once before launch and then twice a year.

## 7. Things only you can do
- **A change to the Terms** must be shown in the app at least 7 days before it applies (Terms §12). Tell Claude the date, and tell the society group yourself.
- **Lift a pause** Aangan put on a page: Admin → Pages or Reports → **Resume**. No host can do it.
- **The RWA page of totals** stays with you until the lawyer has answered row 69.

## 8. What to look at after the first month
Only numbers the app already counts. No targets were set.

| Question | Where |
|---|---|
| How many hosts are live? | Admin home → Pages live |
| Do hosts mark attendance on class days? | Admin → Hosts (when attendance was last marked) |
| How many parents joined? | Ask the hosts, each batch's list shows it |
| Did people sign up? | Admin home → Accounts |
| Did anything go wrong? | Admin home → Complaints, Reports |

What hosts and parents **tell you** matters more than all of these.
