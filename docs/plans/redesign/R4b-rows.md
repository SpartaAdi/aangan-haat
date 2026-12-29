# R4b · Every row of today's extra tools, offers, tips, poster, certificate and wide screen, and where it goes

Listed from the app's code on `main` (`65d9418`), 28 Dec 2026, before anything was changed. It is the check list for the
finished screens. "Same" = same words and behaviour. "Gone" = PLAN.md 19c or part 9 lists it as meant to go.
Rows marked **(Q1)** to **(Q5)** follow Aditya's answers of 28 Dec 2026 ("Go with the defaults"); they stand at the top of PLAN.md.
**Part 1** builds everything here except the sections marked **Part 2** (Q4).

## The way in
| Today's row, button or line | New place |
|---|---|
| More › "Extra tools", only for a host with a class page | Every host with a page has it: food gets Tiffin list, Special menu, Poster; services, made at home and events get Poster |
| Its line: "{n} on", or "Waitlist, poster and more" with none on | "{n} on" the same. With none on, the line names tools this host really has |
| More › Offer text, Families list, Your events, Ask for the clubhouse: each only while its two switches are On | Same |
| `/host/more/tools` without a class page: back to More | Opens for every host with a page; without a page, back to More as today |
| `/profile` and `/host/more` old addresses with `#advanced` | Same redirects as today |
| Set-up: "Extra tools come later: More › Extra tools." | Same |

## Extra tools, the screen
| Today's row, button or line | New place |
|---|---|
| Title "Extra tools", Back to More | Same |
| "Turn on only what you need. Off hides a tool; nothing is deleted." | "Free, like everything here. Turn on only what you need." once at the top. "Nothing is deleted" is said at the moment it matters: when a tool is turned off |
| "Advanced features", "Extra tools for busy classes…" (words kept in the files, on no screen) | Gone (part 9: never "advanced") |
| Every tool a switch, also when Off | Off: a small **Turn on** button. On: a switch, and the line says where the tool lives ("On the batch") |
| Turning on: only the switch moves | Turning on opens the tool's first step, and says "{tool} is on" with Undo |
| Turning off: only the switch moves | "Off. Nothing is deleted." with Undo |
| "Couldn't save. Try again." and the switch goes back | Same |
| **Scheduling**: "A second class in a day, chosen students only, a waitlist, or a pause in a fee." | Three tools: **Waitlist**, **Second class, or a few students**, **Pause a fee**. A host who has Scheduling On keeps all three On **(Q4 told him)** |
| **Discounts**: "Give a student a lower fee (sibling, early sign-up)." | "Sibling, early or your own reason" |
| **Per-class and one-time fees**: "Charge per class attended, or once, instead of monthly." | "For drop-ins and workshops" |
| **Poster and QR code**: "Print an A5 poster with a QR code to your page." | **Poster and QR**: "Print it for the notice board" |
| **Levels & badges**, **Families list & campaigns**, **Events**, each only while Aditya's own switch is On | Same rule, also in the data sent. "Families list & campaigns" → "Families and offers" (part 9) |
| Tools already used are On by themselves: a discount given, a fee that isn't monthly, a poster scanned | Same. New: tiffin plans → Tiffin list On; a special menu made → Special menu On; a food, service, made-at-home or event page that was live before this release → Poster On (19c) |

## Waitlist
| Today's row, button or line | New place |
|---|---|
| Batch on Students and its own screen: "Waitlist (3)", while Scheduling is On or somebody waits | Same line, while Waitlist is On or somebody waits. "New" until opened once |
| "In the order they joined. You choose who to offer." · "Nobody is waiting yet." · "Share the link with parents who ask. It works while the class is full." | Same |
| Each name, age or "for me", parent, "Joined {date}" · Offer seat, "This shows you their mobile number." · the ready WhatsApp message · "Seat offered {date}" · Add to the class · the class-is-full question · "They no longer have a mobile number" · "already left the waitlist" · Remove with its question | Same |
| "Share waitlist link", its WhatsApp text | Same |
| "Scheduling is off, so nobody new can join." | "Waitlist is off, so nobody new can join.", with the way to Extra tools |
| Neighbour's side: "Join the waitlist" on a full batch, `/waitlist/<batch>` with every answer, consent `child-2` word for word, place on My classes, leaving it | Same, not touched. It follows the Waitlist switch now |

