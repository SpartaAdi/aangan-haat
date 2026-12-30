# Try it with a neighbour · 15 minutes each

**The real, built app, with invented people.** Walked through by script on 29 Dec 2026: all six tasks, English and Hindi, on both phone types, twice in a row with a fresh start in between.

**Who:** 3 to 5 people. At least one who runs something from home, one parent, one older person who mainly uses WhatsApp. One at a time.
**You need:** your phone, internet, and this page.

## Open it (once, the day before)

1. On your phone, open this address in a normal browser tab and save it as a bookmark:
   **https://aangan-haat-git-claude-cool-knuth-gsmn3q-spartaadis-projects.vercel.app**
2. **Profile → Sign in → Continue with email.** Type the email you use for Supabase. The mail comes from **Aangan Haat (preview)**.
3. Type the 6-digit code. *(8 digits in the mail? Then a setting is wrong and no code can work: supabase.com → **aangan-preview** → Authentication → Sign In / Providers → Email → **Email OTP length: 6** → Save. Then "Send a new code".)* Any name and tower will do. Tap the two boxes. At the mobile number: **Skip for now**.
4. Do a **Fresh start** (below). You are now **Meera Iyer**, who teaches Kathak and is Tara's mother.

You stay signed in. **No neighbour needs a mobile number, a code or an account.** They use your phone.

> **Tried by Aditya on 30 Dec 2026:** the mail arrives, but its code had 8 digits and the app has 6 boxes. The setting above repairs it. Whether the sign-in and the fresh start then work is still to be seen by a person. No mail after two minutes? Look in Spam, then tell me. Don't use the real app instead.

## Fresh start (before every person, about a minute)

1. GitHub app or github.com → **aangan-haat → Actions → Try it · fresh start → Run workflow → Run workflow**.
2. Wait for the green tick.
3. In the test app open **Today** again (pull the page down, or tap the bookmark). It says **Now** and **Beginners · 12 students · Not marked**.

Class times are set around the moment you press the button, so press it just before the person starts, not hours before. If the button stops with a red cross, the test app is as it was before: nothing is half done. The run says why. "The code has 8 digits": the setting in step 3 above; the fresh start itself was still done. "Asleep": open supabase.com → **aangan-preview → Restore project**, wait for "Healthy", press again.

## What can't happen

- **It can't reach the live app.** The test app knows one database, *aangan-preview*, and no address of the real one. The fresh start asks for the project's name first, and stops by itself on a database without the invented hosts, or where anybody ever signed in by mobile or Google.
- **It costs ₹0.** Vercel's free previews and Supabase's free plan.
- **Nobody is real:** 12 parents, 13 children, 3 other hosts, all invented, no UPI ID.
- **One thing you must watch: WhatsApp.** The numbers are invented too, but a stranger could own one. If a person taps a WhatsApp button and WhatsApp opens, **don't press Send.** Go back.

## Before each person

Fresh start. Ask which language they use at home and set it with **हिं A+** (there is also Bigger text). For tasks 1 to 3 the phone shows **Today**. For 4 and 6 tap **Resident** at the top first. For 5 open the link yourself.

**Say this first:** "यह असली ऐप है, पर नाम सब बनाए हुए हैं। कुछ बिगड़ेगा नहीं। मैं ऐप को जाँच रहा/रही हूँ, आपको नहीं। जो सोच रहे हैं, बोलते जाइए।"
*"This is the real app, but every name in it is made up. You can't break anything. I'm testing the app, not you. Please think aloud."*

**Then be quiet.** No hints, no pointing, no "try up there". If they are stuck for a full minute, say "कोई बात नहीं, अगला करते हैं" and go on. Count that as *gave up*.

## The six tasks

| | Start here | Say it like this | They did it when the phone shows | Fewest taps |
|---|---|---|---|---|
| **1** | Today | "आप डांस सिखाती हैं। आज की क्लास में Kiara नहीं आई। हाज़िरी लगाइए।" · *You teach dance. Kiara is missing today. Mark attendance.* | **10 present · 2 absent** · 10 आए · 2 नहीं आए (Diya is the second: her parent had already written "sick") | 3 |
| **2** | Today | "Riya की मम्मी ने अभी कैश दिया। लिख लीजिए।" · *Riya's mother just paid in cash. Note it.* | **Riya · ₹1,500 paid in cash**, and Riya has left "Not paid yet" · पेमेंट बाकी | 3 |
| **3** | Today | "सोमवार को Beginners की क्लास नहीं होगी। सबको बताइए।" · *No Beginners class on Monday. Tell everyone.* (On a Monday say "गुरुवार", *Thursday*) | **Sent in the app to 9 parents** · ऐप में 9 माता-पिता को भेजा, with Monday's date above | 4 |
| **4** | Resident → Home | "आपकी बेटी Tara को बुख़ार है, आज नहीं जाएगी। टीचर को बताइए।" · *Your daughter Tara has a fever and isn't going today. Tell the teacher.* | **Absent today · Sent to Asha** · आज नहीं आएँगे · Asha को भेज दिया. "Sick" is optional | 2 |
| **5** | The bookmark's address with **/p/dance2** at the end | "पड़ोसी ने यह लिंक भेजा। Tara 6 साल की है। पहली क्लास फ़्री में बुक कीजिए।" · *A neighbour sent this link. Tara is 6. Book the free first class.* | **Request sent** · रिक्वेस्ट भेज दी | 3 |
| **6** | Resident → Home | "आज रात के लिए घर का खाना ढूँढिए।" · *Find home-cooked food for tonight.* | **Sunita's Kitchen** is open, with its menu | 2 |

The address for task 5: https://aangan-haat-git-claude-cool-knuth-gsmn3q-spartaadis-projects.vercel.app/p/dance2

A person who doesn't run anything can still do 1 to 3; it shows if a beginner understands the host side. If time is short: 1, 4 and 5.

The yellow line "One question about a class" on Home belongs there: the app asks a parent to agree before it keeps anything about a child. If they open it, let them read. Note what they say.

**At the end, ask three things:** "सबसे मुश्किल क्या लगा?" (*What was hardest?*) · Point at **Extra tools** in More: "यह क्या होगा?" (*What do you think this is?*) · Point at **Resident** at the top: "इसे दबाने से क्या होगा?" (*What happens if you press this?*)

## Write it down (no names)

Write **✓** did it · **H** needed help · **✗** gave up, and their own words if they said something.

| Person | 1 | 2 | 3 | 4 | 5 | 6 | What they said |
|---|---|---|---|---|---|---|---|
| A · runs something at home | | | | | | | |
| B · parent | | | | | | | |
| C · older, mainly WhatsApp | | | | | | | |
| D | | | | | | | |
| E | | | | | | | |

## What the result means (my suggestion, not a rule)

- **Go on:** every task was done without help by all but one person at most, and nobody gave up on 1, 4 or 5.
- **Change first:** two or more people needed help or gave up on the *same* task. I change that part, you show it again, then you decide.
- **Stop and talk:** the older person gives up on three or more tasks.
- One person's trouble on one task is a note, not a reason to change.

Five people find the big stumbling blocks. They can't tell you which colour is better or how often something will be used.

Send me the table as a photo or typed. That is enough.
