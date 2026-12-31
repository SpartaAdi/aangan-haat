# Phone tests → automated tests (map)

Every step in `docs/PHONE-TESTS.md`, and the e2e test that checks it. Built in the TEST segment (11 Dec 2026).
CI runs every test here on each push, as iPhone 13 (real WebKit) and Pixel 5 (Chromium), against the local Supabase.
A failed CI run's summary names the failed steps ("F7 failed"): new tests start their title with the step IDs.

**Status:** **auto** = a test checks everything the step checks · **partial** = a test checks part; the rest is said in "Manual part" ·
**manual** = only a person with a real phone can check it.
**Covered by** = `file › test title` (titles shortened). "Read the body" was done for each: a test that checks less than the step is partial.

**Count (11 Dec 2026): auto 77 · partial 12 · manual 8 (97 steps).** S8 adds 10: auto 5 · partial 5 · manual 0 (total 107: auto 82 · partial 17 · manual 8). Every partial's missing part is in the manual walk (`docs/PHONE-TESTS.md` › Your walk).

## S6c · Several pages per login

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| C1 | Your pages lists the page with Open / You're on this page | pages › 1 · Your pages opens the other one; pages › 7 · Profile → Your pages | auto | |
| C2 | Make another page → lands on the new page, "you have N" | pages › 4 · Make another page | auto | |
| C3 | Switch → Open the first page → Your page shows it | pages › 1 | auto | |
| C4 | Batches of both pages on Today; tapping opens Mark attendance | pages › 3 · Today and Mark attendance cover both pages | auto | (Add batch itself: roster › 1) |
| C5 | 3 pages → Make another gone, "3 is the most" | pages › 4; close-page › 1 | auto | |
| C6 | Delete this draft (asks first) → "Draft deleted." | pages › 5 | auto | |
| C7 | No Delete on a page with students or a live page | pages › 1 | auto | |
| C8 | See your page shows only that page | pages › 2 | auto | |
| C9 | Your page order, top to bottom | NEW phone-pages › C9 · Your page, top to bottom | auto | |
| C10 | Joined on last week → that day's list has the child | pages › 6 | auto | |
| C11 | Joining date after a marked day → red line, nothing saved | pages › 6; phone-pages › X9 C11 | auto | |
| C12 | An earlier joining date saves | NEW phone-pages › C12 · an earlier joining date → Save → "Saved" | auto | The message is now "Saved" (S7d one Save) |
| C13 | हिं: Your pages, Your page, Add students fit | NEW phone-layout › C13 T12 F15 U1 · host screens (320 px + phone width) | auto | Looks-wrong check: iPhone visual sweep |

## S6d · Class time changes

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| T1 | Different time on one day; ends +1 h by itself; batch shows both | class-times › 1 | auto | |
| T2 | Your page and public page show both times | class-times › 1 | auto | |
| T3 | Back to the usual time → one time again | NEW phone-class-times › T3 · Edit batch: a later time on one day, then that day back to the usual time | auto | |
| T4 | Change one day: "Usually …"; Tell parents has date, new and usual time | NEW phone-class-times › T4 T5 T6 · Change time for one day (exact message text) | auto | |
| T5 | WhatsApp with no number; Copy → "Copied" | NEW phone-class-times › T4 T5 T6 (wa.me with no number + the message; clipboard on Chromium, "Copied" on WebKit) | partial | The WhatsApp app opening: Android day |
| T6 | Coming up lists the date, new time, Remove | NEW phone-class-times › T4 T5 T6 | auto | |
| T7 | Today: "Time changed today"; attendance header new time | class-times › 3 | auto | |
| T8 | Parent sees "Time change · date: new (usually old)" | class-times › 4 | auto | |
| T9 | Moved later → Running late / Absent open until the new end | NEW phone-class-times › T9 (the parent's phone clock set to 6:30 PM, then 7:01 PM, on the server's today) | auto | The server's own window: pgTAP s6d_class_times |
| T10 | Remove → back-to-usual message; parent no longer sees it | class-times › 5; NEW phone-class-times › T10 | auto | |
| T11 | A date past 60 days refused | class-times › 5 | auto | |
| T12 | हिं: Edit batch, Change time, parent class screen fit | NEW phone-layout › C13 T12 F15 U1; › F15 T12 R7 · parent screens | auto | iPhone visual sweep |

## S7 · Fees + UPI

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| F1 | Collected ₹0; Not paid = sum, trial not counted | fees › 1; NEW phone-fees › F1 | auto | |
| F2 | Discount row "₹1,500 → ₹1,350 · 10% Sibling" | fees › 1 | auto | |
| F3 | Wrong UPI ID refused; right one saved | fees › 2 | auto | |
| F4 | Test: pay ₹1 to yourself | NEW phone-fees › F4 R5 (link: pa, am, tn) | partial | The UPI app opening: Android day (iPhone ✓ 11 Dec) |
| F5 | Parent Pay by UPI: link + UPI ID + Copy UPI ID | fees › 3 (pa, am, tn, ID, Copy) | partial | The UPI app opening: Android day |
| F6 | I've paid → "Waiting for … to confirm" | fees › 3 | auto | |
| F7 | Confirm UPI → Collected up and Not paid down | fees › 4; NEW phone-fees › F7 | auto | |
| F8 | Parent sees Paid · UPI | fees › 6 | auto | |
| F9 | Reminder: that parent, amount, UPI ID; cash → Paid · cash | fees › 5; NEW phone-fees › F9 | partial | WhatsApp app opening: Android day |
| F10 | Mark as not paid → back under Not paid | fees › 5 | auto | |
| F11 | No fee this month → ₹0, usual fee small, Not paid drops | fees › 8; NEW phone-fees › F11 | auto | |
| F12 | Fee by days: unpaid follow, paid keep | fees › 7 | auto | |
| F13 | Excel: columns | fees › 8; fees › 10 (Page column) | auto | |
| F14 | ‹ › months; › greyed on this month | fees › 8 | auto | |
| F15 | हिं: Fees and parent class screen fit | NEW phone-layout › host screens; › parent screens | auto | iPhone visual sweep |

## S7b · Polish pass

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| U1 | हिं + Bigger text walk: nothing cut off, no split word, amounts on one line | NEW phone-layout › C13 T12 F15 U1 (Today, attendance, Fees, Your page, Batches, batch, Edit, Change time, Add students) | auto | iPhone visual sweep ("looks wrong") |
| U2 | Your pages cards: full name; status under it | NEW phone-pages › U2 | auto | |
| U3 | Fees rows: name own line; amount + chip below; no amount twice | NEW phone-fees › U3 | auto | |
| U4 | Save batch pinned while scrolling | NEW phone-layout › U4 U5 (EN + हिं Bigger text) | auto | |
| U5 | Empty name → red line right above Save | NEW phone-layout › U4 U5 | auto | |
| U6 | Different time on some days: full times, one day per row | NEW phone-layout › U6 | auto | |
| U7 | My activities: child's name first (purple, bold) / "For your child · Ages …" | NEW phone-resident › U7; roster › 8 | auto | |
| U8 | Class screen month line; discount line full width under amount | parent-attendance › 8; NEW phone-resident › U8 | auto | |
| U9 | Help: tap "+ The host didn't turn up…" fills the box | NEW phone-resident › U9 | auto | |
| U10 | Guest page: Host states heading list; Share outline; Sign in filled | host-page › logged-out phone; NEW phone-resident › U10 L7 R9 (+ privacy) | auto | |
| U11 | ← on Name, Confirm your flat, Help → Profile | NEW phone-resident › U11 | auto | |
| U12 | Admin on a phone: Pages + Complaints cards, buttons, no sideways scroll | NEW phone-admin › U12 · Pages on a phone; › U12 · Complaints on a phone | auto | |
| U13 | Anything slow, unclear or clumsy | — | manual | A person's judgement |

## S7c round 1 · Retest

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| R1 | Delete this draft link on Your page → confirm → deleted | pages › 5 | auto | |
| R2 | No Delete on a live page | pages › 1 | auto | |
| R3 | Fees: 2 pages, headings, UPI cards, totals add up | fees › 10 | auto | |
| R4 | Waived row Amount 0 in Excel; Page column with 2+ pages | fees › 8; fees › 10 | auto | |
| R5 | UPI card Copy → "Copied"; paste shows the ID | NEW phone-fees › F4 R5 (clipboard read on Chromium; "Copied" on WebKit) | auto | |
| R6 | Parent: UPI ID text + Copy UPI ID + line; waived month ₹0 | fees › 3; fees › 9 | auto | |
| R7 | "For your child · Ages …"; हिं + Bigger text fits | roster › 8; NEW phone-layout › parent screens | auto | |
| R8 | Undo message ✕ closes it, mark stays; same in हिं | attendance › Undo toast's ✕; NEW phone-layout › R8 (हिं, 320 px) | auto | |
| R9 | See your page ← back; a shared link has none | host-page › See your page; NEW phone-resident › U10 L7 R9, › R9 (+ privacy) | auto | |
| R10 | Terms → Privacy keeps ← | legal › Also read links | auto | |
| R11 | SMS sign-in time, twice | NEW phone-signin › D3 R11 (timed twice, 30 s apart; report-only, fails above 10 s) | partial | Real SMS time: preview / Production walk |

