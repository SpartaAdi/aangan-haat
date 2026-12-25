# R2b · Every row of today's Fees, Payments and student sheet, and where it goes

Listed from the app's code on `main` (`bdafe91`), 25 Dec 2026. It is the check list for the finished screens.
**Part 1:** Fees, Payments, the student sheet, the fee lines on Today, and the small items. **Part 2** (from `42f2070`, the last three tables): Message, Change time and Extra class.
"Same" = same words and behaviour.

## Fees (a host with classes)
| Today's row, button or line | New place |
|---|---|
| Title "Fees", Back | "Fees"; "Fees and payments" for a host with classes and food or jobs, with "9 not paid yet" right under it |
| Switch "Class fees · Food payments" (R2a) | Gone. One list, one chip per page; "All" first |
| Month with ‹ and ›; › greyed on this month | Same |
| Collected ₹0 · Not paid yet ₹4,350 | One line under the month: "₹0 received · ₹4,350 to come", with a bar |
| Several class pages: a heading per page | A chip per page; with "All", each page's own group "Kathak · not paid yet 9" |
| Group "Parents say they paid, please check", first | Same place, "Parents say they paid". "Check your UPI app or cash first." stands above the rows |
| Group "Not paid yet" | Same, with **Remind all 9** above the list |
| Group "Paid" | Closed line at the end, "Paid · 12"; one tap opens it |
| Group "No fee this month", rows with ₹0 and the usual fee | Same |
| Row: child, parent, batch, lower fee and its reason, classes × fee, paused dates, amount, chip | Same facts. An open fee has the button **Mark paid** instead of the chip "Not paid" |
| "Student ···1234" when nobody typed a name; a parent's name before they join; removed student | Same |
| Row › "Yes, got ₹1,500 by UPI" · "Paid ₹1,500 by UPI" · "Paid in cash" | In the row itself: **Mark paid** (or **Yes, received**) turns into **UPI · Cash** |
| Row › Paid another way · No fee this month · Pause for some days | Tap the name: the student card has them under the fee |
| Row › Mark as not paid | Undo for 6 seconds; later Paid → the name → Mark as not paid |
| Row › Send reminder on WhatsApp | Tap the name: Remind on WhatsApp, with **Copy** beside it. Or Remind all |
| "The parent says they've paid. Check your UPI app or cash, then confirm." | Same words on the student card |
| The reminder's words: parent, child, batch, month, amount, UPI ID, host's name | Same words. The UPI ID is always that page's own |
| UPI card at the top: ID, Change, Copy, Test: pay ₹1 to yourself | One line per page at the end: "Your UPI ID: priya@okicici · Test, copy or change". No ID yet: a small card "Add your UPI ID" |
| UPI ID: hint, "Use the same as {page}", wrong ID, saved, removed | Same, in the sheet |
| "{child} is away 9 days. Pause the fee?" | Same place, above the list |
| No fees this month + how to add students | Same, with a button to Students |
| Download this month (Excel) · "Has parents' phone numbers. Keep it private." | Same, at the end |
| "Couldn't save. Check your internet and try again." | Same |
| (new) Earlier months that nobody marked paid | "Earlier months · not paid yet", under this month (Aditya's answer 2) |

## Payments (food, services, things made at home)
The old addresses `/host/food/payments` and `/host/catalog/payments` open Fees with that page's chip chosen.
| Today's row, button or line | New place |
|---|---|
| Title "Payments" | "Payments" for a host without classes; else in "Fees and payments" |
| "Orders / Jobs not marked paid, last 30 days" | "The last 30 days" above that page's group |
| Row: name, tower, date, items, amount | Same |
| UPI · Cash · Other on each row | **Mark paid** → UPI · Cash. "Paid another way" behind the name |
| Ask on WhatsApp, with page, date, amount and UPI ID | Behind the name, with **Copy** beside it. Same words |
| Tiffin dues, "One row per subscriber per month, at the plan's price." | "Tiffin payments", same line |
| Tiffin months of this month and the last | Same. A month marked paid stays under **Paid** |
| Nothing unpaid in the last 30 days, and what to do | Same, with a button to Orders or Jobs |
| "“Paid” is your own record. Aangan never handles money." | Same, at the end |
| Your UPI ID card | One line per page at the end, as for Fees |
| Orders Excel (on Orders) | Also here, one per page. **Tiffin payments are in it now** |

## The student sheet → the student card
Opens from a name on Students, in a batch, and on Fees.
| Today's row, button or line | New place |
|---|---|
| Name, parent, phone number | Name on top; parent and number in the card's "parent" part |
| (new) Batch, age group, "Comes only on Mon", joined on / left on, Trial | Under the name |
| "This isn't us" from the parent | Same words, right under the name |
| (new) This month's fee, Mark paid, Remind + Copy, Paid another way, No fee this month, Pause | First box |
| (new) Other unpaid months of this child | "Also not paid yet", each with its own button |
| (new) This month: 6 of 8 classes, with ticks | Second box. "Make-ups this month: 1" stands there |
| Status Trial · Active · Left | "Make Active" on a trial's card; "Left the class" and "Back in the class" are rows on the card, with Undo. Trial and Active also behind **Edit** |
| Joining date, "Changes what's marked and paid …", limit of 60 days, "Attendance is already marked on …" | Edit |
| Days this student comes, "Applies from today. Past attendance doesn't change.", pick at least one | Edit |
| Discount: %, ₹ off, reason, other reason, new fee | Edit (and a button "Discount" at the fee). Only while the tool is On, as today |
| **"Only you see this for now."** | **Gone on purpose** (19c): the parent sees the lower fee and its reason |
| "Ask the parent to confirm" · join link: explanation, state, language, WhatsApp, Copy, Stop this link | The card's parent part, same words. For a grown-up student the first line is gone: there is no parent to ask |
| "The parent has joined and confirmed." | Same place |
| (new) WhatsApp the parent | Same place, once the parent has joined |
| Names, age group | Edit |
| Remove from list, with its question | Last row of the card, same question |
| Save changes, Discard changes?, day over capacity | Edit, same behaviour: after Save or Discard you are back on the list |
| (new) **Move to another batch** | A row on the card (Aditya's answer 1) |

## Today
| Today's row, button or line | New place |
|---|---|
| Waiting for you › "2 parents say they paid", opens Fees | The names themselves, up to 3, each with **Yes, received** → UPI · Cash, and "Check your UPI app or cash first". More than 3: a line that opens Fees |
| Tile Fees with the number not paid | Same |

## Small items
| Today | Now |
|---|---|
| Absent child: WhatsApp the parent | Same, with **Copy** beside it (C.3) |
| Add order / Add job came back empty after an error | Every typed word stays; the problem stands above Save. Nothing typed stands in the address |
| Child's first name (optional) | New line under the box: "Leave the name blank. The parent fills it in when they join." (A.8) |

## "Only you see …": every such line, checked against the database rules (25 Dec 2026)
| Line | True? |
|---|---|
| "Only you see this for now." at the discount | **No.** Removed in both languages |
| "Only you see these numbers." at the page openings | Yes. Only the host's own function returns them |
| "Only you see these." on This month, and on "See the whole month" | Yes |
| "Flat (optional, only you see it)" on an order and on a tiffin | Yes. The customer has no screen that shows it |
| "Only you see this list.", "Only you see these", "Only you see this" (ratings, offers to families, milestones) | Yes: the row rules give them to that host only |
| "Only you and the child's parent see it." (events) and "Only you and {host} see this." (levels) | Yes |
| "Draft · only you can see it" | Yes |

# Part 2 · Message, Change time, Extra class
Listed from the app's code on `main` (`42f2070`), 25 Dec 2026, before anything was built.

## Message
| Today's row, button or line | New place |
|---|---|
| Title "Message", Back to Today | Same |
| Buttons on top for a host with more than one page: "Parents · Today's menu · Share" | Same |
| Step 1 "What's it about?": five big tiles | One row of chips on the same screen: **Write my own · No class · New time · Extra class · Holiday** |
| "Which class?" with a button per batch | "To", one row, the next batch already chosen |
| "Pick the class first." | Gone: a batch is always chosen |
| "All my classes" (only at Holiday) | In the same row, for own words and for Holiday |
| "Every parent in all your classes." | Same line, with the page's name |
| Class cancelled → its own screen → date → save → Message → Send | **No class**: day, ready message, one button, on this screen |
| Time changed, Extra class → their own screens | Same screens, with the batch already chosen |
| Holiday: From, To, "3 class days off", "Seats and fees don't change. Days someone is already marked for stay as they are." | Same, with the ready message under it and one button |
| Holiday limits: order, past, 30 days long, 60 days ahead | Same |
| "2 extra classes on those days are removed too. Undoing the holiday won't bring them back." | After saving, on the "sent" screen |
| "1 person has a free trial in this class / during this holiday. Aangan shows them the change…" | Same, on the "sent" screen |
| "Who gets it?" Whole class · Some · One, with names and "On Aangan / WhatsApp" | Same, for own words. The other kinds always go to the whole batch, or to the students a class was for |
| "Pick who gets it." | Same |
| Text box, "Write your message. Parents see it exactly like this.", letters left of 500, too long | Same |
| Ready texts (cancelled, still on, new time, back to usual, on after all, holiday, extra, extra off) | Same words. "Change the words" opens the box |
| "3 on Aangan · 2 on WhatsApp" | Same words, right under the button |
| Send, Sending…, a second tap | "Send to 5 parents" / "Cancel class and tell 5 parents" / "Save holiday and tell 5 parents". A second tap or a lost connection never sends twice |
| 20 messages a day · nobody in this class · couldn't send | Same. The class is saved all the same, and WhatsApp and Copy stand there. Nobody in the class: "Saved. Nobody is in this class yet." with **Add students** |
| "Sent in the app to 3 parents" | The "sent" screen, its own address: it is still there when WhatsApp closed the app |
| "2 parents aren't on Aangan", one "Send on WhatsApp" each, "Opened" | Same. "Opened" comes from the database, so it is still there later |
| Share to WhatsApp · Copy message · couldn't copy | Same, side by side |
| Done | Same, to Today |
| "That WhatsApp link isn't available any more." | Same |
| No classes yet, how to add | "Add students first", with a button |
| "Get families through…" offer (switch Off today) | Same place, under the message |
| (new) ★8 Last time | Under the empty box |

## Change time
| Today's row, button or line | New place |
|---|---|
| Titles "Change time for one day" and "Cancel one day" | "Change time". Cancelling is **No class** in Message; the old address opens it |
| Batch name; "Only that date changes. Every other class stays at its usual time." | Same |
| (new) "Now: Tue, Thu · 5–6 PM" and **Only this day · Every week** | On top |
| Up to 6 day chips, "Another date (up to 60 days ahead)" | The next 3, the first already chosen; "Another day" opens the date box |
| "Usually 5–6 PM" | Same |
| New time From and To | Chips around the usual time; "Other time" opens From and To |
| Out of range · no class that day · ends before it starts · couldn't save | Same, and the first two now stand under the day at once, not only after saving |
| Save new time, then Message, then Send | **Save and tell 5 parents** |
| Picking the usual time takes the change back | Same, with "back at the usual time" to the parents |
| Coming up: other times, cancelled days, extra classes, second classes, each with Remove | Same list |
| After Remove: a link "Tell parents" | Remove shows the message first; the button takes it back and tells |
| "Someone is already marked for that day…" | Same |
| "Class cancelled. The 6–7 PM class is still on." | Same, on the "sent" screen, and in the message |
| Edit batch changes the time at once | Same, with "This changes this week too." |

## Extra class
| Today's row, button or line | New place |
|---|---|
| "Which batch?" as a first step | Chips on top, one already chosen |
| "Add Thursday every week instead", and its list of batches | Same |
| "Only on that day. The weekly days stay the same." | Same |
| Whole batch · Chosen students; "Tick who should come"; "Only their parents see this class." | Same, while Extra times is On |
| Today first, "Another day" opens the next 14 days | The next free day is already chosen, all days of 14 days in one row |
| "Or a later date", "Up to 23 Feb" | Same |
| "Sat, 26 Dec · 2nd class", "“2nd class” means…" | Same |
| No free day in the next 14 days | Same |
| Usual time; From and To | Same; on a day that has a class it starts right after it |
| Refusals: has this class already · 14 days (it is 60: the line is corrected) · ends before it starts · overlaps · 2 extra classes already · tick at least one | Same |
| Save extra class → "Extra class added. Tell the parents below, or skip." → Send | **Save and tell 5 parents.** Skipping is gone on purpose (19c) |
| (new) The message, before saving | "Parents get this" |

## Second look, 26 Dec 2026
Every sentence of the old screens was compared by script with the new ones (`messages/en.json` at `42f2070` and now, and where each one is used), then the old screens were read once more.

**Missing lines: none.** No line about privacy, consent, safety, food or money stood on these screens or changed. Gone because a step is gone:
| Line | Why |
|---|---|
| "What's it about?", "Which class?", "Who gets it?" as headings of steps | One screen: "To", "What do you want to say?", "Send to" |
| "Pick the class first.", "Pick a date first." | A batch and a day are always chosen. "Pick the day first." stands where "Another day" is still empty |
| "Extra class added for {date}. Tell the parents below, or skip." | Saving tells them (19c) |
| "Next you can tell parents." after "Only that date is off. Seats and fees don't change." | The same button does it |
| "The class is back on", "Extra class removed", "Class cancelled for that day", each with a link "Tell parents" | The "sent" screen says it with the date, and the message has gone |
| "Any day in the next 14 days." | All 14 days stand in the row |
| "Pick a day from today up to 14 days ahead." | It was wrong since S10d; now "up to 60 days ahead" |

**Found by the second look and put back:** the offer "Get families through…" hides once the host starts a message · "1 person has a free trial in this class" also when nobody has joined the class yet · a date more than 60 days ahead gets its own sentence, not the phone's.
