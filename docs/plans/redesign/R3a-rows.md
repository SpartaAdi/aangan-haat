# R3a · Every row of today's front door, and where it goes

Listed from the app's code on `main` (`f74d67f`), 26 Dec 2026. It is the check list for the finished screens.
**Part 1:** first open, set-up questions, Home, sign-in, name, consent. **Part 2** (from "The host's page" on) lists the
host's page and the trial sheet, written from the code of `44b7b88` before anything was changed.
"Same" = same words and behaviour. "Gone" = PLAN.md 19c or part 8 lists it as meant to go.

## First open
| Today's row, button or line | New place |
|---|---|
| Any first address → full screen "अपनी भाषा चुनें · Choose your language", then on | Gone. The address opens at once, in English. "हिंदी में देखें" stands on Home, on sign-in, and on the links a host sends (join, claim, tiffin, waitlist) |
| "हिंदी" · "English", "You can change this anytime from the top of the screen." | The button **हिं A+** at the top of every screen, as before |
| Shared page `/p/…`: the slim language bar | Part 2: the line "हिंदी में देखें", as on Home, and **हिं A+** at the top (see "The host's page") |
| Home for a first visitor → "Welcome": three cards, dots, "Get started", "Skip, just look around", "Already on Aangan? Sign in", Skip | Gone. Home opens. "Sign in" is at its top |
| "What brings you here?": "Find for my family" · "I run something from home" · "I do both" | Gone. Home is for the family; "Run something from home?" on Home, and Profile, open the host's set-up |
| "Which tower?" (A or B, then the number), why, Continue or "Skip this question" | On the name screen: "Your tower (optional)", with one short line why |
| "What are you looking for?" six choices | Gone. The chips and search on Home do it. Old answers stay in the account |
| "Kids' ages (optional)", "No kids / skip", "This only filters what you see…" | Gone (it filtered nothing). The age filter on Home does it. Old answers stay in the account |
| "Step 1 of 3", the bars, "Show me what's here" | Gone with the questions |
| `/language`, `/welcome`, `/onboarding`, `/onboarding/resident` | Open Home |
| `/onboarding/host`, also with `?s=`, `?both=1`, `?new=1`, `?idea=` | Same. Its first Back opens Home; Skip opens Home |
| Profile and Settings: "See the welcome screens again" | Gone with the cards |

## Home
| Today's row, button or line | New place |
|---|---|
| Top: "Sign in" (visitor) · the pill and the bell (signed in) · हिं A+ | Same |
| – | New, first visit only: "हिंदी में देखें" |
| "Your society's own haat" · "Namaste, Neha" | Same |
| Search, speak to search, recent searches with Clear | Same |
| "What neighbours are asking for", "3 or more from Tower B2" | Same |
| "Showing everything · B2 first", "Show everything" | Same |
| Chips: Learn & Play · Food · Services & Made at home; the kinds of class under Learn & Play | Same |
| Filters and "More filters", from 6 pages; Clear | Same |
| Card: name, host's first name, tower or clubhouse, ages, next class, stars, children from your tower, photo and "1/3", price with its unit, seats left, Save | Same |
| Card: the next class while a new weekly time waits | True now: this week's old time, and a line "From Mon, 28 Dec: Tue, Fri · 6–7 PM" |
| Own tower first, then clubhouse, then the rest | Same |
| "Trending this week · Dance" inside a chip | Hidden until 40 pages are live (19c) |
| – | New: "Run something from home? Make your page. Free." after the second card; not for a host. *(31 Dec 2026, R5b: below the last listing, full width)* |
| Nobody offers this here yet · Ask for it · Invite someone who runs one · Start one yourself: ideas and kits | Same |
| Neighbours are setting up their pages (no page at all) · the same three ways on | Same |
| One question per visit (Face ID or the home screen) · Need help? | Same |
| No internet, something went wrong | Same |