## S7d · Round 2

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| X1 | Close on live; draft keeps Delete; paused says write to us | close-page › 1 | auto | |
| X2 | Close jumps to the box: counts, 90-day line, until date, Excel, note, buttons | close-page › 2; NEW phone-pages › X2 | auto | |
| X3 | Excel downloads; WhatsApp note text; Copy → Copied | NEW phone-pages › X3 | partial | WhatsApp app opening: Android day |
| X4 | Keep it changes nothing; Close → message, Closed group dates, Make another | close-page › 2; NEW phone-pages › X4 | auto | |
| X5 | Old public link not found; parent sees the class ended | close-page › 3; NEW phone-pages › X5 | auto | |
| X6 | Open again → message; batches stay ended | close-page › 4 | auto | |
| X7 | हिं + Bigger text: Hindi note, "इसका 1 बैच", nothing off the side | NEW phone-layout › X7 | auto | |
| X8 | One Save: greyed → on; Trial + 10% Sibling + date → one Saved | roster › 6; NEW phone-pages › X8 | auto | |
| X9 | Discard changes? Keep editing / Discard; attendance refusal saves nothing | roster › 6, › 10b; NEW phone-pages › X9 (×2) | auto | (Invite acts at once: roster › 7) |
| X10 | Host bar on every host screen, right tab, Add students above it | host-bar › the bar shows on every host screen; › 320 px pinned bars | partial | Clearing the iPhone home bar: iPhone visual sweep |
| X11 | (S10d) Bar on task screens too, hidden only while typing; food/service host no bar; हिं labels fit | host-bar › bar on task screens, hidden while typing; › non-class page; › 320 px हिं | auto | |
| X12 | Host bar on Android | — | manual | Android day |

## S7c · Ready for real hosts

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| L1 | /terms: no language screen, version, summary, no placeholder | legal › opens logged out | auto | |
| L2 | हिं + Bigger text /terms, /privacy fit | legal › Hindi + Bigger text; NEW phone-layout › L2 | auto | |
| L3 | /privacy says only what the app does | NEW phone-resident › L3 (facts present / absent) | partial | Whether it reads right: your reading (L9) |
| L4 | /contact: name, email, Tower B2, hours, timings, 112, 1098, WhatsApp | legal › /contact; NEW phone-resident › L4 | partial | The WhatsApp number is a Production setting (not set in CI) |
| L5 | Profile → Terms, privacy & complaints → ← | legal › Profile → Terms | auto | |
| L6 | Help bottom line → Complaints & contact → ← | legal › Help → the line | auto | |
| L7 | Guest footer works; page otherwise the same | legal › public page footer; NEW phone-resident › U10 L7 R9 | auto | |
| L8 | BACKUP_PASSPHRASE + backup run | — | manual | A GitHub setting only you can add |
| L9 | Read the three pages | — | manual | Reading, not a test |
| L10 | Skipped (complaint email not built) | — | manual | Nothing to test |

