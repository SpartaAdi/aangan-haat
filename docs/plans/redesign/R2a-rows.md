# R2a · Every row of today's Today, Your page and More, and where it goes

Written before building (25 Dec 2026), from the app's code on `main` (`5435faa`). It is the check list for the finished screens.
Fees and Message keep working exactly as today until R2b; only their doors change. "Same" = same words and behaviour.

## Today · a host with classes
| Today's row or button | New place |
|---|---|
| Host / Resident pill, हिं A+ | Same, at the top |
| "Namaste, Priya", the date | One line at the top |
| Trial requests (1) | Today › Waiting for you, right below the three big actions (Aditya's answer 1) |
| After a trial: Enrol / Not this time | Today › Waiting for you |
| **Mark attendance** (first big action) | Button on the Next-up card; also on each later class |
| **Fees** (second) | Tile, with the number not paid. Opens today's Fees |
| **Message** (third) | Tile. Opens today's Message |
| From parents: late, absent, on leave; "Seen" for the parent | On the class it belongs to. Leave on the coming 7 days: Next days |
| Today's classes: time, name, page, "Time changed today", "Extra class", "2nd class · Chosen students", Cancelled, No students today, Not marked, 3 of 12 marked, Marked | Next up, then Later today, each with its own Mark button |
| Mark another day or batch | Under today's classes; also "Other day" on Mark attendance |
| No class today: Extra class today · Add Thursday every week instead · Mark another day | Same three, on the first card |
| No batch yet: Add a batch | First card: "Add your first batch" |
| Your classes: Students · Edit · Extra class, next class date, See all | Students tab: one chip per batch, with the next class, Edit, Extra class, Change time. From Today: tap the class |
| Prompts: phone alert, home screen, "Want more tools?" | Same place, one question per visit |
| Need help? | Same |

## Today · food
| Today's row or button | New place |
|---|---|
| "Your food page isn't live yet" | Same, on Today |
| **Log orders**, with the number of orders today | First card "To make", with **Add order**. The list itself: Orders tab |
| **Payments**, with the number not paid | Tile. Opens today's Payments |
| **Message** (today's menu) | Tile. Opens today's menu message |
| To make today: items, tiffins, how many are off | First card |
| Open today's orders | Orders tab; today's orders are on Today too, each with Collected |
| Need help? | Same |

## Today · services, or things made at home
| Today's row or button | New place |
|---|---|
| "Your page isn't live yet" | Same, on Today |
| **Log jobs / Log orders**, with today's number | First card, with **Add job** / **Add order**. The list itself: Jobs / Orders tab |
| **Payments**, with the number not paid | Tile. Opens today's Payments |
| **Share my page** | Tile |
| Today's and the next 5 | Same, on Today |
| Need help? | Same |

## Your page → **My page**
| Today's row or button | New place |
|---|---|
| You're on {page} · Switch page | Chips at the top, one per page |
| Reopened · Paused · Paused for a report · Taken down · Closed · No page can be published | Same words, as the first card |
| Page tower differs from the confirmed flat: Use B2 / clubhouse | Same |
| Your page is live · See your page | First card |
| Share on WhatsApp · Copy link · the address | First card |
| Opens in 7 days: poster QR, shared links, "only you see this" | First card: the total. The two sources one tap below |
| Draft: check list, Publish, Delete this draft | Same, as the first card |
| Batches and students | Tab **Students**; a row "Batches, times and fees" stays here |
| How it's going | "This month" |
| Ratings (admin switch Off today) | This month, only while On |
| Photos · About you · When you work · Host states · Free first class | What neighbours see |
| Food: menu · FSSAI number · festive menu · tiffin roster | Menu, and What neighbours see. Tiffin list also on Orders |
| Service or made: items · Away | Items, and the first card's Away row |
| Your events (admin switch Off today) | Same row, only while On |
| How your card looks | Same |
| Poster and QR (tool) | Page settings › Share, while the tool is On |
| Hide my page · Close this page · Your pages | Page settings |
| See ideas and start | More › Learn for hosts (not on a live page any more, part 19c) |
| Need help? · More | More tab |
| Switch to resident view | Pill at the top |
| Face ID offer | In the one-question queue, as today |

## More
| Today's row or button | New place |
|---|---|
| Your page's name and state · Your pages · start another page | My page tab: chips and Page settings; "Start another page" also stays on More |
| How it's going | My page › This month (one home instead of two) |
| Tips for your page | More › Learn for hosts |
| Ratings (Off today) | My page › This month |
| Poster | My page › Page settings, and More tools |
| Offers to families · Families list (Off today) | Same rows, only while On |
| Events (Off today) | Same row, only while On |
| Ask for the clubhouse | Own row on More |
| More tools | "Extra tools" (the switches inside stay as today until R4b) |
| Edit my name · flat confirmed or not | You |
| Alerts, language, text size, Face ID | You |
| Download my data · What you agreed to · Delete my account | Help and your data |
| Terms · Privacy · Complaints · Host Agreement | Help and your data |
| Need help? · Admin (Aditya only) · Sign out | Help and your data |

## Old addresses
`/host/batches` → `/host/students` · `/host/today/add` → `/host/today/extra`. All other addresses stay.

## Checked after building (25 Dec 2026)
All words, buttons and links of the old host screens (`5435faa`) were compared by script with the new code, then walked in the running app. **Every fact, price, safety, privacy, consent and legal line is there.** What is not there any more:

| Line | Why |
|---|---|
| "Your classes", every batch a second time on Today, with "See all" and "Show fewer" | PLAN.md 19c: the Students tab holds the batches |
| What a batch is, and how to add students (two tips) | 19c: the button says what comes next |
| "Tap again for present" on Mark attendance | 19c: the line above the names says it |
| "Active" and "Parent confirmed" on every row | 19c: only the exception shows. Both facts are on the student's sheet |
| "Want to start something new?" on a live page | 19c: More → Learn for hosts |
| "Your batches run on other days" | Said better: the next class with its day |
| "All present", "Change date", "Today and coming up", "None today" | New words for the same button or fact: "Mark all 12 present", "Other day", the days themselves, a number |
| "12 of 14 seats taken · **2 seats left**" | The first half says it; the page for neighbours still says how many are left |

Still there on purpose until R2b: "Only you see the discount", saving an extra class and telling parents as two steps.