## Sign-in
| Today's row, button or line | New place |
|---|---|
| Back · हिं A+ | Same |
| What you were doing: "To book your trial class" and five more | Same, and "To save pages" is new |
| "Sign in" · "To join, save and order. It takes a minute." | Same |
| Host: "Sign in to save your page" · "Your draft is ready. Sign in once and it's saved to your account." | Same |
| "It's been a year since you last signed in on this phone…" | Same |
| "Google sign-in didn't finish…", "…isn't switched on yet…", with the code for support | Same |
| Face ID first when this phone used it, else last; hidden when switched off | Same |
| "Continue with Google", first | Under the mobile box. First again on a phone that signed in with Google before |
| "Continue with mobile number" → a second screen with the box | The box itself: Mobile number, +91, "Send code by SMS" |
| "We only use it to sign you in and so hosts can reach you on WhatsApp." · reCAPTCHA line | Same, under the button |
| "Continue with email" → its own screen | Same |
| "No passwords. We send a 6-digit code instead." | Same |
| Code: "We sent a code to +91 …", Change number, six boxes, filled from the SMS, wrong or old code, "Resend in 30 s", "Send a new code" | Same, on the same screen; Google and email step aside |
| Code can't be sent: Google and email in its place, the code for support | Same |
| `/signin/phone` | Opens the sign-in screen, with what it carried (`?as=host`, `?next=…`) |

## Name, tower and ticks: one screen
| Today's row, button or line | New place |
|---|---|
| Cancel (deletes the half-made account when nothing was agreed) | Same |
| "What should neighbours call you?" · "Hosts and neighbours see this name." | Same words, on the one screen |
| First name · Last name, filled from Google when it is known | Same |
| "Please add your first name." · "Just your name, please: no flat or phone number." | Same, at the box |
| "Public pages show your name and tower — never your flat number." | Same |
| – | New: "Your tower (optional)" with one short line why |
| "Continue" | Gone: one button for the whole screen |
| "Before you start" · "Two things are needed, one is up to you." | Same |
| हिंदी में पढ़ें · Read in English | Same; what was typed and ticked stays |
| "I am 18 or older", its text, "…please ask a parent or guardian to sign in instead." | Same, word for word, unticked, first |
| "I accept the Terms of Use and Privacy Notice", its text and both links, "Please accept …" | Same, word for word, unticked, second |
| "Send me alerts about my classes and orders · optional", its text, On/Off | Same, word for word, off, third |
| "We note the date and time of each choice and which wording you saw." | Same |
| "Questions or a complaint? Complaints & contact" | Same |
| "Agree and continue" · "You can turn alerts on or off anytime in Profile." | Same |
| Someone with a name but no ticks yet | The ticks alone, as today (`/signin/consent`) |
| Someone who agreed but has no name | The name alone, as today; never asked to tick again |
| "We've updated our terms" (older wording) | Same |
| Host: why the mobile is needed, `/signin/mobile`; residents may skip | Same |
| "Saving your answers…", Try again | Same |
| Profile › Edit name | Same |

# Part 2 · The host's page and the trial sheet

Listed from the app's code on `main` (`44b7b88`), 26 Dec 2026, before the first change.

