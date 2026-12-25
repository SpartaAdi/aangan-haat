# R2b · Every row of today's Fees, Payments and student sheet, and where it goes

Listed from the app's code on `main` (`bdafe91`), 25 Dec 2026. It is the check list for the finished screens.
**Part 1** (this file): Fees, Payments, the student sheet, the fee lines on Today, and the small items. **Part 2** adds Message, Change time and Extra class to this file before it builds them.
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
