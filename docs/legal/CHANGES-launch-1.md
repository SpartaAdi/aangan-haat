# What changed from `pilot-1` to `launch-1` (S12b, 21 Dec 2026)

Plain English, page by page. `launch-1` goes live on merge with a one-time "We've updated our terms" screen (Q1). The lawyer reviews it in the pre-launch hour; if wording changes, it becomes `launch-2` before launch day. Lawyer questions are in `LAWYER-CHECKS.md` (rows 34–44). The pages themselves never show a lawyer note.

## Terms of Use (`/terms`)
1. Removed "Aangan is in a pilot…" and "some things in older plans are not built yet". The page now simply says it describes only what the app does today.
2. Added: if you run a page, the **Host Agreement** applies too, and wins for hosts if the two differ.
3. "What Aangan is" now lists **food** among the page types, plus the food/service record keeping that exists (orders, tiffin roster, job log).
4. "Nothing to pay Aangan, now or later in this pilot" → "Nothing to pay Aangan."
5. "A full Host Agreement will come later; until then, this section is it" → you accept the Host Agreement with one tick before your first page goes live.
6. Food: "Food pages can't go live yet" → **a food page stays a draft until its 14-digit FSSAI number is checked by Aditya on FoSCoS and you tick every line of the Food Seller Declaration.** Orders are on WhatsApp, never inside Aangan.
7. Reports: "use Raise a complaint" → **tap Report this page** on the page. A child-safety report pauses the page at once; first response within 6 hours. The host is never told who reported.
8. Closing your account: "no button yet; we do it within 15 days" → **Profile → Privacy & data → Delete my account**: 7-day wait (Keep my account to change your mind), pages close at once; or ask us and we do it within 15 days.

## Privacy Notice (`/privacy`)
1. Removed "in the pilot".
2. New row in "What we keep": **that you ticked the Host Agreement** (version, date and time, language). Why: to prove what a host agreed to.
3. New row: **a phone's alert address** (from Apple, Google or Mozilla) and its two keys, only if you turn alerts on. Deleted when alerts are off, you sign out on that phone, or the service says it no longer works.
4. Who processes data: **Vercel** row now names **Speed Insights**: the page address without the part after "?", timings and device type, no names or numbers.
5. New processor row: **Apple / Google / Mozilla push services**, only when alerts are on. The alert text is encrypted, so they can't read it; their servers may be outside India.
6. New paragraph **Security reports**: browsers report blocked content; we keep only a daily count of rule + outside website, never the page address, account or internet address. Deleted after 90 days.
7. Already in `pilot-1` since S12b Part 0 (carried over unchanged): the Download / What you agreed to / Delete buttons, page reports (1 year), complaints (deleted with the account or 1 year after closing), child take-back keeps fees as "Removed student", the account-deletion details, and the child-safety pause with a 6-hour reply.
8. Every processor named was checked in the code: Supabase (database, sign-in, files; Mumbai), Vercel (hosting, Speed Insights), Google Firebase (SMS codes, reCAPTCHA), PostHog (counts, EU), Sentry (errors), GitHub (encrypted backups), Gmail (email), the push services. Mailpit (dev only) is not named.

## Grievance & contact (`/contact`)
1. New first line: **About a page: open it and tap Report this page.** Child safety pauses at once; the host is never told who reported.
2. Personal-data requests: most can now be done in **Profile → Privacy & data**; otherwise within 15 days, as before.
3. Complaint retention: "kept until your account is deleted" → **deleted with your account, or 1 year after they are resolved or closed**. Page reports: 1 year after closing.

## Host Agreement (`/host-agreement`), new
Adapted from Legal Pack 1 v0.2 §3, keeping only what the app does today:
- **Removed** (not built): the RWA periodic report, the "Society permission on file" chip, the class-photo batch feature, the CCTV guide, the "Featured" page. Aangan lists pages in its own order; nobody pays to be first.
- **Rewritten to match the code:** "matched against FSSAI's public register" → Aditya checks the 14-digit number on FoSCoS. "Verified residents" → residents of Tulip Violet who signed in (badge rule 8: no "verified"). The Report button is S12a's **Report this page**; a child-safety report pauses at once. Food illness: tell Aangan within 24 hours (Profile → Help and complaints, or WhatsApp).
- **Kept:** your business, your prices, your tax; be truthful ("Host states…" is you); children always supervised, no photos without each parent's written consent, POCSO s.19/s.21 duty to report (112 / 1098); money straight to you; customers' data only for your business; Excel export any time and 30 days' notice before Aangan closes; you're responsible for your own acts (indemnity, lawyer item); ending the agreement.
- The **Food Seller Declaration** (§7A, `food-1`, S11a) stays its own screen and is linked, not copied.
- The tick screen shows a 6-line summary (EN + HI) and a link to the full text.

## Ideas disclaimer (`/ideas/disclaimer`), new
Adapted from Legal Pack 1 §6: general information only, not legal, tax or financial advice. Rules change, so check the official source. **No promises about money** (the "Help me set a price" sheet only adds up your own numbers). Society permission is not a government licence. It's your decision; speak to a lawyer or CA. Spot an error? Use Complaints.
- **Removed** (not built): "Discover Yourself", the "recipe cost calculator", and per-card "last checked" dates. The idea cards don't show a checked date today, so the page doesn't promise one.
- Each idea page now ends with one line: "General information, not legal, tax or financial advice. Read the disclaimer." It links here.

## Consent screen (`consent.launch-1`)
- Terms + Privacy and the 18+ line: same meaning, new version name.
- **Alerts (optional) wording changed.** `pilot-1` listed "fee reminders" and "order ready" alerts, which the app doesn't send. `launch-1` lists what it does send: a class cancelled today, a changed time, a reply to your trial request. People who already turned alerts on are **not** asked again (a narrower description of the same choice). Flagged for Aditya and the lawyer (row 43).