## Deferred (D)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| D1 | Paste code fills the 6 digits | paste › pasting a copied code; › Paste button (Chromium) | auto | Playwright WebKit can't grant clipboard; iPhone ✓ 11 Dec |
| D2 | Cancel on the name screen → not stuck | NEW phone-signin › D2 (lands on Home signed out, by design; Sign in works again) | auto | |
| D3 | SMS sign-in time | NEW phone-signin › D3 R11 (local: 0.2 s; fails above 10 s) | partial | Real SMS time on the preview |
| D4 | 5 wrong codes → "send a new code" | NEW phone-signin › D4 | auto | |
| D5 | Airplane mode → "Couldn't send the code…" + both buttons | NEW phone-signin › D5 (offline emulation); firebase-sms › Firebase refuses to send | partial | Real airplane mode (Firebase's own offline error) |
| D6 | Hindi SMS on another network | — | manual | Real SMS |
| D7 | Sign-in on Android | — | manual | Android day |
| D8 | Face ID / fingerprint passkey on Production | passkeys › offer → turn on → sign in (virtual authenticator, Chromium) | partial | Real Face ID / fingerprint |
| D9 | Home Screen app: no QR sheet | — | manual | Installed app |
| D10 | Flat reject → reason + Try again | admin › reject with a note | auto | |
| D11 | Photo removed after going live → "Not accepted" + reason | host-page › post mode | auto | |

## S8 · Messages, phone alerts, updates corner (steps in STATE.md → S8; added 11 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| S8-1 | Safari, not installed: the alerts card says "Add to Home Screen first", not a dead button | s8-alerts › S8-1 S8-2 · 2 (iPhone project: card state "ios" + the install steps sheet) | auto | |
| S8-2 | From the Home Screen icon: Turn on → iOS asks → Allow | s8-alerts › S8-1 S8-2 · 2 (opened as a Home Screen app; switch on; phone saved; consent recorded) | partial | The real iOS permission prompt (walk W5) |
| S8-3 | Present → lock screen shows "{child} marked present · {class} · {time}"; tap opens the class screen | s8-alerts › S8-3 S8-4 · 3 (exact text, once a day, link to the class screen; fake sender) | partial | The alert really arriving on a locked iPhone (walk W5) |
| S8-4 | Changed to Absent → "Update: … marked absent" | s8-alerts › S8-3 S8-4 · 3 (text; replaces the first alert; never on absent alone) | partial | Real delivery (walk W5) |
| S8-5 | Class cancelled → Send → alert; Updates dot; class screen Cancelled; Running late / Absent today gone | s8-message › S8-5 · 2, 4, 5; s8-alerts › S8-5 · 4 | auto | (Real delivery: W5) |
| S8-6 | Send on WhatsApp opens that number with the text; the row ticks | s8-message › S8-6 · 1 (the server's redirect: wa.me/91… + the text; row ticks; no number in the page) | partial | The WhatsApp app opening (Android day A2 / iPhone) |
| S8-7 | Holiday → dates → Save → step 2 with the text; Remove one → back on | s8-message › S8-7 · 8 (days saved, text), S8-7 · 6 (Remove → back on); cancelled-day screens: S8-5 · 4, 5 | auto | |
| S8-8 | Number typed by the host, no invite: "Yes, that's us" → the class in My activities | s8-alerts › S8-8 · 1; "Not us": s8-alerts › 6 | auto | |
| S8-9 | Alerts switch off → next Present sends nothing | s8-alerts › S8-9 | auto | |
| S8-10 | Hindi: Message, Updates, Cancel one day read well, no sideways scroll | s8-alerts › S8-10 · 7; s8-message › S8-10 · 9 (हिं, no sideways scroll at phone width) | partial | Reading quality (walk W2) |

## S9 · Resident discovery (search, demand box, feed; ideas, kits, Trending; added 12 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| S9-1 | Home: search → What are you looking for? → 3 chips → feed; 4 tabs | s9-discovery › S9-1 (@smoke) | auto | |
| S9-2 | Search "dance" finds the page; नृत्य, डांस and Kathak too; card shows tower, price, next class, seats | s9-discovery › S9-2 | auto | |
| S9-3 | "swimming" → nothing → box pre-filled → Send → /admin/demand shows it with the name and number replaced | s9-discovery › S9-3 | auto | |
| S9-4 | 1 asker: not shown; 2nd asks "swim" → "Swimming · 2 neighbours asked"; same text twice = 1 | s9-discovery › S9-4 | auto | |
| S9-5 | Learn & Play: only class/event; bucket chips only with a live page | s9-discovery › S9-5 | auto | |
| S9-6 | Feed order: own tower → clubhouse → others | s9-discovery › S9-6 | auto | |
| S9-7 | 6 pages: 5–7 + Weekdays → "Show 3 classes" → 3 cards; 5 pages: no filters | s9-discovery › S9-7 | auto | |
| S9-8 | "3 children from your tower" for that tower only; guest / other tower / 2 children: nothing | s9-discovery › S9-8 (threshold 3, Aditya 12 Dec) | auto | |
| S9-9 | Save as guest → sign in → saved; paused → "No longer taking students" + Remove | s9-discovery › S9-9; guest demand text survives sign-in: › S9-9b | auto | |
| S9-10 | Event page: "Ask on WhatsApp" → wa.me with the host's number (fetched on tap); no RSVP | s9-discovery › S9-10 | auto | |
| S9-11 | Empty category: "Nobody offers this here yet" + Tell us (pre-filled) + Invite | s9-discovery › S9-11 | auto | |
| S9-12 | Mic hidden without the Speech API; with it, speaking fills the box and searches | s9-discovery › S9-12 (stubbed) | partial | Real voice: S9-M1, S9-M2 |
| S9-13 | हिं + Bigger text at 320 px: Home, zero-click, search, no results, filter sheet fit | s9-discovery › S9-13 (in this file, not phone-layout: it needs this file's pages) | auto | Feel: S9-M4 |
| S9-14 | Recent searches stay on the phone (never in a request body); Clear empties them | s9-discovery › S9-14 | auto | |
| Privacy | Home, search, Saved, filter count: no phone, flat or child name to a guest or a neighbour | phone-resident › R9 S9 | auto | |
| S9-15 | /ideas shows only published items: drafts hidden; admin publishes in /admin/ideas → residents see it; Profile row is the entry | s9-ideas › S9-15 | auto | |
| S9-16 | Kit → Host this → new draft page with type, category, title; nothing published | s9-ideas › S9-16 | auto | |
| S9-17 | Every permissions card quotes the Terms and ends with the §5 disclaimer; no earnings, prices or badge words | s9-ideas › S9-17; हिं + Bigger text at 320 px: › S9-17b | auto | |
| S9-18 | Trending: hidden with 3 live pages in a category, shown with 4; ≤ 3 cards; no rank numbers or banned words; not on plain Home or with a filter | s9-ideas › S9-18 | auto | |
| S9-M1…M4 | Real voice (Safari, installed app, Hindi), keyboard Search key, feel on a real phone | — | manual | After S10 (docs/PHONE-TESTS.md) |

## Notes from the layout checks (not failures)
The layout tests attach a screenshot of every screen and a notes file. At 320 px in हिं + Bigger text, these are recorded as notes because STATE.md (S7b) already accepted them:
- Mark attendance: "Attendance" in "Attendance लगाएं" and a 17-letter name ("Meenakshisundaram") split across lines at 320 px. Real phones (≥ 360 px) don't.
- Fees: the parent · batch line under a child's name is one line with "…" on purpose; the full text is kept for long-press.

## Rules the tests found (not bugs)
- **One SMS code per number every 30 s** (Supabase `max_frequency`, same on Production): a second sign-in on the same number within 30 s says "Too many tries". That is why R11 says "once more after 30 s"; phone-signin waits for it.
- **Cancel on the name screen** signs out and goes to Home (S2 design), not to the sign-in screen; Sign in works again from there.

## App changes needed
None. No test id was added to the app; every test finds its button or text without one.

## S9b · Speed + mode switch

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| S9b-1 | Profile → Switch to resident view → resident bar at once (no reload); Today etc. gone | s9b-mode › S9b-1 | auto | |
| S9b-2 | Switch to host view → host bar at once, lands on Today | s9b-mode › S9b-2 | auto | |
| S9b-3 | Back after a switch doesn't bring the old bar; host screens in resident view → Home; Saved/My activities in host view → Today | s9b-mode › S9b-3 | auto | |
| S9b-4 | Reload and a new tab keep the mode and the right bar | s9b-mode › S9b-4 | auto | Closing the app on a real phone: S9b-M2 |
| S9b-5 | Every tab has a loading screen; a tap answers in < 100 ms locally (CI limit 1 s) | s9b-speed › S9b-5 | partial | Real 4G timing: S9b-M3, M4 |
| S9b-6 | Home ≤ 10 DB calls in ≤ 2 waves; Saved and Profile ≤ 2 waves | s9b-speed › S9b-6 | auto | |
| S9b-7 | Fresh after save/unsave, mode switch and mark attendance | s9b-speed › S9b-7 | auto | |
| S9b-8 | No per-person data leaks to a guest or another tower (tower count, saved heart) | s9b-speed › S9b-8; phone-resident › R9 | auto | |
| S9b-9 | Demand-box privacy line in EN and HI at 320 px with Bigger text | s9b-speed › S9b-9 | auto | Read it: S9b-M5 |
| S9b-M1…M5 | Real phone: switch, reopen, tap speed on 4G, Home from the Home Screen, the line in both languages | — | manual | docs/PHONE-TESTS.md › W7 |

## S9c · UX simplify (added 12 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| S9c-1 | One search box on Home (keyboard key = Search); typing filters; no results → "Didn't find it?" + one send button + privacy line; sending creates one demand | s9c-home › S9c-1 | auto | Real keyboard: S9c-M1 |
| S9c-2 | "Showing …" line is the first thing under search and follows the chip / age filters | s9c-home › S9c-2 | auto | S9c-M2 |
| S9c-3 | Card without a photo is compact (category icon, small height at 320 px) | s9c-home › S9c-3 | auto | |
| S9c-4 | Confirmed flat: no card, ✓ by the name; unconfirmed: the card shows | s9c-profile › S9c-4 | auto | |
| S9c-5 | Profile order; Language row gone; one alerts row (in Settings); one help row | s9c-profile › S9c-5 | auto | Fits ~1.5 screens: S9c-M3 |
| S9c-6 | Ideas & kits from Your page, Profile and a Home empty state; not from Help | s9c-home › S9c-6; s9c-profile › S9c-6 | auto | |
| S9c-7 | Make-up: nobody to add → greyed with the reason, no sheet; no toast over a sheet | s9c-host › S9c-7 | auto | S9c-M4 |
| S9c-8 | Edit batch: chips fill Start, Ends = Start + 1 hr; > 3 hr check shows, Yes saves, Fix goes to Ends | s9c-host › S9c-8 | auto | |
| S9c-9 | Parent class card has no remove link; class page has it behind a confirm | s9c-host › S9c-9 | auto | S9c-M5 |
| S9c-10 | ≥ 3 compact cards visible at 320 px | s9c-home › S9c-10 | auto | |
| S9c-11 | Need help? opens WhatsApp + Email; no email line on Home / Profile | s9c-home › S9c-11; s9c-profile › S9c-11 | auto | |
| S9c-12 | Face ID: "Add this device" hidden when this phone is set up, back after deleting it | s9c-profile › S9c-12 | auto | Real Face ID: A4 |
| S9c-13 | Today, no class: "Add {day} every week instead" (was "Add a class today", S10b) → batch editor with today ticked in ≤ 3 taps; still 3 tiles | s9c-host › S9c-13; s10b-extra-class › S10b-3 | auto | |
| S9c-14 | Every day chip; Weekdays + Weekends together = all 7 days | s9c-host › S9c-14 | auto | |
| S9c-15 | Make-up link reads "Add a child from another day" in EN and HI | s9c-host › S9c-15 | auto | |
| S9c-M1…M5 | Real phone in English, Hindi and Bigger text | — | manual | docs/PHONE-TESTS.md › W8 |

## S9d · Bundle diet (added 12 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| S9d-1 | Sign in by SMS code (fake adapter); Firebase / reCAPTCHA code never downloaded on Home, Today or Mark attendance (network log) | s9d-diet › S9d-1; email / Google / passkey: signin, signin-shortcuts, passkeys specs (unchanged) | auto | Real SMS + Face ID: S9d-M1 |
| S9d-2 | Pressing a sheet's button starts its download; date, batch, "Add a child from another day" and Need help open on the 1st and 2nd tap; first open after the preload < 300 ms (measured 4–12 ms locally) | s9d-diet › S9d-2 (×2) | auto | S9d-M2 |
| S9d-3 | Mark → Undo bar → Undo restores the row and the database, also on a slow network | s9d-diet › S9d-3 | auto | S9d-M2 |
| S9d-4 | Throttled Fast 4G + 4× CPU, no warning: first sheet in the page < 600 ms (300 ms target × 2; measured ~350–370 ms) | s9d-diet › S9d-4 (Chromium only) | auto | Real 4G: S9d-M2 |
| S9d-5 | Hindi + Bigger text in the first paint of Home, Today, Mark attendance and Profile | s9d-diet › S9d-5; hindi spec | auto | Look: S9d-M4 |
| S9d-6 | Offline: Mark attendance's date sheet opens; the offline page speaks Hindi | s9d-diet › S9d-6 (Chromium only); foundation offline tests | auto | Airplane mode: S9d-M3 |
| S9d-M1…M4 | Real phone: sign-in, Undo + sheets, airplane mode, Hindi + Bigger text | — | manual | docs/PHONE-TESTS.md › W9 |

## S10 · Free trials + parental consent (added 13 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| S10-1 | Logged out: "Book free trial · Thu 4:30 PM" + "Free trial · no payment now" → sign in → back on the page with the trial sheet open | s10-trials › S10-1 S10-2 | auto | Real SMS: S10-M1 |
| S10-2 | Request with the box unticked → "Please tick the box first.", nothing saved; ticked → "Request sent"; consent row child_data / child-1 / en tied to the request | s10-trials › S10-1 S10-2; pgTAP s10_trials | auto | |
| S10-3 | Host: Free first class On + note (phone in note refused); Today card "Trial requests (1)" above the 3 tiles only while one waits; Accept → parent sees "Address: B2-1xx, Tulip Violet" + note; another resident and a logged-out visitor never get the flat (page source + every network response, incl. OG) | s10-trials › S10-3 · 1, 2, 3 | auto | Alert on a real phone: S10-M2 |
| S10-4 | Decline → "Priya can't take a trial this time"; the child's name deleted at once | s10-trials › S10-4 | auto | |
| S10-5 | No answer before the class starts → "Priya didn't answer in time." + "WhatsApp Priya?" | s10-trials › S10-5; nightly settle: pgTAP | auto | |
| S10-6 | After the class: Enrol → active student, linked to the parent; the first due shows on the parent's class page | s10-trials › S10-6; Not this time / Enrol anyway: pgTAP | auto | |
| S10-7 | Same child, same page again → "Riya already has a trial with this class."; 4th open request → "3 waiting" message (10 a day, 30 days after a decline: pgTAP) | s10-trials › S10-7; pgTAP | auto | |
| S10-8 | A class with no seat left: no trial button, WhatsApp stays | s10-trials › S10-8 | auto | |
| S10-9 | "Yes, that's us" needs the consent box (and /join); one-time "Please confirm what we keep about Om" card; Not now logged, nothing deleted | s10-trials › S10-9; roster › join (box); s8-alerts (box) | auto | Wording: lawyer items 23–24 |
| S10-10 | Extra class today | moved to S10b: now S10b-1 (s10b-extra-class › S10b-1) | auto | |
| S10-11 | Feed card with 2+ live photos shows "1/2"; one photo shows none | s10-trials › S10-11 | auto | |
| S10-12 | Hindi + Bigger text at 320 px: trial sheet, My activities, Today card, Trial requests — no sideways scroll | s10-trials › S10-12 | auto | Look: S10-M4 |
| S10-M1…M5 | Real phone: sign-in return, alerts, iPhone sheet + keyboard, Hindi look, old parent card | — | manual | docs/PHONE-TESTS.md › W10 |

## S10b · Extra class today + v1 roster functions retired (added 13 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| S10b-1 | (was S10-10) Today, no class → "Extra class today" → 1 batch (0 taps) → Save; Edit batch shows the same weekdays; Today, Mark attendance ("Extra class" line) and the parent's class page + My activities ("Extra class · …") show it | s10b-extra-class › S10b-1 | auto | Real phones: S10b-M1 |
| S10b-2 | After Save, Message step 2 opens with "Extra class: {batch} · date, time"; skipping sends nothing | s10b-extra-class › S10b-2 | auto | |
| S10b-3 | "Add {day} every week instead" still opens Edit batch with today ticked (S9c-13) | s10b-extra-class › S10b-3; s9c-host › S9c-13 | auto | |
| S10b-4 | Per-class batch: present on the extra date → the parent's due rises by one class fee; monthly batch unchanged | s10b-extra-class › S10b-4; pgTAP s10b_extra_class | auto | |
| S10b-5 | Cancel one day on an extra date removes it (no cancellation left behind); once someone is marked, refused with the red line | s10b-extra-class › S10b-5 | auto | |
| S10b-6 | A day the batch already has is refused in plain words; another host, another parent and a logged-out visitor never get it (network responses + direct table reads) | s10b-extra-class › S10b-6; pgTAP s10b_extra_class | auto | |
| S10b-7 | Old (v1) roster functions refused for a signed-in user; "Yes, that's us" works with the consent box | s10b-extra-class › S10b-7; pgTAP s10b_retire_v1 | auto | Old invite link on a real phone: S10b-M4 |
| S10b-8 | Hindi + Bigger text at 320 px: Today, the extra-class page, Message step 2, Mark attendance, the parent's lines; no sideways scroll | s10b-extra-class › S10b-8 | auto | Reading quality: S10b-M3 |
| Absent push | An extra-class date never sends the S8 "absent" alert; "present" still does (Aditya, Q3) | pgTAP s10b_extra_class | auto | Real delivery: S10b-M2 |
| S10b-M1…M4 | Real phones: extra class + message, mark + alert + weekdays unchanged, Hindi look, old invite link | — | manual | docs/PHONE-TESTS.md › W11 |

## S10c · Fixes from the 13 Dec phone test (added 13 Dec 2026)

| Step | What | Test | How | Notes |
|---|---|---|---|---|
| S10c-1 | New page with the flat confirmed: "At my home (Tower B2)" or Clubhouse only, no tower picker; the server refuses another tower | s10c-fixes › S10c-1; pgTAP s10c_tower_lock | auto | |
| S10c-2 | Your page: "Your page says Tower A3. Your flat is in Tower B2." → Use B2 → fixed in one tap, card gone, public page says B2, audit row (ids + "mine") | s10c-fixes › S10c-2; pgTAP s10c_tower_lock | auto | Real phone: S10c-M5 |
| S10c-3 | Message → Class cancelled → ← back on Message; from the batch → ← back on the batch; a made-up origin is ignored | s10c-fixes › S10c-3 | auto | Real phone: S10c-M3 |
| S10c-4 | Signed in on a public class page → ← (host → Today, resident → Home, or back where they came from); signed out: no ← | s10c-fixes › S10c-4 | auto | |
| S10c-5 | Mark attendance: Absent → "Not marked" clears; Present → Absent → "Not marked"; no alert; the per-class due drops | s10c-fixes › S10c-5; pgTAP s10c_clear_mark (due) | auto | Real phone: S10c-M4 |
| S10c-6 | "Send me a test alert" reaches this phone only, no names; the 6th in a day is refused; another account's alerts are named; Turn on moves them back | s10c-fixes › S10c-6; pgTAP s10c_push_check; unit push.test | auto | Real delivery: S10c-M2 |
| S10c-7 | Mic: "Listening…" visible, tap again stops, a miss says so; works twice in a row (mocked recogniser) | s10c-fixes › S10c-7 | auto | Real iPhone: S10c-M1 |
| S10c-8 | Age range per batch | — | — | Part F moved to S10d (see docs/plans/S10c-fixes.md) |
| S10c-9 | Parent's accepted trial: "WhatsApp {host}" button; the parent's number never goes to the host | s10c-fixes › S10c-9 | auto | |
| S10c-10 | /admin/demand: Delete with a reason; row gone; audit row = action + reason code only | s10c-fixes › S10c-10; pgTAP s10c_admin_demand | auto | |
| S10c-11 | Hindi + Bigger text at 320 px: tower card, Mark attendance with "Not marked", Where, Phone alerts, My trials, public page ←, Home | s10c-fixes › S10c-11 | auto | |
| Push check | A present alert is only "used up" when the parent can receive it; refusals counted + reported with the push service's status | pgTAP s10c_push_check | auto | Part G |
| S10c-M1…M5 | Real phones: mic twice (Home Screen app), test alert locked + other account, Message ← , clear a mark (Hindi + Bigger text), Chess tower fix | — | manual | docs/PHONE-TESTS.md › W12 |
| PF-1 | Push fix (14 Dec): a refused test alert shows "code 403, BadJwtToken" (the push service's reason word) and "Server keys: match."; no key on the page | push-fix › PF-1; unit push-fix.test.ts (key pair check, reason words, sender address) | auto | Real phone: tap "Send me a test alert" on the Home Screen app, read the card |

## S10d · Host home "two taps" (added 14 Dec 2026)
| Step | What | Test | Kind | Notes |
|---|---|---|---|---|
| S10d-1 | Today › Your classes: batches from 2 pages, sorted by next class, time first; Students and Edit in 1 tap each (tap-count table) | s10d-host-home › S10d-1 | auto | Real phone: S10d-M1 |
| S10d-2 | Extra class from a batch card: a date 60 days ahead saves; 61 days is refused | s10d-host-home › S10d-2; pgTAP s10b_extra_class | auto | Real phone: S10d-M2 |
| S10d-3 | Message offers "Extra class"; the batch page has the Extra class link | s10d-host-home › S10d-3 | auto | Real phone: S10d-M2 |
| S10d-4 | Host bar shows on Mark attendance; hides while typing on Add students, comes back after | s10d-host-home › S10d-4; host-bar.spec; unit HostNavLinks | auto | Real phone: S10d-M3 |
| S10d-5 | Host + parent sees the Host/Parent pill; tap → Profile view switch | s10d-host-home › S10d-5 | auto | |
| S10d-6 | Mark attendance: child with a parent's note on top (not pre-marked); "Mark other 2 present" | s10d-host-home › S10d-6 | auto | |
| S10d-7 | Parent class page: attendance grouped by month, older months folded | s10d-host-home › S10d-7 | auto | |
| S10d-8 | Advanced: Off hides Discounts / fee types / Poster; On shows them; a host who used a tool keeps it; Off keeps the data | s10d-host-home › S10d-8; pgTAP s10d_advanced | auto | Real phone: S10d-M4 |
| S10d-9 | Age range: "Up to" saves "Ages 5–10" on batches and the public page; feed matches any overlap; warning only outside; host sees the child's age group | s10d-host-home › S10d-9; s10-trials; pgTAP s10d_age_range; unit age-range | auto | Real phone: S10d-M5 |
| S10d-10 | Hindi + Bigger text at 320 px: Today, Mark attendance, Profile Advanced, parent class page, batch form; no sideways scroll | s10d-host-home › S10d-10 | auto | |
| S10d-M1…M6 | Real phones: 12 tasks tap count, extra class from card + Message, bar with keyboard, Advanced On/Off, age-range trial, a real class alert | — | manual | docs/PHONE-TESTS.md › W13 |

## S10e · Resident pass + loose ends (added 16 Dec 2026)
| Step | What | Test | Kind | Notes |
|---|---|---|---|---|
| S10e-1 | My activities: Absent today on today's card (not on a cancelled day) → sent + Undo on the card | s10e-resident › S10e-1; pgTAP s8b_messages_cancel (server refuses a cancelled day) | auto | Real phone: S10e-M1 |
| S10e-2 | Class page: WhatsApp {host}; the number is never in the page | s10e-resident › S10e-2 | auto | |
| S10e-3 | A page that hangs: "Taking longer than usual." after 8 s + Try again opens it | s10e-resident › S10e-3 | auto | Real phone: S10e-M2 |
| S10e-4 | An action that hangs: toast + Try again reloads, never re-sends; offline keeps "Not sent · Retry" | s10e-resident › S10e-4 | auto | Real phone: S10e-M2 |
| S10e-5 | One alerts row: on records the choice + this phone; off = this phone only; Stop all withdraws the choice | s10e-resident › S10e-5 (@critical) | auto | Real phone: S10e-M4 |
| S10e-6 | Safari hint: iPhone Safari only, dismissed for good; never in the installed app or on Android | s10e-resident › S10e-6 | auto | Real phone: S10e-M5 |
| S10e-7 | Undo toast never covers "Add a child from another day" (short / long list, Bigger text + Hindi) | s9c-host › S9c-7 (S10e) | auto | Real phone: S10e-M3 |
| S10e-8 | Hindi leftovers in Devanagari | unit messages.test (S10c leftovers) | auto | Real phone: S10e-M6 |
| S10e-M1…M6 | Real phones: tap counts, slow/offline, toast vs link, alerts row locked phone, Safari hint, Hindi words | — | manual | docs/PHONE-TESTS.md › W14 |

## S13c · Scheduling, run 1 (added 22 Dec 2026)
| Step | What | Test | Kind | Notes |
|---|---|---|---|---|
| S13c-1 | Scheduling Off by default (Extra class unchanged); one tap on More tools turns it on | s13c-scheduling › S13c-1 (@critical); features.test | auto | Real phone: 106 |
| S13c-2 | 2nd class today: overlap refused, saved, Message ready, Today lists both | s13c-scheduling › S13c-2 (@critical); pgTAP s13c_scheduling | auto | Real phone: 106 |
| S13c-3 | Marks, Undo and All present in one class never touch the other | s13c-scheduling › S13c-3 (@critical); pgTAP | auto | Real phone: 107 |
| S13c-4 | Tell parents from the 2nd class: only who was absent there, with its time | s13c-scheduling › S13c-4 | auto | |
| S13c-5 | Per-class fee counts both; the parent sees two lines with times | s13c-scheduling › S13c-5 (@critical); pgTAP | auto | Real phone: 107 (alert count: pgTAP) |
| S13c-6 | Chosen students: list, parents, message only for them | s13c-scheduling › S13c-6 (@critical); pgTAP | auto | Real phone: 108 |
| S13c-7 | Remove an unmarked class; a marked one is refused | s13c-scheduling › S13c-7; pgTAP | auto | |
| S13c-8 | Off again: nothing new, saved classes still show | s13c-scheduling › S13c-8 | auto | |
| S13c-9 | Changed screens at 320 px, Hindi, Bigger text | s13c-scheduling › S13c-9 | auto | Look by eye: `docs/plans/s13c-shots/` |
| S13c-10 | Cancel keeps the 2nd class on; a holiday removes it and says so | s13c-scheduling › S13c-10; pgTAP | auto | |
| S13c-11 | Scheduling Off: no waitlist; one offer on a full class; Not now hides it; Turn on opens the waitlist | s13c-waitlist-pause › S13c-11 (@critical); pgTAP s13c_waitlist_pause | auto | |
| S13c-12 | Parent joins: consent box needed (`child-2`), no place in line, no count | s13c-waitlist-pause › S13c-12 (@critical); pgTAP | auto | Real phone: 109 |
| S13c-13 | Host: no flat, number only after Offer seat; Enrol asks when full | s13c-waitlist-pause › S13c-13 and S13c-13 proof (@critical); pgTAP | auto | Real phone: 109 (WhatsApp opens) |
| S13c-14 | Take back and Leave close the entry and delete the name | s13c-waitlist-pause › S13c-14 (@critical); pgTAP | auto | |
| S13c-15 | Pause: sum first; Fees and parent agree; "I've paid" freezes it | s13c-waitlist-pause › S13c-15 (@critical); pgTAP | auto | Real phone: 110 |
| S13c-16 | Leave of 7+ days: one card above Fees, dates filled in; never on Today | s13c-waitlist-pause › S13c-16; pgTAP | auto | |
| S13c-17 | Enrol refused as full on Trial requests → "Keep a waitlist?" | s13c-waitlist-pause › S13c-17; pgTAP | auto | |
| S13c-18 | Changed screens at 320 px, Hindi, Bigger text | s13c-waitlist-pause › S13c-18 | auto | Real phone: 111 |
| S13e-1 | Both Off: no Rate row, no rate screen, no Recommend | s13e-trust › S13e-1 (@critical); pgTAP s13e_trust | auto | |
| S13e-2 | Admin turns both On, in words, in the audit log | s13e-trust › S13e-2 (@critical); pgTAP | auto | |
| S13e-3 | 3 marks nothing; 4 marks rate, change, also without JavaScript; others not found | s13e-trust › S13e-3 (@critical); pgTAP | auto | Real phone: 112 |
| S13e-4 | Below 5: nothing public; the host sees only the count | s13e-trust › S13e-4 (@critical); pgTAP | auto | Real phone: 112, 113 |
| S13e-5 | From 5: card, page and host show the same number | s13e-trust › S13e-5 (@critical); pgTAP | auto | Needs 5 parents: not on a phone |
| S13e-6 | Hide / Show stars with a reason | s13e-trust › S13e-6 (@critical); pgTAP | auto | |
| S13e-7 | Recommend: confirmed flat only, on / off, no names | s13e-trust › S13e-7 (@critical); pgTAP | auto | Real phone: 114 |
| S13e-8 | "Since", "classes held" from 10, milestone reached | s13e-trust › S13e-8; pgTAP | auto | |
| S13e-9 | Stars by keyboard and screen reader; target sizes; axe | s13e-trust › S13e-9 | auto | |
| S13e-10 | Changed screens at 320 px: English, Hindi, Bigger text | s13e-trust › S13e-10 | auto | Real phone: 116 |
| S13e-11 | Ratings Off again: row gone, own rating still removable | s13e-trust › S13e-11 (@critical); pgTAP | auto | Real phone: 115 |
| S13b-1 | Admin Off: no switch, row, offer or screen for anyone | s13b-levels › S13b-1 (@critical); pgTAP | auto | Real phone: 121 |
| S13b-2 | Admin turns it On; audit log | s13b-levels › S13b-2 (@critical) | auto | Real phone: before 117 |
| S13b-3 | Offer after 4 marked classes: Not now, Turn on | s13b-levels › S13b-3; pgTAP | auto | |
| S13b-4 | Pick a list; no yes = waiting, no level to tap | s13b-levels › S13b-4 (@critical); pgTAP | auto | Real phone: 117 |
| S13b-5 | The box, also without JavaScript; others not found | s13b-levels › S13b-5 (@critical); pgTAP | auto | Real phone: 118 |
| S13b-6 | 2 taps, Undo, badge on / off, 10 classes attended | s13b-levels › S13b-6 (@critical); pgTAP | auto | Real phone: 118, 119 |
| S13b-7 | A reached level: reworded, not removed | s13b-levels › S13b-7; pgTAP | auto | |
| S13b-8 | Stop: gone for both, attendance stays | s13b-levels › S13b-8 (@critical); pgTAP | auto | Real phone: 120 |
| S13b-9 | Off again: hidden, still deletable in What you agreed to | s13b-levels › S13b-9 (@critical); pgTAP | auto | Real phone: 121 |
| S13b-10 | Changed screens at 320 px: English, Hindi, Bigger text; axe | s13b-levels › S13b-10 | auto | Real phone: 121 |
| S13b-F1 | Either switch Off: More unchanged, no heading, no screen, database answers nothing | s13b-families › F1 (@critical); pgTAP | auto | |
| S13b-F2 | Admin turns it On; audit log | s13b-families › F2 (@critical) | auto | Real phone: before 122 |
| S13b-F3 | Offer on Message at 10 families: Not now, Turn on = only this tool | s13b-families › F3; unit; pgTAP | auto | |
| S13b-F4 | The list shows nothing new; number only after Offer seat; a closed trial is gone | s13b-families › F4 (@critical); pgTAP | auto | Real phone: 122 |
| S13b-F5 | Tags on / off, still there later | s13b-families › F5; pgTAP | auto | |
| S13b-F6 | "Asked not to be messaged" is out of Offer text; nothing sent or saved | s13b-families › F6 (@critical); pgTAP | auto | Real phone: 123 |
| S13b-F7 | Nobody else reads a tag; the family finds it in the download | s13b-families › F7 (@critical); pgTAP | auto | |
| S13b-F8 | 60 families, long / missing names, nobody: 320 px, English, Hindi, Bigger text; axe | s13b-families › F8 | auto | Real phone: 124 |
| S13d1-0 | A host with only a service page: bottom bar from Home, Today opens Log jobs | s11b-services › S13d1-0 | auto | Real phone: 129 |
| S13d1-1 | Either switch Off: no row, screen, address, "Coming up" or database answer | s13d1-events › 1 (@critical); pgTAP | auto | |
| S13d1-2 | Admin turns it On; audit log | s13d1-events › 2 (@critical) | auto | Real phone: before 125 |
| S13d1-3 | Add a workshop; refused in words; on her page with the tower, no flat | s13d1-events › 3 (@critical); pgTAP | auto | Real phone: 125 |
| S13d1-4 | Going in 3 taps; You're going; signed out: Full, no names; Interested | s13d1-events › 4 (@critical); pgTAP | auto | Real phone: 126 |
| S13d1-5 | Two people, one last seat | s13d1-events › 5 (@critical); pgTAP | auto | |
| S13d1-6 | Only the host sees who's coming; her flat stays on her phone | s13d1-events › 6 (@critical); pgTAP | auto | Real phone: 127 |
| S13d1-7 | Change the time → ready message; seats not below those coming | s13d1-events › 7; pgTAP | auto | |
| S13d1-8 | Cancel → ready message; Cancelled for those going, gone for others | s13d1-events › 8 (@critical); pgTAP | auto | Real phone: 128 |
| S13d1-9 | Own answer in the download, also when Off; Cancel frees the seats | s13d1-events › 9 (@critical); pgTAP | auto | |
| S13d1-10 | Event page: only the admin switch; paused hides it, goers keep the row | s13d1-events › 10; pgTAP | auto | |
| S13d1-11 | All changed screens at 320 px: English, Hindi, Bigger text; axe | s13d1-events › 11 | auto | |
| S13f-1 | One child in one class: no strip. No classes: still a main heading | s13f-week › 2; unit week/rules | auto | |
| 130, 131, 132 | Own days, new time, extra, 2nd class, Cancelled, On leave, trial; nobody else's lines | s13f-week › 3 (@critical); pgTAP s13f_week | auto | Real phone: 130–132 |
| S13f-3 | An event she's going to: only while Events is On | s13f-week › 4; pgTAP | auto | |
| S13f-4 | A tower from 3 people, signed-in only, never how many | s13f-week › 5 (@critical); pgTAP | auto | |
| 133 | My activities, Ideas, Search at 320 px: English, Hindi, Bigger text; axe | s13f-week › 6 | auto | Real phone: 133 |

## S13g1 · Cancelled trials and the hosts list (rows added in R1, 24 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 134 | A class with a booked trial is cancelled, moved or on holiday: one alert, no child's name, one line for the host | s13g1-cancelled-trials › 134 (3 tests) | auto | A real alert: 134 |
| 135 | Ask for another day opens the page's trial days | s13g1-cancelled-trials › 135 | auto | |
| 136 | The consent screen says who sees a flat, both languages; nobody asked again | s13g1-cancelled-trials › 136 (@critical) | auto | Reading it: 136 |
| 137 | /admin/hosts: "Why call" pages on top, facts only, a log line per WhatsApp | s13g1-cancelled-trials › 137 (@critical) | auto | WhatsApp itself: 137 |

## S13d2 · Competitions, certificates and the clubhouse (rows added in R1, 24 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 138 | The tick for a children's Event; the page says Competition, no names, no count | s13d2-competitions › S13d2-5 (@critical) | auto | |
| 139 | No child's name without the ticked box; then "Not recorded yet" | s13d2-competitions › S13d2-6 (@critical) | auto | |
| 140 | Results after the start: first name, parent, tower, no flat; the message names no place | s13d2-competitions › S13d2-9 (@critical) | auto | |
| 141 | The certificate: first name only, saves as a picture; nobody else opens it | s13d2-competitions › S13d2-10, S13d2-11 (@critical) | auto | Saving on a real phone: 141 |
| 142 | Take back removes the entry, the certificate and the result | s13d2-competitions › S13d2-12 (@critical) | auto | |
| 143 | Ask for the clubhouse with every switch Off; a blank "Flat: ___" | s13d2-competitions › S13d2-1 (@critical) | auto | WhatsApp itself: 143 |

## S13g2 · Admin: ideas, private notes, the FSSAI guide, the RWA page

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 144 | Draft an idea from a fixed word; publish, see it, unpublish, delete | s13g2-admin › 144 (@critical); pgTAP s13g2_admin | auto | Real phone: 144 |
| 145 | A private note is never shown to the person; only the number in the file | s13g2-admin › 145 (@critical); pgTAP s13g2_admin | auto | Real phone: 145 |
| 146 | The guide's saved words and "Checked on", both languages | s13g2-admin › 146; pgTAP s13g2_admin; unit food/guide | auto | Real phone: 146 |
| 147 | Last month, totals only, no names; Print = one page without the menu; nobody else gets it | s13g2-rwa › 147 (3 tests, 2 @critical); pgTAP s13g2_rwa (47, fixed clock); unit RwaSheet, legal | auto | Real print window: 147 |

## S-AUDIT · Two real-iPhone checks and the corrections (run 2a)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 148 | Profile and Hindi attendance don't hang on a real iPhone | – | manual | Only a real iPhone shows it: 148 |
| 149, 150 | One neutral alert to an admin phone for a report or complaint; a failed alert never stops the report | unit push/admin; pgTAP saudit2a_admin_alert | auto | The lock screen of a real phone: 149, 150 |
| 151 | The class sentence, its version saved, both languages; "का/की" and "सकता/सकती" never split at the slash | s-audit-2a; phone-layout › The child consent sentences; unit consent/child-versions, KeepPairs; pgTAP saudit2a_class_consent | auto | Reading: 151 |
| 152, 153 | Page content rules, with a message that names the word | s-audit-2a; unit host/content; pgTAP saudit2a_page_content | auto | Real phone: 152, 153 |
| 154, 155 | A reason before a full number or a document; a log line each | admin; pgTAP saudit2a_admin_why; unit open-file | auto | Real screen: 154, 155 |
| 156 | Taking back alerts forgets every phone | s-audit-2a (@critical); pgTAP saudit2a_true_lines | auto | Real phone: 156 |
| – | Page status rules; deleting an account; the Host Agreement start date | pgTAP saudit2a_page_status, saudit2a_account_delete, saudit2a_host_agreement_since | auto | |
| – | Backups: private place, restore, clean-up, refused token | unit backup-store; CI "Backup path (local database)" | auto | Aditya's clicks: `docs/RUNBOOK.md` › Backups |

## R1 · New clothes (24 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 157 | An installed old copy gets the new version whole | – | manual | Tried once by script in R1, from the old build to the new one (handoff). A real installed app: 157 |
| 158 | The icon on a real home screen, the small alert sign | – | manual | Only a phone draws them: 158 |
| 159 | Language and text size: one button on every kind of screen, 2 taps each, both survive a reload | r1-clothes › R1-1 | partial | Whether a person finds it: 159 |
| 160 | Dates in letters, a near day in 2 taps, limits | r1-clothes › R1-4; unit DateField | partial | The phone's own calendar: 160 |
| 161 | The share picture's facts: ages, days, price, kind | unit share-facts; host-page | partial | How large it is in a chat: 161 |
| 162 | No internet, a wrong address, a file of the old version | foundation; r1-clothes › R1-5, R1-6; unit ErrorScreen, optional | partial | A real network going away: 162 |
| 163 | What is read aloud: the attendance row, the filters, More's heading | attendance; r1-clothes › R1-8; axe on the screens | partial | A real VoiceOver: 163 |
| 164 | Back returns to the same place; a double tap opens a page once | r1-clothes › R1-7 | partial | Swipe-back with a finger: 164 |
| – | The Host / Resident pill: one tap each way, remembered | r1-clothes › R1-2; s10d-host-home › S10d-5 | auto | |
| – | One question per visit; two "Not now" end it | r1-clothes › R1-3; unit prompts/queue | auto | |

## R2a · Today and Students (25 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 165 | Two absent children written down, a mother's number found | r2a-today › R2a-3, R2a-7; r2b-card › R2b-20 | partial | Whether a person finds it without help: 165 |
| 166 | Four tabs, Back | r2a-today › R2a-1 | partial | Swipe-back with a finger, the line at the bottom: 166 |
| 167 | The find box, then a child's card | r2a-today › R2a-7, R2a-10; r2b-card › R2b-20 | partial | The keyboard, the list behind the card: 167 |
| 168 | Attendance in two columns, another day | r2a-today › R2a-2, R2a-3; attendance | partial | Reading in the sun, the thumb: 168 |
| 169 | A parent's "Absent today" on the host's Today | r2a-today › R2a-2, R2a-11; parent-attendance | auto | Two real phones: 169 |
| 170 | Order collected in one tap | r2a-today › R2a-5, R2a-13 | auto | |
| 171 | Classes and a kitchen together | r2a-today › R2a-6; r2b-fees › R2b-6 | auto | Its Fees part is now step 174 |

## R2b part 1 · Fees and the student card (25 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 172 | A fee marked, and taken back | r2b-fees › R2b-1, R2b-5; r2b-card › R2b-21; fees | partial | Whether a person finds Undo and "Mark as not paid": 172 |
| 173 | Three fees in a row, the right child each time | r2b-fees › R2b-1, R2b-3 | partial | The thumb, UPI beside Cash: 173 |
| 174 | Remind all, one parent after another; one list for two pages | r2b-fees › R2b-6, R2b-8 | partial | The way to the real WhatsApp and back: 174 |
| 175 | "I've paid", confirmed on Today | r2b-fees › R2b-2, R2b-9 | partial | Two real phones, a real UPI app: 175 |
| 176 | Each page's own UPI ID, tested | r2b-fees › R2b-6; s13a-helpers › UPI | partial | A real UPI app opens only on a phone: 176 |
| 177 | The student card: Edit, Move | r2b-card › R2b-20 to R2b-25 | partial | The sheet under the finger, whether the fee lines are understood: 177 |
| 178 | No internet: not paid, later paid once | r2b-fees › R2b-3; r2b-card › R2b-25, R2b-26 | partial | A real network going away: 178 |
| – | Tiffin payments in the orders Excel; a tiffin month stays under Paid | r2b-fees › R2b-6; pgTAP `r2b_fees` | auto | |
| – | Add order and Add job keep what was typed; nothing private in the address | r2b-fees › R2b-10, R2b-11 | auto | |

## R2b part 2 · Messages and class times (26 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 179 | No class, then "Class is on after all" | r2b-message › R2b2-4 | partial | Whether a person finds both without help: 179 |
| 180 | Every week starts on Monday; Today and the class page say so | r2b-message › R2b2-6; r3a-true-times | partial | Whether the "From Mon" line is understood: 180 |
| 181 | The "sent" screen, WhatsApp one parent after another, "Opened" | r2b-message › R2b2-1, R2b2-11 | partial | The way to the real WhatsApp and back: 181 |
| 182 | One alert for an extra class | r2b-message › R2b2-2, R2b2-7 | partial | A real alert on a locked phone: 182 |
| 183 | Own words, the box and Send | r2b-message › R2b2-3, R2b2-4b | partial | The real keyboard and its microphone: 183 |
| 184 | Last time, and a date that is over | r2b-message › R2b2-9 | auto | |
| 185 | No internet: not sent, the words stay, later sent once | r2b-message › R2b2-2 | partial | A real network going away: 185 |
| 186 | Remind all goes on where the host stopped | r2b-message › R2b2-11 | partial | The phone really closing the app: 186 |

## R3a part 1 · First visit and sign-in (26 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 187 | Home without questions; a page saved as a visitor | r3a-signup › R3a-1; onboarding | partial | Whether a person gets there without help: 187 |
| 188 | "हिंदी में देखें" on a first visit | onboarding; r3a-signup › R3a-9 | partial | Whether it is noticed: 188 |
| 189 | Mobile box and code on one screen | signin; phone-signin; firebase-sms | partial | A real SMS, the real keyboard: 189 |
| 190 | Name, tower and ticks on one screen; what is logged | r3a-signup › R3a-2 to R3a-7, R3a-11 (R3a-2 to R3a-7 @critical) | partial | Whether it is understood: 190 |
| 191 | Google first where it was used last | r3a-signup › R3a-8 | partial | Real Google: 191 |
| 192 | Out to the SMS and back | r3a-signup › R3a-1 | partial | The installed app on a real iPhone: 192 |
| 193 | Something on the screen before the code has arrived | r3a-signup › R3a-12 | partial | A real weak network: 193 |
| 194 | A new weekly time is true on cards, in the filter, in the poster's texts and after Move | r3a-true-times; unit discovery; pgTAP `r3a_true_times` | partial | Read on two phones: 194 |
| – | The old address of the mobile box; the longest names, Hindi, Bigger text | r3a-signup › R3a-10, R3a-11; r3a-true-times › R3a-23 | auto | |

## R3a part 2 · The host's page and the trial (27 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 195 | A link, the sheet, sign-in, "Request sent": 5 screens | r3a-trial › R3a2-1 (@critical); s10-trials | partial | Whether a person gets there without help, a real SMS: 195 |
| 196 | The first screen answers who, when, how much, is there a seat | r3a-trial › R3a2-15 | partial | Whether they are read in ten seconds: 196 |
| 197 | Out to the SMS and back, nothing typed twice; back later | r3a-trial › R3a2-1, R3a2-3 (@critical) | partial | Safari and the installed app are two places on an iPhone: 197 |
| 198 | The keyboard over the sheet | r3a-trial › R3a2-1 | partial | The real keyboard: 198 |
| 199 | Cancel, and somebody else on this phone | r3a-trial › R3a2-2, R3a2-5, R3a2-7 (@critical) | auto | |
| 200 | The alerts card with its example, then the real alert | r3a-trial › R3a2-14; unit AlertsCard | partial | The phone's own question and a real alert: 200 |
| 201 | Photos: the band, full size, Back | r3a-trial › R3a2-15 | partial | Swiping with a finger: 201 |
| 202 | An old link, the poster's code | r3a-trial › R3a2-17; poster | partial | A real camera, a link sent weeks ago: 202 |
| – | A day that is gone, a lost answer, a double tap; an account that exists; email first | r3a-trial › R3a2-4, R3a2-6, R3a2-8, R3a2-9 (@critical) | auto | |
| – | `trial_requested` carries link, app or unknown, and nothing else | r3a-trial › R3a2-13; unit adapters | auto | |

## R3b · The parent's side (27 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 203 | Absent, late and on leave from Home, and taken back; the host is told once | r3b-day › R3b-1 to R3b-3 (@critical); parent-attendance (@critical) | partial | Whether a person finds it without help: 203 |
| 204 | Pay from Home in two taps, "I've paid", Undo, paid meanwhile | r3b-day › R3b-4 to R3b-6 (@critical) | partial | A real UPI app opens only on a phone: 204 |
| 205 | Near the start and after it only what is still true | unit day/rules; parent-attendance | partial | A phone that slept over the class: 205 |
| 206 | Who sees the child's day: only the own parent; sign-out, Back, no internet, the next person | r3b-private › R3b-P1 to R3b-P5 (@critical) | partial | The installed app on a real iPhone: 206 |
| 207 | On leave in the sheet | parent-attendance; r3b-day › R3b-1 (@critical) | partial | The real date wheel: 207 |
| 208 | Tabs, Saved chip, old addresses | r3b-day › R3b-10; r3b-screens › R3b-15; s9b-mode | partial | Swiping back with a finger: 208 |
| 209 | Addresses from older alerts | r3b-screens › R3b-15 | partial | An alert that is really old: 209 |
| 210 | Longest names, Hindi, Bigger text at 320 px | r3b-screens › R3b-17; phone-layout | partial | Whether it is read at a glance: 210 |
| – | A new time, a cancelled class, "2 more today", "From Mon", "Next: …"; what the host marked is what the parent sees | r3b-day › R3b-7 to R3b-9; pgTAP `r3b_my_day` | auto | |
| – | Updates in order of need, only "present" folded; a year of unmarked fees | r3b-screens › R3b-12; r3b-day › R3b-19 | auto | |
| – | Questions one at a time; Profile's eight rows; switches Off name nothing | r3b-screens › R3b-13, R3b-14, R3b-18 | auto | |
| – | No price talk on an event that is over or cancelled (★ R1-a) | s13d1-events › R3b-11 (@critical) | auto | |

## R4a · Becoming a host (27 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 211 | From "I teach dance at home" to sent for checking in one sitting, 27 taps, once | r4a-live › R4a-20 (@critical); signin (@critical) | partial | Whether a person does it without help: 211 |
| 212 | Words and photos survive Back, a closed app, no connection; a failed photo stays with "Try again" | r4a-setup › R4a-4, R4a-7; unit send-photos | partial | The real camera and gallery, the installed app: 212 |
| 213 | Boxes keep what is typed before the code has loaded; mistakes named at the box | r4a-setup › R4a-3, R4a-5, R4a-5b | partial | The real keyboard: 213 |
| 214 | Page is fine → ready message in the host's language → note → Go live → one thing to do | r4a-live › R4a-21 (@critical); host-page | partial | A real WhatsApp chat: 214 |
| 215 | Food: number and six lines, nothing ticked beforehand; no Go live without the accepted number | r4a-setup › R4a-8, r4a-live › R4a-22, s11a-food (all @critical) | auto | |
| 216 | After Go live exactly one card asks something | r4a-live › R4a-21 (@critical) | partial | The link opened on another phone: 216 |
| 217 | Sending with no connection, twice, or while the agreement changes | r4a-live › R4a-27 (@critical) | partial | A real weak signal: 217 |
| 218 | Host states and "Check and send" in Hindi with Bigger text at 320 px | r4a-setup › R4a-6 (@critical), R4a-11; phone-layout | partial | Whether it is understood: 218 |
| – | "Step X of Y" for a new person, a signed-in one, a confirmed flat, food; old drafts and old addresses | r4a-setup › R4a-1, R4a-9, R4a-10 | auto | |
| – | What's left never names what was sent; gone when nothing is left | r4a-live › R4a-23; host-page | auto | |
| – | Another host's draft, photos, paper; an account without 18+ and terms; a page stopped for child safety | r4a-live › R4a-24, R4a-28, R4a-29 (@critical); pgTAP `r4a_become_host` | auto | |
| – | No "For" on a page with batches; Download my data with the missing rows | r4a-live › R4a-25, R4a-26 (@critical) | auto | |
| – | The nightly clean-up: who goes, who never | pgTAP `r4a_become_host` | auto | |

## R4b · Extra tools, computer, poster, reminder (rows added in R5b, 31 Dec 2026)

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 219 | The moment of need for a full class: one card, Turn on opens the waitlist | r4b-tools › R4b-4 | partial | Whether a person understands it: 219 |
| 220 | Extra tools in 3 taps; "New" until it was opened | r4b-tools › R4b-2 | auto | |
| 221 | The reminder: never on opening, never on Mark attendance, one reason after a job, then 15 days of rest | r4b-tools › R4b-6, R4b-7, R4b-8 | partial | Whether it annoys in daily life: 221 |
| 222 | The small question is a sheet that can be put away; nothing is turned on by it | r4b-tools › R4b-7, R4b-11 | partial | The finger on the sheet: 231 |
| 223 | Turn on without a network: a sentence, the card stays | r4b-tools › R4b-6; r5-hard › R5-22 | partial | A real dead spot: 238 |
| 224 | Extra tools in Hindi with Bigger text at 320 px | r4b-tools › R4b-10 | partial | Whether it is understood: 224 |
| 225 | Tiffin list under Orders, Special menu on My page | r4b-tools › R4b-2, R4b-3 | auto | |
| 226 | Nobody loses a tool they used before | r4b-tools › R4b-3 | auto | |
| 227 | Names at the side when wide, at the bottom when narrow, never both | desktop.spec (@critical part); r5b-home › R5b-1 | partial | Your own computer: 227 |
| 228 | A tablet on its side | desktop.spec | partial | A real tablet: 228 |
| 229 | Student card beside the list on a wide screen | desktop.spec | partial | Whether a person finds it: 229 |
| 230 | The poster: one page, a code that opens the page | s13a-helpers; journey-class-host | partial | Paper, light, a real camera: 230 |
| 231 | The question waits for Undo | r4b-tools › R4b-11, R4b-12 | partial | A real thumb: 231 |
| 232 | Buttons stay in place while photos arrive | r4a-setup › R4a-4; r5-hard › R5-46 | partial | Real mobile data: 212 |
| 233 | One tip on a quiet Today; OK rests it for 15 days | calm-tip › T-1 to T-3; s13a-helpers | auto | |
| 234 | The six tasks | – | manual | The neighbours: `docs/plans/redesign/TRY-IT.md` |

## R5a · The complete test (30 and 31 Dec 2026)
Every feature and every promised line with its test: `docs/plans/redesign/TEST-MAP.md`. The eight journeys: `journey-*.spec.ts`; the hard conditions: `r5-hard.spec.ts`.

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 235 | The app opened again the next morning shows today; the register is today's | r5-hard › R5-32 (@critical); `scripts/probes/new-year/` | partial | A real phone that slept a night: 235 |
| 236 | An open copy of the app can still save after a release | unit action-key; `scripts/probes/old-copy/` (by hand, two builds) | partial | A real release: 236 |
| 237 | The day with 200% browser text, 320 px, Hindi, Bigger text, reduced motion | r5-hard › R5-20 | partial | 200% on a real Android: 237 |
| 238 | The network goes at Save: words stay, one row | r5-hard › R5-22, R5-31 | partial | A real dead spot: 238 |
| 239 | "Next" stays under the finger when "Later" goes | r4a-setup › R5-1; r5-hard › R5-46; `scripts/probes/lost-tap.mjs` | partial | A real thumb: 239 |
| 240 | The preview's sign-in and fresh start | – | manual | Only Aditya can sign in there |

## R5b · The safety net (31 Dec 2026)
Addresses, one list with where each lands: `docs/OLD-ADDRESSES.md`. By hand, not in GitHub: `scripts/probes/links/` (every link and who sees what, with each switch), `scripts/probes/new-year/night.probe.ts` (over midnight), `scripts/probes/old-copy/` (a release while a screen is open).

| Step | What it checks | Covered by | Status | Manual part / why |
|---|---|---|---|---|
| 241 | A tapped alert opens the right side of the app for someone who is a parent and a host | r5b-alerts › R5b-3 to R5b-5; unit push/open | partial | A real alert on a locked phone: 241 |
| 242 | "Run something from home?" below the last listing, full width, above "Need help?" | r5b-home › R5b-1 | partial | Whether it looks right: 242 |
| – | 123 old addresses, alert links, printed codes and WhatsApp links land where the list says; 10 more with their switch On and Off | r5b-addresses › R5b-2 | auto | |
| – | Report a page, tiffin notice, away dates and "What are you looking for?" keep their words without a network | r5b-forms › R5b-6, R5b-7 | auto | |
| – | Long amounts and names on My page and in new orders | r5b-look › R5b-8 | auto | |
| – | An answered trial request keeps its answer after the phone's Back | r5b-back › R5b-9 | auto | |
| – | Legal pages, consent sentences and the food declaration, word for word, both languages | unit legal, child-versions, declaration | auto | |
| – | Forms left open overnight offer the new day | unit DateField, PickChips; the night probe | partial | A phone that slept: 235 |
| – | "food", "khana", "dinner" find a kitchen; "for" and "ka" find nothing | unit discovery | auto | |
| – | Cancel in the sign-up never deletes an account that agreed once | unit never-agreed | auto | |