## The host's page `/p/<code>/<name>`: top and facts
| Today's row, button or line | New place |
|---|---|
| First visit: the bar "अपनी भाषा चुनें · Choose your language" with two buttons | "हिंदी में देखें", one line as on Home (works without the page's code); **हिं A+** at the top |
| ← when signed in (Today, the set-up or Home); ← to My page from "See your page"; none for a visitor | Same. A visitor sees "Aangan Haat" there, so the page has a sender |
| Photos at 45% of the screen, swipe, "1 / 4" | A band of about a fifth of the screen, swipe, "1 / 4"; a tap opens them full size |
| "No photo yet" (no empty picture box) | Same |
| iPhone Safari: "Have Aangan on your Home Screen? Open it there, links open in Safari." with ✕ | Same words, lower down: under the batches or the menu, so the facts stay on the first screen |
| Kind with its sign and colour ("Dance") | Same |
| Name · Save · Saved | Same; a long name is set smaller |
| "4.6 ★ from 12 parents" | Same |
| "by Meera" · "Tower B2 · Tulip Violet" or "Clubhouse · Tulip Violet" | One line: "by Meera · Tower B2 · Tulip Violet" |
| "On Aangan since Sep 2026 · 104 classes held" · "Society permission on file" · "FSSAI reg. no. on file" | Same, right under the name |
| When (pages without batches) | Same words |
| For: "Ages 5–7 · Ages 8–10", "Adults", "Everyone" | Same words; on each batch line too |

## The host's page: what is offered
| Today's row, button or line | New place |
|---|---|
| Batches: name · days, time · ages · fee with "per month", "per class", "one-time", or "Free" · "3 seats left", "Full" | Same facts, one row each instead of a card. More than four: three, then "3 more batches" |
| "From Mon, 28 Dec" for a new weekly time | Same |
| "Join the waitlist" on a full batch | Same |
| Coming up: kind, name, when, where, price or Free, seats left or Full | Same |
| Food: "FSSAI reg. no. on file" with the number · Menu · Follow, and that nobody sees who follows | Same |
| Special menu: name, "order by …", "Orders closed" | Same |
| Item: name, price, unit, its special menu, green or yellow mark | Same, and the mark's meaning in words: "Veg", "Contains egg" |
| "Allergens: Milk, Wheat (gluten)" · "No listed allergens" | "Host states: contains milk, wheat (gluten)" · "Host states: none of the 8 allergens listed below", and one line under the menu that names the eight (19a, lawyer row 78) |
| "Made fresh" or "Keeps: 3 days" · "8 left" · "Sold out" · "Menu coming soon" | Same |
| Services and made at home: Away until a date · "At her place, Tower B2", "Comes to you" · photo, name, price, unit, note · "3 in stock", "Sold out", "Ready in 5 days" · "Ask … on WhatsApp for what's on offer." | Same |
| About | Same |
| Host states: one line per fact, Yes and No | Same |
| Recommend (parents of this class) | Same |

## The host's page: foot and the bar at the bottom
| Today's row, button or line | New place |
|---|---|
| Share on WhatsApp · Copy link · Share · the address | Same, smaller: WhatsApp with the phone's own Share beside it as a sign; the address and Copy link on one line under it |
| "See what's on in Tulip Violet" | Same |
| Terms · Privacy · Complaints · Host Agreement · Report this page (not on the host's own preview) | Same |
| "Book free trial · Thu 4:30 PM" | "Book free trial" with the date under it: "Mon, 28 Dec · 5 PM" |
| Under it, signed in only: "Or WhatsApp Meera" | Beside it for everybody: the sign and the word "WhatsApp". A visitor signs in first |
| "Free trial · no payment now" | Same, and for a visitor also "Only neighbours who sign in can see the host's number." |
| No trial: "WhatsApp Meera" or "Sign in to message Meera" · "Ask on WhatsApp" (events) | Same |
| A visitor on a page without a trial read "Free. Only neighbours who sign in can see the host's number.", also where the class costs money | With a price: "You pay the host directly. Only neighbours who sign in can see the host's number." (19a) · without a price: as before |
| Food: "Order on WhatsApp" · "Custom order" · "Sign in to order" · "You order on WhatsApp. Pay Meera directly." | Same |
| Services, made at home: "Request/Order on WhatsApp" · "Sign in to …" · "Away until 5 Jan", "Requests open again after that date." · "Goes to Meera on WhatsApp. You pay Meera directly." | Same |
| Page paused · page gone (deleted, or taken down) | Same |
| Old or missing name part, `?s=qr`, `?s=wa`, `?from=host`, `?trial=1` | Same; `?trial=` now also survives a corrected name |

## The trial sheet
| Today's row, button or line | New place |
|---|---|
| Opens only after signing in. A visitor went to sign-in first and filled in the sheet afterwards | Opens at once, also for a visitor, who signs in after **Request trial**. Under the button: "Next, you sign in. Nothing is sent before that." |
| "Book a free first class" · "Meera will reply here. Nothing to pay." | Same |
| Which class? (more than one) · Which day? the next three class days with a free seat | Same; chosen already |
| Children of earlier trials and classes ("Pick your child, or add a name") · "Another child" | Same |
| "Child's first name" · "First name only. No surname." | Same |
| Age group, chosen already from the class | The class's own group is chosen when the class has only one; else the parent picks it |
| "This class is for 5–7 yrs. Book anyway?" | Same |
| Adult class: "For you" · "This class is for adults, so the trial is for you." | Same |
| The consent box with the child's and the host's name, "Privacy" | Same words, unticked, same place |
| No mobile yet: "Add your mobile number first" with its reason and button | Same reason; the sheet can be filled in first, and what was typed is still there afterwards |
| "Request trial" · "Sending…" · "Not sent. Check your internet and try again." · Retry | Same |
| The refusals: own page, not taking trials now, just filled up, already asked, three waiting, enough for today, said no lately, name, age group, tick, mobile, sign in, failed | Same |
| "Request sent" · "Meera will reply here. You'll see the answer in My activities." · "See My activities" | Same fact under "What happens now?" ("Meera answers in My activities. If it's yes, you see the flat there."), the alerts card above it, and what was sent: child, page, day, batch |