## S-DOMAIN wording fix to `launch-1` (21 Dec 2026), non-material, no re-accept
Aditya chose to keep the version name `launch-1` (S-DOMAIN Q4, "Go with defaults"): `launch-2` stays free for the lawyer's changes, and moving to it in today's code would ask everyone to accept again (consent and Host Agreement versions follow the page version). Like the S12b Part 0 Privacy fix, these are factual corrections, so nobody is asked again and the consent log keeps `launch-1`.
1. **The address.** Terms, Privacy and the Host Agreement say once, in their first lines, that Aangan is "the app at aanganhaat.com". The Contact table gets an "App: aanganhaat.com" row. Summaries "In short": Terms s1 and Privacy s1 name aanganhaat.com, in English and Hindi. The address is fixed text ({{SITE}} = `aanganhaat.com`), never a preview's address. Contact email stays aanganhaat.app@gmail.com (S-DOMAIN Q3).
2. **Child-safety reports (LAWYER-CHECKS row 45).** "A child-safety report pauses the page at once" → **"may pause the page while we check"**, everywhere it is promised: Terms (Reports), Privacy (Reports about a page), Host Agreement ("Aangan may…"), Contact (About a page), the Host Agreement summary s6, the Report screen note (`report.childNote`) and the "We've updated our terms" list (`reaccept.l4`), in English and Hindi. Why: since S12c a report from an account or about a page on hold is filed without pausing (report limits, F4), so "at once" was not always true. The 6-hour first response and "the host is never told who reported" are unchanged.

