# F1 · Review of today's Aangan Haat

Fable, 1 Jan 2027. App as merged in R5b (PR #65, `1fd9c7a`), run on this machine with its own database and invented people.
Raw notes in the order I looked, and my verdict before I read the old plan: `FIRST-LOOK.md`. The design that answers this review: `PLAN.md`. Feature ideas: `FEATURES.md`.

## The five-minute page: ten things that matter most

**In three sentences.** Today's app is honest, careful and fast at its daily jobs, and it almost never breaks, even in Hindi with Bigger text on the smallest phone. It is also plain to the point of being anonymous: a neighbour never sees a picture, a face or a colour that tells dance from dal, and the very first thing most people meet says "No photo yet". The work it needs before launch is small and is at the front door, not in the engine room.

Worst first.

| # | What | Whom it hurts | Seen or believed |
|---|---|---|---|
| 1 | **The front door is the plainest room.** The picture WhatsApp shows for a host's link is text on cream. The page behind it starts with the grey words "No photo yet" and the header "Aangan Haat" in plain letters. Most neighbours arrive here, not on Home. ![](shots/share.jpg) ![](shots/page.jpg) | Every neighbour, every host who shares | Seen |
| 2 | **Home is controls, then look-alike boxes.** Three rows of controls before the first listing (about 450 px at normal size). In Hindi with Bigger text at 320 px **no listing is on the first screen**. Listings show no price and no time; one card has five lines, the rest two. ![](shots/home-hindi-big.jpg) | Older residents most | Measured |
| 3 | **A guest must make an account to send a WhatsApp message.** Food and service pages say "Sign in to order" although the order happens on WhatsApp. (Likely there to keep the host's phone number from strangers; I did not find the reason written down.) | Neighbours from a link; kitchens lose orders | Seen |
| 4 | **Long lists have no order.** Fees: 27 rows, each with its own "Mark paid", 3,450 px, not grouped. Students: every row says "parent hasn't joined" and "Not paid yet"; on launch day every row will. ![](shots/fees.jpg) | Hosts with more than one batch | Measured |
| 5 | **"Done" is too quiet.** After attendance: one thin green line, two black Undo bars over four names, no way back to Today. After Paid: the child leaves the list with a short line. | Hosts, every day | Seen, and the R5b doubts say the same |
| 6 | **After "Sent", the WhatsApp work begins.** "No class" is sent in the app to 9 parents, then 3 more need one "Send on WhatsApp" each. With 11 it is 11. The one-tap group share exists but comes second. | Hosts whose parents haven't joined (at launch: all) | Seen |
| 7 | **Set-up is a form before it is a reward.** 19 taps and 3 typed things, 7 Yes/No answers before "Next" wakes up (nothing says which is missing), a counter that says "of 8" then "of 7", a mobile number asked in the middle. The host sees her page only at the end, and then it waits for checking. | New hosts: the launch depends on them | Measured |
| 8 | **Names and chrome eat the first screen under Bigger text.** A long batch name takes six lines in the top bar; a page name breaks inside words ("Venkatalaks / hmi's"). Nothing breaks the layout; the thing to do slides below the fold. | Older residents, Hindi | Seen |
| 9 | **A host who is also a parent lives in two apps** joined by a small pill. Her child's class is one grey line on Today that can't be answered there. | Many hosts in a society of parents | Seen |
| 10 | **More is a drawer, and six switched-off features are still in the app.** A new host can't tell which of the rows she needs. Events, competitions, levels, ratings, families and offers are Off for everyone, yet they are built, tested and carried. | Hosts a little; the builder a lot | Seen; cost believed |

**What is already right, and should be left alone:** host Today · Mark attendance as "tap who is absent" with the parent's note already on it · "Mark paid" turning into UPI · Cash in place · the Message screen's one honest button ("Cancel class and tell 12 parents · 9 on Aangan · 3 on WhatsApp") · the parent's "Can't come?" sheet · the first sign-in screen · "Host states" Yes/No · "Paste a list" · "Regulars, as last time" · the logo · legal and help screens · the computer layout · four host tabs and three neighbour tabs.

**The size of the problem.** Nothing in this list is a broken feature. The six tasks of `TRY-IT.md` all work in 2 to 4 taps. Points 1, 2 and 3 can be repaired in one or two build runs without touching the structure.

## What I measured, what I saw, what I believe

**Measured (numbers from this session)**
- 143 screens photographed at 390 px with normal data, 141 in Hindi with Bigger text at 320 px with very full data, and the computer width (`scripts/ui-audit.mjs`). The script found no screen wider than the phone; 9 screens with small findings (2 small tap targets on Home and Search, 2 wide elements on Students, small print on the poster and two consent screens).
- Taps for the six tasks and for set-up, done by hand in a browser at 390 px (table in "The jobs" below).
- Heights: Fees 3,450 px (27 students) · Students 6,100 px (30 students, Hindi, Bigger text) · Families list 6,360 px · name-and-ticks screen 1,400 px (2,150 px in Hindi with Bigger text) · first listing on Home about 450 px down.
- Page sizes from `docs/STATE.md`, not re-measured: Home 161.0 KB of 161 allowed, Mark attendance 161.1, largest 167.1.

**Seen, not measured:** everything in the screen tables below, unless marked.

**Not seen in this session, and I say so:** a real alert on a real lock screen (no phone here; I read the alert texts on the Alerts screens) · the app installed from the home screen (I saw the icon file, not an install) · Face ID · a real SMS code · Safari on a real iPhone (WebKit on this machine only) · the six switched-off features as a real host would meet them (they are Off; I saw them with every tool forced on).

**Believed:** that the plain front door costs first visits · that quiet "done" states cost trust · that the six switched-off features cost more to carry than they will return in the first months. None of this can be known before neighbours use the app.

**Other apps.** I opened search excerpts only (1 Jan 2027): Google's "Expressive Design" research notes, Google's Next Billion Users writing, WhatsApp's cart help page, and the store pages of Indian tutor apps (TuitionPilot, FeeSathi, TutoTrack, Mathemission, ZeroSuite, Guru Bees). What I took from them: tutor apps sell "fee reminders on WhatsApp" first, which confirms the order of Today; none of them has a public page a parent would want to open. Everything else I say about other apps (WhatsApp Business catalogues, UPI apps' "paid" stamps, Swiggy's shelves) is from memory, not from this session.

## The jobs, by tapping (today's app, 390 px)

| Job | Taps | Works? | What spoils it |
|---|---|---|---|
| Mark attendance, one absent | 3 | Yes | Quiet end; Undo bars cover names; dashed circles look unfinished |
| A fee paid in cash | 3 | Yes | "Add your UPI ID" box in the middle of the list |
| No class on Monday, tell everyone | 4 | Yes | Then one WhatsApp tap per parent who hasn't joined |
| Parent: child absent today | 2 | Yes | A host-parent must first find the "Resident" pill |
| Free first class from a link | 3 | Yes | "No photo yet"; the consent box is cut by the sheet's edge |
| Find home-cooked food | 2 | Yes | No price or "order by" on the list; guest must sign in to order |
| Find one student | 2 | Yes | The find box is good; the list under it shouts |
| Set up a new class page | 19 + 3 typed | Yes | See point 7 |
| Add an order (kitchen) | about 6 | Yes | Collected and paid are marked on two screens |
| Share my page | 2 | Yes | What arrives in WhatsApp is the plain share picture |

## Every screen

Verdicts: **KEEP** (leave alone) · **IMPROVE** (same screen, better) · **REDESIGN** (new layout) · **MERGE** (join with another) · **REMOVE** (propose to take out; nothing goes without Aditya's yes).
Names in brackets are the picture names of `scripts/ui-audit.mjs`.

### A neighbour's first minutes

| Screen | For | Works | Wrong | Verdict |
|---|---|---|---|---|
| Share picture in WhatsApp | Make a neighbour tap | Honest facts | Text on cream; long names cut; nothing of the host's own | **REDESIGN** |
| Host's class page, guest (`public-page`, `class`) | Decide: is this for my child, when, how much, is there a seat | Batch price list is excellent; "Host states"; sticky button names day and time | "No photo yet" first; no colour or face; header is plain words | **REDESIGN** the top, **KEEP** the list |
| Food page (`food-page`) | See the menu, order | FSSAI chip, veg marks, allergen lines on every dish | "Sign in to order"; not appetising; no "order by" near the button | **IMPROVE** |
| Service and made-at-home pages (`service-page`, `made-page`) | Prices, ask | Clear price list | "Sign in to request on WhatsApp" | **IMPROVE** |
| Event pages (`event`, `event-guest`, `event-off`, `event-over`) | One event | Small, clear; "This event is over" is right | Off at launch | **KEEP** as built; see REMOVE list |
| Trial sheet (`trial-sheet`) | Ask for a free first class | Day, child, age pre-chosen: 3 taps | Four chip rows push the consent below the edge | **IMPROVE** |
| Request on WhatsApp sheets (`food-order-sheet`, `catalog-request-sheet`) | Build the WhatsApp message | Steppers, "Open WhatsApp", "Copy request" | Nothing | **KEEP** |
| Home, guest and first visit (`home-guest`, `home-first`) | See what the society offers | Bunting; honest list; search placeholder | Point 2 | **REDESIGN** |
| Home, signed in (`home`) | The same, plus my child today | The violet "today" card for a child | Card, a vague yellow strip, then all of Home's controls again | **IMPROVE** |
| Search, Filters (`search`, `filters`) | Narrow down | Works; "Show 12" count | 24 chips for about 10 pages | **MERGE** into Home; filters behind one button |
| Saved (`saved`) | Come back later | Works | A chip is enough (already decided) | **KEEP** |
| Waitlist, invite, claim, tiffin links (`join`, `join-first`, `claim`, `claim-first`, `tiffin-invite`, `tiffin-first`) | Land from a host's invite | Each says who invited you and what happens | Plain; same header problem as the page | **IMPROVE** with the new top |
| "This page isn't here" (`not-here`, `not-here-page`) | A wrong or closed link | One line, one button | Generic | **KEEP** |
| No internet (`offline`) | Say so | Clear | Generic | **KEEP** |
| Loading and "didn't open" screens | Wait, retry | Skeletons, no spinners | Seen only in passing | **KEEP** |

### Sign-in and first questions

| Screen | For | Works | Wrong | Verdict |
|---|---|---|---|---|
| Sign in (`signin`, `signin-first`, `signin-host`, `signin-email`, `signin-google`) | Get in without a password | Three clear ways; one of the best screens | Nothing | **KEEP** |
| Face ID offer (`signin-faceid`) | Faster next time | Clear | Not tried on a device | **KEEP** |
| Name, tower and ticks (`signin-name`, `signin-consent`) | Name, 18+, Terms | Wording fixed and plain | One 1,400 px wall; the alerts switch sits between legal ticks | **IMPROVE** the layout only: two short screens, same words |
| Language and text size sheet (`lang-sheet`) | English, Hindi, Bigger text | One button everywhere | Nothing | **KEEP** |

### Parent and neighbour, signed in

| Screen | For | Works | Wrong | Verdict |
|---|---|---|---|---|
| My classes (`activities`) | My children's classes | "Can't come?" is 2 taps | Repeats Home's card; a big consent box first | **IMPROVE**: one card per child, consent once |
| Class, parent view (`progress`, `attendance-tell`) | Fees, attendance, level for my child | Complete; "You told Meera you've paid" | Long | **KEEP** |
| Can't come? sheet | Tell the host | Three plain choices, optional reason | Nothing | **KEEP** |
| Updates (`updates`) | What happened | Plain list | Nothing | **KEEP** |
| Rate a class (`rate`, `profile-ratings`) | Give stars | Clear words per star | Off at launch | See REMOVE list |
| Profile (`profile`, `profile-name`, `profile-flat`, `profile-settings`) | Me | Honest and plain | Alerts are two levels deep | **IMPROVE**: alerts on the first level |
| Alerts (`profile-alerts`) | Phone alerts on or off | "Off unless you turn it on" | Depth only | **KEEP** |
| What you agreed to, my data, delete (`profile-consents`, `profile-data`, `profile-delete`) | Rights | Plain, serious | Nothing | **KEEP** |
| Help, legal, contact, report (`profile-help`, `profile-legal`, `contact`, `report`) | Get help, complain | Right tone | Nothing | **KEEP** |
| Privacy, Terms (`privacy`, `terms`, `terms-from-legal`) | The law | "In short" first | 29,000 px, as it must be | **KEEP** word for word |
| Ideas and kits (`ideas`, `idea`) | Would-be hosts | A small library | Hidden in Profile | **KEEP**; link it from "Run something from home?" |

### Class host

| Screen | For | Works | Wrong | Verdict |
|---|---|---|---|---|
| Today (`today`, `today-add`, `today-extra`) | What now? | The best screen in the app | Below the first card, five box styles; child line can't be answered | **KEEP**, tidy below the card |
| Mark attendance (`attendance`, `attendance-pick`, `attendance-list`) | Who is absent | Tap the absent; "Mark other 11 present" at the thumb | Dashed circles; Undo bars; quiet end; no reason for an absence | **IMPROVE** |
| Fees (`fees`) | Who paid | Month, bar, totals; UPI · Cash in place | Point 4; UPI box mid-list | **IMPROVE**: group by batch, "Remind all", paid folded away |
| Message (`message`, `message-no-class`, `message-holiday`, `host-message`) | Tell parents | One honest button; "Parents get this" | Opens on an empty box; WhatsApp work after | **IMPROVE**: open on the choices; group share first |
| Students (`batches`, `batch`) | Find a child, a batch | Find box; chip per batch | Every row warns; batch card has 7 action chips | **IMPROVE**: one line per group, three actions, rest under "More" |
| New, edit, add, time (`batch-new`, `batch-edit`, `batch-add`, `batch-time`, `extra-chosen`, `extra-whole`) | Set up a batch | Nearly every answer is one chip; "Paste a list" | Long but easy | **KEEP** |
| Trial requests (`host-trial`, `host-trials`) | Yes, another day, no | Clear | Nothing | **KEEP** |
| My page (`your-page`, `host-profile`, `host-when`, `host-bio`, `host-photos`, `host-states`, `host-publish`, `pages`) | What neighbours see | "Your page is live", Share | Editing is a list of forms, not the page itself | **IMPROVE** (M); **REDESIGN** as the page with pencils (L) |
| Poster and QR (`host-poster`) | Print for the board | The prettiest object in the app | Long how-to; "Create with AI" block | **IMPROVE**; replace the AI block (see FEATURES) |
| More (`host-more`) | Everything else | Short at launch settings | A second copy of Profile | **IMPROVE** |
| Extra tools (`host-more-tools`) | Turn tools on | One line per tool | "Turn on" pill on some rows, a switch on others; rows that point back to More | **IMPROVE**: always a switch |
| Host Agreement, tips, clubhouse (`host-agreement`, `host-tips`, `host-clubhouse`) | Rules, advice, a ready letter | Plain | Nothing | **KEEP** |
| Insights (`host-insights`) | This month | Honest counts | Dry | **KEEP** |
| Set-up (`onboarding-host`, `signin-host`) | Make a page | Screen 1 is friendly | Point 7 | **REDESIGN** the order, keep every legal item |
| Families, Offer text (`host-families`, `host-offers`) | Tags, offers per family | Finished | The Students list a second time; Off | See REMOVE list |
| Levels and badges, certificate (`host-levels`, `certificate`) | Progress | Finished; certificate is simple | Off | **KEEP** Off; certificate gets the new look |
| Ratings and milestones (`host-ratings`) | Stars | Finished | Off; weakest fit with "no ranking" | See REMOVE list |
| Events and competitions (`host-events`, `host-event`, `host-event-new`, `host-event-results`) | One-off events | Finished | Off; a second product | See REMOVE list |

### Kitchen, services, made at home

| Screen | For | Works | Wrong | Verdict |
|---|---|---|---|---|
| Today (`food-today`, `svc-today`, `made-today`) | What to make | "To make · 16 × …" is exactly right | Nothing | **KEEP** |
| Orders, Jobs (`food-orders`, `food-orders-new`, `svc-jobs`, `svc-jobs-new`, `made-jobs`) | Who ordered, handed over | One line per order; "Regulars, as last time" | Paid is on another screen | **MERGE** "collected" and "paid" on one row |
| Payments (`food-payments`, `svc-payments`, `made-payments`) | Who owes | Works | A second list of the same orders | **MERGE** into Orders |
| Menu, items, catalogue (`food-menu`, `food-menu-item`, `svc-catalog`, `svc-item`, `made-catalog`) | What I sell | Veg mark, allergens, keeps-for | Nothing | **KEEP** |
| FSSAI and declaration (`food-fssai`, `food-declaration`) | The law | Fixed words, plain | Nothing | **KEEP** word for word |
| Message, share, drop, away (`food-message`, `svc-share`, `food-drop`, `svc-away`) | Tell customers | Works | Nothing | **KEEP** |
| Your page (`food-your-page`, `svc-your-page`) | What neighbours see | As for classes | As for classes | **IMPROVE** |
| This month (`food-insights`, `svc-insights`) | Counts | Honest | Dry | **KEEP** |
| Tiffin list (`food-tiffin`, `food-tiffin-plan`) | Monthly customers | Finished | A second register; an extra tool | **KEEP** as an extra tool |

### Pieces that are not screens

| Piece | Works | Wrong | Verdict |
|---|---|---|---|
| Logo and install icon | Clear at every size, both scripts | Nothing | **KEEP** |
| Phone alert texts | First name, class, time only | Not seen on a lock screen | **KEEP** |
| Empty states | Icon, line, one button | All alike | **IMPROVE** lightly |
| Computer layout | Rail on the left, two columns | Uneven card heights on Home | **KEEP**; new look only |
| Colours and type | Calm, AA contrast | One violet and cream everywhere; category colours exist only as a 16 px icon | **IMPROVE**: see PLAN |
| Motion | Short, meaningful | "Done" has no moment | **IMPROVE** |
| Admin screens (`admin*`) | Work | Not reviewed in depth, as agreed | Inherit the look |

### Proposed to remove or keep Off (nothing goes without a yes)

These six are built, tested and Off for everyone. They are the "158 features" problem. My advice is in `FEATURES.md` (better list, B5): delete Ratings and "Recommend"; keep Events, Competitions, Levels, and Families with Offers in the code but out of the launch app and out of the merge-blocking tests.

## Where I changed my mind after reading the old plan

In `FIRST-LOOK.md`, last part. In short: "too much app" was overstated (my pictures had every tool forced on) · the category colours exist and were kept small on purpose · "No photo yet" replaced something worse · set-up was 21 screens before December and most of what is left is there for the law. Six of my findings match the R5b doubts without my having read them first, which makes them more likely to be real (8/10).