## Second class, or a few students
| Today's row, button or line | New place |
|---|---|
| Extra class › "Who is it for?": Everyone, Some students, with the ticks | Same, while this tool is On. "New" beside it until seen once |
| Days that have the class already are offered as "2nd class", with the time right after | Same, while On |
| Off: days with the class aren't offered; a later date that has one can't be saved | Same, and picking such a day now asks: turn on "Second class"? |
| Students, Today, attendance, messages: every line of a second class that exists | Same, also after the tool is hidden |

## Pause a fee
| Today's row, button or line | New place |
|---|---|
| Student card › Fee: "Pause for some days", "Change the pause" (monthly, unpaid, not "I've paid") | Same, while On, or while a pause exists. "New" until opened once |
| `/host/fees/pause`: "Only the fee changes. The seat and attendance stay the same.", dates, "Filled in from the parent's leave note.", "Show the new fee", the sum, "{left} of {total} classes", Save, Remove, "Paused {dates}" | Same |
| Why it can't be paused: paid, no fee this month, parent says paid, only monthly, no fee, no class days, no class on those days, every class, wrong dates, couldn't save | Same, all ten |
| "Turn on Scheduling in Extra tools first." with the link | "Turn on Pause a fee in Extra tools first." with the link |
| A paused fee on the row, in the reminder, in the parent's Fees | Same, also after the tool is hidden: it is money |

## Discounts · Per-class and one-time fees
| Today's row, button or line | New place |
|---|---|
| Student card › Fee: the discount button; Edit: no discount, 5 to 50 %, ₹ off, five reasons and "Other" | Same, while On. "New" until opened once |
| A lower fee and its reason on the row, in the reminder, for the parent | Same, also after the tool is hidden |
| Batch › Fee: "How often?" monthly, per class, one time; stays for a batch that isn't monthly | Same. "New" until opened once |
| Per class: classes × price; one time; Free | Same |

## Food: Tiffin list
| Today's row, button or line | New place |
|---|---|
| My page row "Tiffin list": "Plans, subscribers, skips" | Gone from My page: the tool lives in Orders (part 12). |
| Orders: the link "Tiffin list" under the orders | Same, while On. "New" until opened once |
| Orders and Today: "Tiffin · {plan}", "{n} off (skips or pauses)"; Payments: tiffin dues by month, UPI, Cash, Other; Excel's tiffin sheets | Same, always, also when the tool is hidden: they are orders to cook and money |
| `/host/food/tiffin`: what it is ("It's a notice, never an order."), plans, "Add a plan", subscribers with tower and flat (only you see it), invite link (works once, 30 days), last tiffin date, skips and pauses, cancel a notice, all six errors | Same |
| The neighbour's side `/tiffin/<token>`, "Your tiffin", skip, pause | Same, not touched |

## Food: Special menu
| Today's row, button or line | New place |
|---|---|
| My page row "Special menu": "Christmas, Diwali, weekend specials", on a live page | Same row, while the tool is On. "New" until opened once |
| `/host/food/drop`: the intro, name, order by date and time, ends on, items, "Picked items stay hidden until you publish.", Save, Publish and tell followers, End it now, draft / on your page / closed, all six errors, "Tell followers" once a day | Same |
| A published special menu on the page and at neighbours | Same, also after the tool is hidden, until it ends |

