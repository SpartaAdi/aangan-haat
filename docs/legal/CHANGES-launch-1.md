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
