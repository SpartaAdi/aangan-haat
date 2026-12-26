# R3a · Every row of today's front door, and where it goes

Listed from the app's code on `main` (`f74d67f`), 26 Dec 2026. It is the check list for the finished screens.
**Part 1 (below):** first open, set-up questions, Home, sign-in, name, consent. **Part 2** lists the host's page and the
trial sheet from the code of its own start, before it changes them.
"Same" = same words and behaviour. "Gone" = PLAN.md 19c or part 8 lists it as meant to go.

## First open
| Today's row, button or line | New place |
|---|---|
| Any first address → full screen "अपनी भाषा चुनें · Choose your language", then on | Gone. The address opens at once, in English. "हिंदी में देखें" stands on Home, on sign-in, and on the links a host sends (join, claim, tiffin, waitlist) |
| "हिंदी" · "English", "You can change this anytime from the top of the screen." | The button **हिं A+** at the top of every screen, as before |
| Shared page `/p/…`: the slim language bar | Same (part 2 looks at it) |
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
| – | New: "Run something from home? Make your page. Free." after the second card; not for a host |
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