## Poster and QR
| Today's row, button or line | New place |
|---|---|
| My page › "Poster and QR code", live page. Always there for food, services, made at home and events | A tool (19c). **On for every page that has it today** |
| `/host/poster`: what it is, "never your flat", preview warning, language, the poster (brand, society, kind, name, tower or clubhouse, QR, "Scan to see the page", "Photos, timings and a WhatsApp button are on the page.", the address to type), Save or share the PDF, how to print on iPhone, Android and paper, "Create with AI" with three texts and Copy, QR as PNG and SVG, "Your page isn't live yet" | Same in part 1. **Part 2, built 29 Dec 2026:** the approved look, every line kept, checked in the running app in English and Hindi. "Preview — don't print" stands beside the code instead of over the name |

## Offers
| Today's row, button or line | New place |
|---|---|
| Batch, and Trial requests after "class is full": "{batch} is full. Keep a waitlist?" "Turns on Scheduling in Extra tools." Turn on · Not now | Same question, with the plan's sentence; Turn on · Not now · **Don't remind me** |
| Fees: "{child} is away {n} days. Pause the fee?" Turn on, or "See the new fee" while the tool is On · Not now | Same, and Don't remind me while it is an offer to turn something on. With the tool On it isn't an offer of a tool: it stays as today |
| Batch: "Track each student's level?" · Message: "See all your families in one place?", each only while Aditya's switch is On | Same rule, same three answers |
| "Not now": a class rests 30 days, then for good; a leave note for good; levels and families in their own table | One memory for each tool: 15 days, 30 days, then never. A leave note that was answered stays answered |
| Today: "You're using Aangan a lot. Want more tools?" See tools · No thanks | Gone: the reminder with a reason takes its place |
| — | New at the moment of need: two children with the same parent → Discounts · a day that has the class → Second class · "0" typed as the fee → Per-class fees · the same person on 5 days in two weeks → Tiffin list · 14 days before a festival → Special menu · 3 openings from her WhatsApp links → Poster **(Q5)** |
| One offer on a screen, never on Today or Mark attendance | One question in a visit, whatever the kind (part 12) |

## Tips
| Today's row, button or line | New place |
|---|---|
| More › "Learn for hosts": the intro, every published tip, "nothing yet" with its button, ideas | Same |
| A tip on This month and on My page's month | Same |
| — (part 12, place 5: a tip on a quiet Today, one in 15 days) | **Part 2, built 29 Dec 2026:** a card at the end of a quiet Today: "A tip", its title and words, OK, See all tips. No line of today is involved |

## Certificate, **Part 2**
| Today's row, button or line | New place |
|---|---|
| "Certificate", first name, "Took part in" or 1st, 2nd, 3rd place in, the event, the date, "Recorded by {host}, {page}", the society, Save certificate, "Kept for 90 days after the event", "couldn't make the picture", "not here" for everybody but the parent who entered the child | **Built 29 Dec 2026:** same words, same rule, in the approved look: no surname, age, tower, flat, photo, seal |

## Wide screens, **Part 2**
| Today | New place |
|---|---|
| Every screen is one column, at most 512 px wide, with the bar at the bottom, on any width | Above 1024 px: the same tabs in a rail on the left; Today in two columns, Students with the open student beside the list, Fees as a table, Home in three columns. Below it: exactly as now. **Built 29 Dec 2026** |

**Added when the rows were compared with the running app (part 2):**
| Today | New place |
|---|---|
| Sheets come up from the bottom edge, on any width | From 1024 px a window in the middle with a ✕, the same content and buttons. Below it: exactly as now |
| The bar of Save, Mark, Add stands above the tabs | From 1024 px at the bottom edge, beside the rail, as wide as the page |
| Fees: a row with name, sum, what for, buttons | From 1024 px the same row in columns, with the heads Name · Amount · What for |
| The student card in a sheet, opened with a tap or `?s=` | From 1024 px beside the list. Escape or ✕ closes it. Same content, same questions to the server |
| Printing any host screen printed the bar at the bottom too | No tabs on paper, on any width |
| Set-up: "Sending photo 1 of 2…" goes away when the photos have arrived | It stays as "2 photos sent", so that nothing below jumps under the finger |