## S13c additions to `launch-1` (22 Dec 2026), no re-accept
Aditya chose to add these inside `launch-1` (S13c Q5), because only his own and test accounts exist and test data is deleted before launch on 3 Jan. Nobody is asked again.
1. **Privacy §2, what we collect:** a row for the **waitlist** (child's first name and age group, or "for me"; dates) and a row for the **fee pause** (two dates).
2. **Privacy §4, who sees what:** a new row, "A host with a waitlist". She sees the child's first name, age group, the parent's first name and the date. The mobile number only after she offers a seat. Never the flat or tower. Nobody else sees who is waiting, or how many. "Fee pauses" added to the host's and the parent's rows.
3. **Privacy §5, how long:** waitlist name deleted at once when the entry closes; an entry still waiting closes after 180 days; the rest is deleted 90 days after closing. Fee pauses stay with that month's fee record.
4. **New consent sentence `child-2`, used only on the waitlist** (English and Hindi). `child-1` is unchanged for trials and classes, and both stay valid. A parent who joins the class from the waitlist isn't asked again, because `child-2` already covers it. An adult joining for themselves sees one line, no box (as on trials).
5. **Not changed:** the "In short" summaries. Privacy s4 still says "Hosts see only their own students' details" (LAWYER-CHECKS row 49).

## S13e additions to `launch-1` (22 Dec 2026), no re-accept
Added inside `launch-1` with Aditya's OK ("Go with defaults, no real residents yet"): only his own and test accounts exist, and it goes live before the 3 Jan launch. Nobody is asked again. `child-1` and `child-2` are unchanged, and there is no new consent box: rating is something an adult chooses to do, with one line on the screen ("{host} doesn't see your name. In a small class, {host} may still guess.").
1. **Privacy summary s4 ("In short"), English and Hindi:** first sentence corrected, because of the S13c waitlist. Was "Hosts see only their own students' details." Now "Hosts see their own students' details. If you join a waitlist, that host sees the first names and age group, and your number only after offering you a seat." The sentence about WhatsApp is unchanged. LAWYER-CHECKS row 49 stays open.
2. **Privacy §2, what we collect:** three rows. Ratings (including that the app counts the linked student's "Present" marks to check who may rate), recommendations, and facts about a page (first live month, dates classes were held, no names).
3. **Privacy §4, who sees what:** what everyone sees from 5 ratings, 5 recommendations and 10 classes; a new row for the host (totals only, may still guess in a small class); the admin row says count, average and ratings per day, not who.
4. **Privacy §5, how long:** ratings and recommendations until the person removes them, their account or the page is deleted. Taking back a child's details deletes the rating too, unless another child is still linked. Dates classes were held: until the page is deleted.
5. **Terms §7:** one rule. Rate honestly from your own experience, no payment or pressure, and Aangan may hide stars while it checks a complaint.
6. **Host Agreement §9:** a page may show stars, recommendations and facts; the host can't turn them off, can ask for a check, and must not pay or press anyone or try to find out who rated.
7. **Both switches (ratings, recommendations) are Off when this goes live**, so none of it is used until Aditya turns them on.

## S13b additions to `launch-1` (22 Dec 2026), no re-accept
Added inside `launch-1` with Aditya's OK ("Go with defaults"): only his own and test accounts exist, and it must go live before the 3 Jan launch. Nobody is asked again. `child-1`, `child-2` and every yes already given are unchanged.
1. **New consent sentence `child-3`** (messages › `myProgress.box`, English and Hindi): one unticked box per child **and per class**, asked only when the host uses the tool. No level or badge can be saved without it. Kept in its own table (`progress_consent`), not in `consent`, so stopping levels can never look like removing the child. An adult student sees one line and a button instead, saved as `progress-self-1`.
2. **Privacy §2, what we collect:** a row for the level reached with its date, badges, the attendance count for them (counted when the screen opens, not saved), and the yes itself.
3. **Privacy §3:** "…or track a child beyond the attendance the host keeps **and, only if you say yes, the level and badges for that class**."
4. **Privacy §4, who sees what:** the host sees the level and badges she recorded, and only after a yes; she can't tell "no" from "not answered". The parent sees their own child's; other parents never do.
5. **Privacy §5, how long:** while in that class and 90 days after leaving it; at once on Stop, on take-back of the child's details, on unlinking and on account deletion. A host's own level names stay until she changes them.
6. **Privacy §8:** "Stop levels and badges" for one class, in What you agreed to.
7. **Privacy summary s2 ("In short"), English and Hindi.** Was "…tower, and a child's first name and age group only." Now "…For a child: first name, age group and class records, and a level or badges only if you say yes." The old line also left out attendance, which the host has always kept.
8. **Host Agreement §4:** one line. Record only what a student has really reached or done, no remarks about a child, never share one child's level with another family.
9. **The switch (Levels and badges) is Off when this goes live**, so none of it is used until Aditya turns it on.

## S13b run 2 additions to `launch-1` (22 Dec 2026), no re-accept
Added inside `launch-1` with Aditya's OK ("Go with defaults", including "no real residents yet"). It must go live before the 3 Jan launch. Nobody is asked again; every consent sentence and every yes already given is unchanged, and there is no new consent box.
1. **Privacy §2, what we collect:** a row for the host's tag on a family, from a fixed list of four. No free text.
2. **Privacy §4, who sees what:** a new row, "A host who uses the families list": one list of the families asking, waiting, in class or left in the last 90 days; what it shows; a number only where she already sees it; who else sees it (nobody); that the family finds its tags in Download my data.
3. **Privacy §5, how long:** the tag goes with the record it belongs to. "Asked not to be messaged" stays while another record of that family with that host is open.
4. **Not changed:** the "In short" summaries, Terms, and the Host Agreement (its §6 already says to send offers only to people who have dealt with you, and to stop when asked).
5. **The switch (Families list) is Off when this goes live.** LAWYER-CHECKS rows 59 and 60.

## S13d1 additions to `launch-1` (23 Dec 2026), no re-accept
Added inside `launch-1` with Aditya's OK ("Go with defaults"). Allowed only because no real resident has joined yet, so it must go live **before 3 Jan 2027**. Nobody is asked again; no consent sentence, box or saved yes is changed. The full text is English only, as before; the "In short" lines are in English and Hindi.
1. **Privacy §2, what we collect:** a person's answer to an event (how many adults and children, never a child's name or age) and a host's events.
2. **Privacy §4, who sees what:** a new row for the host of an event you say Going to (first name, tower, mobile number, how many; "Interested" is only a total). What the public sees of an event, and that seats left can give an idea of the count. Admin: counts only. The host row now says she sees your tower only if you say Going.
3. **Privacy §5, how long:** answers are deleted 90 days after the event ends, and at once on cancel or account deletion.
4. **Privacy summary s4 and Host Agreement summary s3 ("In short"), English and Hindi:** one sentence each (who sees your details when you say Going; 4 hours a day with children).
5. **Terms §5, Money:** the UPI ID is shown "only to parents of your own students **and people going to your paid event**".
6. **Host Agreement:** §3 clubhouse needs the society's own permission, and Aangan's "Clubhouse" is not a booking; §4 at most 4 hours a day with children, and a parent or adult stays responsible for each child; §5 paid events, the host pays back herself if she cancels; §6 details of people going are for that event only.
7. **Not changed:** "Your flat number is never shown to neighbours or hosts" (still true: the host types her own flat into her own WhatsApp message, and Aangan saves nothing).
8. **Taken out again on 23 Dec 2026 (S13f, below).** Written ahead of the feature: the UPI lines (Privacy §4, Terms §5, Host §5) describe paid events, which are Run 2. **If Run 2 is dropped, take these lines out before real residents join.**
9. **The switch (Events) is Off when this goes live.** LAWYER-CHECKS rows 61 to 63.

## S13f changes to `launch-1` (23 Dec 2026), no re-accept
Made inside `launch-1` with Aditya's OK ("Go with defaults", which includes "no real residents yet"), so it must go live **before 3 Jan 2027**. Nobody is asked again; no consent sentence, box or saved yes is changed. Every line was checked against the code. LAWYER-CHECKS row 64 is new and row 63 is withdrawn.
1. **Four missing rows, for things the app already kept** (Privacy §2, §4 where someone else sees it, §5): trial requests; class messages from a host; "Tell neighbours what you need"; saved pages.
2. **A wrong sentence corrected.** Privacy §3 and summary s3 (English and Hindi) said a flat number is never shown to neighbours. Now: except that a host's flat is shown to a parent whose trial she accepts. The app hasn't changed. **Not changed, on purpose:** the same sentence on the consent screen (`consent.launch-1.termsBody`), because no consent wording changes in this segment. It is in row 64.
3. **New in the app, and in §4:** signed-in people see one tower on "What neighbours are asking for", as "3 or more from Tower B2", from 3 different people in that tower.
4. **Admin row (§4):** Aditya sees the words asked for and the date, not who asked.
5. **Paid-event UPI lines taken out,** because events Run 2 is dropped for launch: the last sentence of the "Going" row in Privacy §4, and "and people going to your paid event" in Terms §5. The summaries never had them. **Kept:** Host Agreement §5 (the price is for the whole event; she pays people back herself), because an event can already show a price.
6. **This week** on My activities stores nothing and shows a parent only what their own cards already show, so it has no line.

## S13g1 changes to `launch-1` (23 Dec 2026), no re-accept
Made inside `launch-1` with Aditya's OK ("Go with defaults", which includes "no real residents yet"). It must be live **before 3 Jan 2027**. Nobody is asked again; no box is added or removed; every yes already given is kept. A saved yes holds the version, the language and the date, not the sentence, so both sentences are written down here.
1. **The flat sentence on the consent screen** (`consent.launch-1.termsBody`, last sentence). **It went live on 23 Dec 2026 at 10:42 IST**, when PR #44 merged (`a7bb588`; the Vercel deployment succeeded at 10:44 IST). A `launch-1` yes dated before that moment saw the old sentence, after it the new one.

| | Old (until 23 Dec 2026, 10:42 IST) | New |
|---|---|---|
| English | Your flat number is never shown to neighbours or hosts. | Aangan never shows your flat number to neighbours or hosts, with one exception: if you're a host and accept a trial, the person who asked sees your flat. |
| Hindi | आपका फ़्लैट नंबर पड़ोसियों या होस्ट को कभी नहीं दिखता। | Aangan आपका फ़्लैट नंबर पड़ोसियों या होस्ट को कभी नहीं दिखाता। बस एक बात: आप होस्ट हैं, तो ट्रायल मंज़ूर करने पर ट्रायल माँगने वाले को आपका फ़्लैट दिखता है। |

   **Why "Aangan never shows", not "is never shown":** when someone orders food, a service or a made-at-home item, their own WhatsApp message to the host holds their tower and flat, filled in from their profile. They send it themselves; Aangan doesn't show it.
2. **Three lines in the app say the same:** the host preview before sign-in and the Publish screen ("Your page shows your tower, never your flat number."), and My flat ("If you're a host and accept a trial, the person who asked sees it too.").
3. **Privacy §4, admin row:** for each page, Aditya sees how many students and waiting trial requests it has and when attendance was last marked, not who; and may contact the host to help. LAWYER-CHECKS row 65.
4. **Privacy, "Alerts":** that paragraph lists every alert Aangan sends ("and only these"), so it now says a person who asked for a trial also hears when the host later cancels or moves that class. The alerts switch and its sentence on the consent screen are unchanged ("class cancelled today, a changed time, a reply to your trial request").
5. **Not changed:** `draft-1` and `pilot-1`, the alerts sentence, Terms, the Host Agreement and the "In short" summaries.

## S13d2 additions to `launch-1` (23 Dec 2026), no re-accept
**Live since 23 Dec 2026, 13:51 IST** (PR #45 merged as `a9079e5`).

Added inside `launch-1` with Aditya's OK ("Go with defaults", which includes "no real residents yet"). It must be live **before 3 Jan 2027**. Nobody is asked again; `child-1`, `child-2`, `child-3` and every yes already given are unchanged. `child-3` does not cover a competition result (it names only one class's level and badges) and is not reused.
1. **New consent sentence `child-4`** (messages › `event.entry.box`, English and Hindi; full text in LAWYER-CHECKS row 66): one unticked box per child **and per event**, asked only when a parent enters a child in a competition. The database refuses a name without it, and saves the version, the language and the date with the entry, so an entry can't outlive its yes.
2. **Privacy §2.** The event answer row ended "Never a child's name or age". Now: "Never a child's name or age, unless you enter your child in a competition (below: the first name, never the age)". New row: the competition entry, its result and the yes.
3. **Privacy §3.** Was "…and, only if you say yes, the level and badges for that class." Now "…the level and badges for that class **and a competition result**."
4. **Privacy §4, host of an event you say Going to.** Was "Never your flat number or a child's name." Now "Never your flat number, and never a child's name, except the first name of a child you enter in her competition. Only you and that host see the entry and its result; other parents and people going never do."
5. **Privacy §5.** New row: 90 days after the event; at once on take-back, cancelling Going or account deletion, and when the host cancels the event or deletes her account. A saved certificate stays on the parent's phone.
6. **Privacy §8.** Withdraw consent now names a competition entry, and says it can also be taken back on the event itself.
7. **Privacy summary s2 ("In short"), English and Hindi.** Was "…and a level or badges only if you say yes." / "…और लेवल या बैज सिर्फ़ तब जब आप हाँ कहें।" Now "…and a level, badges or a competition result only if you say yes." / "…और लेवल, बैज या कॉम्पिटिशन का नतीजा सिर्फ़ तब जब आप हाँ कहें।"
8. **Host Agreement §4.** New line: record only what really happened; never post or share a list of children's names and results from Aangan.
9. **Not changed:** the notice above Going ("The host will see your first name, tower, number of people and mobile number."): still true for everyone who enters nobody. Terms, the consent screen and the other summaries.
10. **Asking for the clubhouse** stores and sends nothing, so it has no line. Host Agreement §3 already says a clubhouse event needs the society's own permission.
11. **The switch (Competitions) is Off when this goes live**, and works only while Events is On too. LAWYER-CHECKS rows 66 and 67.

## S13g2 run 1 additions to `launch-1` (written 23 Dec 2026), no re-accept
**Live since 23 Dec 2026, 18:28 IST** (PR #46 merged as `0a0333e`; the Vercel deployment succeeded at 18:31 IST).

Added inside `launch-1` with Aditya's OK ("Go with defaults", which includes "no real residents yet"). It must be live **before 3 Jan 2027**. Nobody is asked again; no consent sentence, box, version or saved yes changed. Privacy Notice only:
1. **§2, what we keep.** Was "Complaints and help requests (your text, a category, our reply)", from "You". Now "…(your text, a category, our reply) **and, for a complaint, private notes Aditya Singh writes while handling it**", from "You; Aditya Singh for the notes".
2. **§4, Aditya as admin.** New sentence: "Only Aditya Singh sees the private notes on a complaint."
3. **§5, how long.** Was "Deleted with your account, or 1 year after they are resolved or closed, whichever comes first". Added: "**The private notes on a complaint go with it**".
4. **§8, see what we hold about you.** Added after the Excel file: "**The file says how many private notes there are about your complaints, not what they say: ask us about them and we reply within 15 days.**"
5. **Not changed:** the "In short" summaries (read again in English and Hindi, still true), Terms, Host Agreement, Contact, the consent screen.
6. **No line needed:** the FSSAI guide and new ideas hold no one's personal data. What neighbours typed is still never copied anywhere.
7. LAWYER-CHECKS **row 68**. The two lines about the RWA's monthly page (Host Agreement §3, Privacy §4) are run 2, below.

## S13g2 run 2 additions to `launch-1` (written 23 Dec 2026), no re-accept
**Live since 23 Dec 2026, 22:34 IST** (PR #47 merged as `fc8e8c9`; the Vercel Production deployment of that commit is ready). This is the legal date of the two lines below.

Added inside `launch-1` with Aditya's OK (Q5: yes, and "no real residents yet"). It must be live **before 3 Jan 2027**. Nobody is asked again; no consent sentence, box, version or saved yes changed. Two lines:
1. **Host Agreement §3.** Both old sentences stay, word for word: "Aangan does not send the RWA any report about you or your page. If that ever changes, you will be asked first." **New line right after them:** "Aditya Singh may give the RWA a monthly page of totals for the whole society, such as how many classes were held. It never names or points to a host, a page, a tower or a family, and a total that comes from fewer than 5 hosts is left out."
2. **Privacy §4, who sees what. New row "The RWA":** "Aditya Singh may give it a monthly page of totals for the whole society, such as how many classes were held. A total that comes from fewer than 5 hosts is left out. Never a name, number, flat, tower, page, fee or child."
3. **Not changed:** the "In short" summaries of both (read again in English and Hindi, still true), Terms, Contact, the consent screen.
4. **Nothing new is kept.** The page is counted when Aditya opens it and is never stored or sent. The admin log keeps one line: that it was opened, and for which month.
5. LAWYER-CHECKS **row 69**. **The page isn't given to the RWA before the lawyer answers it.** Both lines say "may give", so they are true until then.

## S-AUDIT run 2a corrections to `launch-1` (24 Dec 2026), no re-accept
**Live since 24 Dec 2026, 13:42 IST** (PR #49 merged as `2676f33`; the Production database changes and the Vercel deployment of that commit are green). This is the legal date of every line below, and of the class sentence `child-5`.

Corrections of lines the pre-launch audit found untrue or missing (`docs/PRE-LAUNCH-AUDIT.md`, rows A.2, A.6, A.7, L.1 to L.9, L.12). The version stays `launch-1`: on 24 Dec Production had 3 accounts, all Aditya's or test accounts, and **0** yeses to `launch-1`, so nobody agreed to the old words. The lawyer hasn't answered yet (LAWYER-CHECKS rows 70 to 76: waiting).

**New consent sentence `child-5`**, for the class box only. `child-1` stays on record with its old words and is still used on the trial box. Each yes saves the version of the sentence that was on the screen; a class box left open with older words is refused and shows the new one.

**The Host Agreement and the ideas disclaimer are unchanged.** So are the consent screen, the "In short" summaries (read again in English and Hindi, still true), `child-1` to `child-4` and the food declaration's version `food-1` (nobody has ticked it on Production; only its Hindi was completed).

### Pages (English is the full text)
| Where | Before | Now |
|---|---|---|
| Terms §10 | - We may pause a page or an account that breaks these terms. | - We may pause a page that breaks these terms. |
| Contact A child's safety | We can pause the page or account at once while we look into it | We can pause the page at once while we look into it |
| Terms §8 | Aangan does not send, read or store them. The same goes for payments you make in your own UPI app. | Aangan does not send them for you and never sees your WhatsApp chats. What you write in Aangan itself is stored for the time in the [Privacy Notice](/privacy): a class message from a host, for example, for 90 days. Payments you make in your own UPI app are also yours: Aangan does not send or see them. |
| Privacy §5, a child on a host's list | While the child is in that host's classes. 90 days after the child has left all of that host's classes, the names and phone number are erased and the attendance and notices are deleted. The host can also remove a record at any time. If a parent takes back a child's details (Profile → Privacy & data → What you agreed to), the child's name, attendance and notices are deleted at once; the host keeps only fee amounts and paid dates, shown as "Removed student" | While the child is in that host's classes. Attendance and notices for a class are deleted 90 days after the child leaves that class. 90 days after the child has left all of that host's classes, the names and phone number are erased too. The host can also remove a record at any time. If a parent takes back a child's details (Profile → Privacy & data → What you agreed to), the names, phone number, attendance and notices are deleted at once. In both cases the host keeps only the age group, which class it was with the joining and leaving dates, and the fee records (amounts, discounts, paid dates and how it was paid), shown as "Removed student" |
| Privacy §5, fee records | After the 90-day clean-up above, the amounts and dates stay in the host's records without any name or phone number | After the 90-day clean-up or a take-back above, the amounts, discounts and dates stay in the host's records without any name or phone number, until her page is deleted. The reason a host typed for a discount is erased with the names |
| Privacy §5, tiffin | Tiffin skip / pause notices · tiffin dues · Notices deleted 180 days after they end; dues deleted after 13 months. The rest of the roster stays until the seller deletes it or her page is deleted | A food seller's tiffin roster · Skip / pause notices are deleted 180 days after they end. Dues are deleted 13 months after the month they are for. The customer's row (first name, tower, flat, plan and dates) is deleted 13 months after the month of the last tiffin: the end date, the day the plan is switched off or the day the page closes, whichever comes first. All of it goes earlier if her page is deleted. If you opened her invite link and later delete your account, your name, tower and flat are deleted with it; she keeps only the plan, dates, amounts and paid dates |
| Privacy §2, alert address | Deleted when you turn alerts off or sign out on that phone, or when the service says the address no longer works | Deleted when you turn alerts off or sign out on that phone, when you take alerts back or tap "Stop all alerts" (then for every phone), when the service says the address no longer works, or after 60 days without a working alert |
| Privacy §2, passkey | a passkey's public key if you turn on fingerprint or face unlock · You · To sign you in and let people you deal with recognise you. | if you turn on fingerprint or face unlock, a passkey: its ID and public key, the name and kind of the passkey app, and when it was added and last used · You · To sign you in and let people you deal with recognise you. |
| Privacy §2, new row | Your tower, language, text size, | Each sign-in that is open: when it started and was last used, your phone's browser type and its internet address (IP). Our sign-in service also keeps a short technical log of sign-ins · Your phone · To keep you signed in, and to stop misuse of sign-in · ¶ · Your tower, language, text size, |
| Privacy §2, your choices; new row "Your settings" | Your choices on the consent screen (18+, these terms, alerts) with the date, time and wording version · You · To prove what you agreed to | Your choices on the consent screen (18+, these terms, alerts) and your yes or no for each child's details: which child's record, the date and time, language and wording version · You · To prove what you agreed to · ¶ · Your settings: which tools you turned on, which suggestions you closed, and when you last looked at your updates · You · To show the app the way you left it |
| Privacy §2, if you run a page | batches and fees, your UPI ID if you add one · You | batches and fees, your UPI ID if you add one. If we paused the page: when, why and our note · You; Aditya Singh for a pause |
| Privacy §2, trial | To ask the host, hold the seat, and allow one trial per child per page | To ask the host, hold the seat, and allow one trial per child per page. For that last part we also keep a scrambled copy of the child's name, which nobody can read on a screen |
| Privacy §2, food order log | tower and flat (optional), items, pickup date, Ready / Collected / Paid | tower and flat (optional), items, pickup date, a short pickup note she types, Ready / Collected, Paid and how |
| Privacy §2, job / order log | tower and flat (optional), items, date, Done, Paid and how | tower and flat (optional), items, date, a short note she types, Done, Paid and how |
| Privacy §2, usage | Usage: pages opened, a few actions (attendance marked, notice sent, make-up added, app installed), device and browser type · Your phone · To fix problems and see whether hosts use the app. No advertising IDs | Usage: pages opened, a few actions (attendance marked, class message sent, leave notice sent, make-up added, alerts turned on, a row opened under More, the "Install" card answered, app installed), device and browser type. Also daily totals without names, such as how many sign-ins there were, or how often a page was opened from its QR code or a WhatsApp link · Your phone · To fix problems, see whether hosts use the app, and show a host how often her page was opened. No advertising IDs |
| Privacy §2, alerts | and the alert you ask for with "Send me a test alert". | and the alert you ask for with "Send me a test alert". Aditya Singh, as admin, also gets one when a report or complaint arrives: it says only that something is new, never who, which page or why. |
| Privacy §5, first line | ## 5. How long we keep it | ## 5. How long we keep it ¶ Clean-ups run once a night, so something can stay up to a day longer than it says here. |
| Privacy §5, your account; three new rows | your pages close at once. After 7 days the account and its data are deleted. The admin log keeps only account IDs (section 7), and encrypted backups roll off within 30 days. If the same number signs up later, it is a new account | your pages close at once. After 7 days the account and its data are deleted, passkeys included. What stays: the admin log, with account IDs only (section 7); encrypted backups, for up to 30 days; a host's or seller's amounts and dates without any name (below); a report you sent about a page, without who sent it (below); and what a host typed on her own list that you never confirmed (a name, number, tower or flat, yours or your child's), because it is her record. Ask her to remove it, or ask us (section 8). If the same number signs up later, it is a new account. If you change your mind, the date of your request is deleted after 30 days · ¶ · Open sign-ins · Until you sign out or your account is deleted. The sign-in service's own log: 24 hours. To stop misuse we also count sign-in tries with a scrambled number or internet address: deleted after 1 day · ¶ · Your yes to the Host Agreement · Until your account is deleted · ¶ · A host's page: its name, words, "Host states" answers, photos, menu or items, classes and UPI ID · Until she changes or removes them, or her account is deleted. When she closes a page, neighbours stop seeing it at once, and it is deleted 90 days later, once no child's details are kept on it. If Aangan had paused that page, it is kept, closed, until Aditya Singh lifts the pause or her account is deleted; the records of her customers and students on it are still deleted on time. The file of a photo she removes, or that we turn down, is deleted within a day |
| Privacy §5, trial | and at the latest 7 days after the trial. The rest is deleted after 400 days. If you take back the child's details, the name goes at once | and at the latest 8 days after the trial. The scrambled copy is deleted 1 year after the request is settled, and the rest 400 days after you asked. If you take back the child's details, the name goes at once; the scrambled copy stays for its year |
| Privacy §5, fee pauses | Fee pauses · With that month's fee record | Fee pauses · With that month's fee record, and no longer than the child's name on the host's list: deleted at the 90-day clean-up or a take-back |
| Privacy §5, kitchens | Kitchens you follow · Until you unfollow, or the page closes | Kitchens you follow · Until you unfollow, or the page or your account is deleted |
| Privacy §5, usage counts | Usage counts · Daily totals without names are kept up to 180 days | Your settings · Until your account is deleted · ¶ · Usage · Daily totals without names: 180 days. Usage records at PostHog, which hold no name or number: up to 1 year |
| Privacy §5, backups | Backups · Every night we make an encrypted copy of the database (section 7). | Backups · Every night, and before each change to the database's structure, we make an encrypted copy of it (section 7). |
| Privacy §6, GitHub | GitHub · Stores the encrypted nightly backups for 30 days | GitHub · Stores the encrypted backups for 30 days |
| Privacy §6, on your phone | your language, text size, that you are signed in, which of your pages you're working on, whether you've seen the welcome screens, a hint about fingerprint or face unlock, and (for page links) that a page-open was already counted today. PostHog keeps an anonymous ID. | your language, text size, that you are signed in, which of your pages you're working on, whether you've seen the welcome screens and what you answered there, hints about fingerprint or face unlock, whether alerts are on for this phone, which cards you closed, your recent searches, your last food order (items, quantities and pickup, for "Order again") and (for page links) that a page-open was already counted today. It also keeps a copy of the last screens you opened, for up to a day, so they open on a weak signal. PostHog keeps an anonymous ID. |
| Privacy §7, admin log | a complaint reply) and the nightly clean-ups. It holds | a complaint reply), the nightly clean-ups, and some things residents and hosts do themselves (for example publishing or closing a page, asking for or answering a trial, reporting a page, removing a child, downloading data, asking to delete an account). It holds |
| Privacy §8, reports about a page | we send the first reply within 6 hours. | we send the first reply within 6 hours during our reply hours (see Complaints & contact). |

### On the screens, English and Hindi
| Text | Before | Now |
|---|---|---|
| `consentChild.boxClass` EN | I'm {child}'s parent or guardian. I agree that Aangan keeps {child}'s first name and age group, and shares them with {host} for this class. Attendance is kept only while {child} is in the class. I can remove us any time. | I'm {child}'s parent or guardian. I agree that Aangan keeps {child}'s first name and age group, and shares them with {host} for this class. Attendance is deleted 90 days after {child} leaves the class. I can remove us any time. |
| `consentChild.boxClass` HI | मैं {child} का/की माता-पिता या अभिभावक हूँ। मैं सहमत हूँ कि Aangan {child} का पहला नाम और उम्र रखेगा, और इस क्लास के लिए {host} के साथ शेयर करेगा। अटेंडेंस तभी तक रखी जाएगी जब तक {child} क्लास में है। मैं कभी भी हमें हटा सकता/सकती हूँ। | मैं {child} का/की माता-पिता या अभिभावक हूँ। मैं सहमत हूँ कि Aangan {child} का पहला नाम और उम्र का ग्रुप रखेगा, और इस क्लास के लिए {host} के साथ शेयर करेगा। {child} के क्लास छोड़ने के 90 दिन बाद अटेंडेंस हटा दी जाएगी। मैं कभी भी हमें हटा सकता/सकती हूँ। |
| `consentChild.boxClassNoName` EN | I'm the parent or guardian of the child {host} added. I agree that Aangan keeps my child's first name and age group, and shares them with {host} for this class. Attendance is kept only while my child is in the class. I can remove us any time. | I'm the parent or guardian of the child {host} added. I agree that Aangan keeps my child's first name and age group, and shares them with {host} for this class. Attendance is deleted 90 days after my child leaves the class. I can remove us any time. |
| `consentChild.boxClassNoName` HI | मैं उस बच्चे का/की माता-पिता या अभिभावक हूँ जिसे {host} ने जोड़ा है। मैं सहमत हूँ कि Aangan मेरे बच्चे का पहला नाम और उम्र रखेगा, और इस क्लास के लिए {host} के साथ शेयर करेगा। अटेंडेंस तभी तक रखी जाएगी जब तक मेरा बच्चा क्लास में है। मैं कभी भी हमें हटा सकता/सकती हूँ। | मैं उस बच्चे का/की माता-पिता या अभिभावक हूँ जिसे {host} ने जोड़ा है। मैं सहमत हूँ कि Aangan मेरे बच्चे का पहला नाम और उम्र का ग्रुप रखेगा, और इस क्लास के लिए {host} के साथ शेयर करेगा। मेरे बच्चे के क्लास छोड़ने के 90 दिन बाद अटेंडेंस हटा दी जाएगी। मैं कभी भी हमें हटा सकता/सकती हूँ। |
| `report.sentChild` EN | Thanks. We'll check it within 6 hours. Reference R-{ref}. | Thanks. We'll check it within 6 hours, during reply hours. Reference R-{ref}. |
| `report.sentChild` HI | धन्यवाद। हम 6 घंटे में जाँच करेंगे। रेफ़रेंस R-{ref}। | धन्यवाद। हम जवाब के समय में 6 घंटे के अंदर जाँच करेंगे। रेफ़रेंस R-{ref}। |
| `report.hostPausedBody` EN | Aangan got a report about this page. We look within 6 hours. We never share who reported. | Aangan got a report about this page. We look within 6 hours, during reply hours. We never share who reported. |
| `report.hostPausedBody` HI | इस पेज के बारे में आंगन को रिपोर्ट मिली है। हम 6 घंटे में देखते हैं। रिपोर्ट किसने की, यह कभी नहीं बताते। | इस पेज के बारे में आंगन को रिपोर्ट मिली है। हम जवाब के समय में 6 घंटे के अंदर देखते हैं। रिपोर्ट किसने की, यह कभी नहीं बताते। |
| `myData.childSureBody` EN | {page} will no longer see {child}'s name, attendance or notices. The host keeps fee amounts and paid dates as “Removed student”. This can't be undone. | {page} will no longer see {child}'s name, attendance or notices. The host keeps the age group, class dates, fee amounts and paid dates as “Removed student”. This can't be undone. |
| `myData.childSureBody` HI | {page} अब {child} का नाम, हाज़िरी या नोटिस नहीं देख पाएँगे। होस्ट के पास फ़ीस की रक़म और भरने की तारीख़ “हटाया गया स्टूडेंट” के नाम से रहेगी। यह वापस नहीं होगा। | {page} अब {child} का नाम, हाज़िरी या नोटिस नहीं देख पाएँगे। होस्ट के पास उम्र का ग्रुप, क्लास की तारीख़ें, फ़ीस की रक़म और भरने की तारीख़ “हटाया गया स्टूडेंट” के नाम से रहेंगी। यह वापस नहीं होगा। |
| `myData.deleteGoes3` EN | Your children's details on hosts' lists (hosts keep fee amounts and paid dates) | Your children's details on hosts' lists (hosts keep the age group, class dates, fee amounts and paid dates) |
| `myData.deleteGoes3` HI | होस्ट की लिस्ट में आपके बच्चों की जानकारी (होस्ट के पास फ़ीस की रक़म और तारीख़ रहेगी) | होस्ट की लिस्ट में आपके बच्चों की जानकारी (होस्ट के पास उम्र का ग्रुप, क्लास की तारीख़ें, फ़ीस की रक़म और भरने की तारीख़ रहेंगी) |
| `myData.deleteGoes4` EN | (new) | Your name, tower and flat on a tiffin list you confirmed (the seller keeps amounts and paid dates) |
| `myData.deleteGoes4` HI | (new) | टिफ़िन लिस्ट में आपका नाम, टावर और फ़्लैट, अगर आपने उसे कन्फ़र्म किया था (होस्ट के पास रक़म और तारीख़ रहेगी) |
| `myData.deleteStays3` EN | (new) | What a host typed on their own lists and you never confirmed: a name, number, tower or flat, yours or your child's. Ask the host to remove it, or write to us. |
| `myData.deleteStays3` HI | (new) | जो होस्ट ने अपनी लिस्ट में ख़ुद लिखा और आपने कन्फ़र्म नहीं किया: आपका या बच्चे का नाम, नंबर, टावर या फ़्लैट। होस्ट से हटवाएँ, या हमें लिखें। |
| `myData.deleteStays4` EN | (new) | Reports about a page: 1 year after we close them, without who sent them |
| `myData.deleteStays4` HI | (new) | पेज की रिपोर्ट: बंद होने के 1 साल बाद तक, बिना यह बताए कि किसने भेजी |
| `myData.hostAgreementNote` EN | (new) | Needed to run a page. To stop, close your pages. |
| `myData.hostAgreementNote` HI | (new) | पेज चलाने के लिए ज़रूरी। रोकना है तो अपने पेज बंद करें। |
| `reaccept.means` EN | (new) | Tapping I agree means both of these: |
| `reaccept.means` HI | (new) | “मैं राज़ी हूँ” दबाने का मतलब ये दोनों बातें हैं: |
| `reaccept.l1` HI | प्राइवेसी नोटिस में अब प्रोफ़ाइल → प्राइवेसी और डेटा के बटन के नाम हैं: मेरा डेटा डाउनलोड करें, आपने किस बात की मंज़ूरी दी, मेरा अकाउंट डिलीट करें। | प्राइवेसी नोटिस में अब प्रोफ़ाइल → प्राइवेसी और डेटा के बटन के नाम हैं: मेरा डेटा डाउनलोड करें, आपने किस बात पर सहमति दी, मेरा अकाउंट डिलीट करें। |
| `food.declIntro` EN | Tick every line to publish. Part of the Host Agreement (§7A). | Tick every line to publish. Part of the Host Agreement (section 7). |
| `food.declIntro` HI | पब्लिश के लिए हर लाइन टिक करें। होस्ट एग्रीमेंट (§7A) का हिस्सा। | पब्लिश के लिए हर लाइन टिक करें। होस्ट एग्रीमेंट (सेक्शन 7) का हिस्सा। |
| `food.decl1` HI | मैंने FSSAI गाइड पढ़ ली है और मैं खाद्य सुरक्षा क़ानून का पालन करती/करता हूँ। | मैंने Aangan Haat में FSSAI गाइड पढ़ ली है। मैं Food Safety and Standards Act 2006 (खाद्य सुरक्षा क़ानून) और मेरे खाने के काम पर लागू नियमों का पालन करती/करता हूँ। |
| `food.decl2` HI | मेरा FSSAI नंबर मेरा अपना और वैध है। | मेरा FSSAI रजिस्ट्रेशन वैध है, और मैंने जो 14 अंकों का नंबर डाला है वह मेरा है। |
| `food.decl3` HI | खाना मैं ही बनाती/बनाता और बेचती/बेचता हूँ; आंगन हाट न खाना बनाता है, न जाँचता है, न बेचता है। | अपना खाना सिर्फ़ मैं बनाती/बनाता, पैक करती/करता, उस पर लेबल लगाती/लगाता, उसका दाम तय करती/करता और बेचती/बेचता हूँ। Aangan Haat उसे न बनाता है, न जाँचता है, न रखता है, न पहुँचाता है, न बेचता है, और न उसके ऑर्डर लेता है। |
| `food.decl4` HI | खाने की सुरक्षा, गुणवत्ता, सामग्री, एलर्जी की जानकारी और उससे हुई किसी भी बीमारी या नुक़सान की पूरी ज़िम्मेदारी मेरी है। | मेरे खाने की सुरक्षा, गुणवत्ता, साफ़-सफ़ाई, सामग्री, एलर्जी की जानकारी और लेबल की, और उससे हुई किसी भी बीमारी, चोट, नुक़सान या शिकायत की पूरी ज़िम्मेदारी सिर्फ़ मेरी है। |
| `food.decl6` HI | किसी के बीमार होने की शिकायत पर मैं वह आइटम बेचना बंद करूँगी/करूँगा और 24 घंटे में ऐप में रिपोर्ट करूँगी/करूँगा। | मेरा खाना खाने के बाद कोई बीमार महसूस करने की बात बताए, तो मैं वह आइटम बेचना बंद करूँगी/करूँगा और 24 घंटे में ऐप में रिपोर्ट करूँगी/करूँगा। |

## R1 changes to `launch-1` (24 Dec 2026), no re-accept
Made inside `launch-1` with Aditya's OK ("Go with the defaults", question 4). Checked on Production the same day, by count only: no real residents. Nobody is asked again; no consent sentence, box, declaration line or saved yes is changed, also not where they use an older Hindi spelling.
1. **Three names follow the screens** (R1 renamed them). Privacy §2: "Tell neighbours what you need" in search → "Ask for it" in search. Privacy §2 and §5: "A food seller's tiffin roster" → "A food seller's tiffin list". Privacy §2: "posts a festive or weekly menu" → "posts a special menu (festive or weekly)". What is kept, who sees it and for how long is the same.
2. **Privacy, "On your phone":** three things the phone itself now remembers, so that the app asks only one thing per visit: "on how many days you opened the app, when we last asked you something, and how often you said Not now". They never leave the phone. The page is in English only today; the Hindi, for the record: "आपने कितने दिन ऐप खोला, हमने आख़िरी बार कब कुछ पूछा, और आपने कितनी बार 'अभी नहीं' कहा". LAWYER-CHECKS row 79.
3. **Error reports (Sentry), row in Privacy §6: not changed, and now stricter than it says.** They run on the server only, never on a phone, and the text of an error never leaves, only where in our code it happened. Still off until Aditya sets the key.

