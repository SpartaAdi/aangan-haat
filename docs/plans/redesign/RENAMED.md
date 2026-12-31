# What was renamed, moved or removed by the redesign

From `1f925c0` (the last version before it, 24 Dec 2026) to R5b (31 Dec 2026). Written for the final audit's brief and for Aditya's old checklist, both kept outside the repo. Taken from the two versions by script (words, addresses, screens), then read by eye. Where every old address lands: `docs/OLD-ADDRESSES.md`, walked by a test.

## New names
| Before | Now | Where |
|---|---|---|
| Your page | **My page** | tab, headings, links |
| My activities · See your activities | **My classes** · See your classes (**My orders** for someone with only a tiffin) | tab, headings, links |
| More tools · Advanced features | **Extra tools** | More |
| How it's going | **This month** | My page |
| Settings (row on Profile) | **Alerts** | Profile |
| Alerts (its first block) | **Phone alerts** | Profile → Alerts |
| Install Aangan Haat | **Put Aangan on your home screen** | Home, Profile |
| You're offline | **No internet** | every screen |
| Under review | **Being checked** | flat, photos |
| Your page is a draft | **Your page isn't ready yet** | My page |
| Poster and QR code | **Poster and QR** | My page |
| Add a make-up · Add a child from another day | **Someone else came** | Mark attendance |
| All present | **Mark all 12 present**, then **Mark other 10 present** (the real number) | Mark attendance |
| Enrol · Enrol anyway | **Add to the class** · **Add anyway** | trials, waitlist |
| Tell neighbours · Tell neighbours what you need | **Ask for it** | Home, search |
| Log orders · Log an order | **Add order** | Orders, Today |
| Log jobs | **Add job** | Jobs, Today |
| Prep list · Today's prep | **To make** · To make today | Orders |
| Festive or weekly menu | **Special menu** | My page |
| Tiffin roster · Tiffin dues | **Tiffin list** · its fees stand under **Fees** | Orders |
| Families list & campaigns | **Families and offers** | Extra tools |
| Levels & badges | **Levels and badges** | Extra tools |
| Scheduling (one tool) | three tools: **Second class, or a few students** · **Waitlist** · **Pause a fee** | Extra tools |
| Message → Class cancelled · Time changed · Custom | **No class** · Change time · **Write my own** | Message |
| Paid by UPI · Paid in cash · Yes, got ₹… by UPI | **Mark paid** (or **Yes, received**) → **UPI** or **Cash** | Fees |
| Collected · Not paid yet (two sums) | **… received · … to come** | Fees |
| Parents say paid | **Parents say they paid, please check** | Fees |

## Moved
| What | Before | Now |
|---|---|---|
| Host's bar at the bottom | Today · Your page · More | **Today · Students (or Orders, Jobs, People) · My page · More**; from 1024 px at the left side |
| Resident's bar | Home · Saved · My activities · Profile | **Home · My classes · Profile** |
| Saved | tab | chip beside the name on Home (`/saved` still works) |
| Switch between resident and host view | Profile | round button at the top: **Resident** / **Host** (Profile has it too) |
| Batches and students | Today → Your classes | tab **Students** |
| Lists of orders and jobs | Today → Log orders, Log jobs | tab **Orders** or **Jobs** |
| Payments of a food, service or made page | own screen | **Fees**, one chip per page |
| From parents | card on Today | on the class itself, on Today and in Mark attendance |
| How it's going, Ratings, Edit your page | under Your page | **My page** → This month · What neighbours see · Page settings |
| Your pages, the page's card | More | **My page** |
| Tips | More → Tips | **Learn for hosts**; one tip at the end of a quiet Today |
| UPI card | top of Fees | last lines of Fees: **Test, copy or change** |
| The student's sheet | Trial, days, discount in one sheet | student card → **Edit** |
| Running late, Absent today, On leave | The class → Tell the host | **Can't come?** on Home and on the class |
| Pay a fee | My activities → class | also on Home, two taps |
| Trial request | after signing in | before signing in; it goes out by itself after the code |
| Download my data · Delete my account · What you agreed to · Terms | rows on Profile | Profile → **Privacy & data**, opens in place |
| "Run something from home?" | R3a to R5a: between the listings on Home | **R5b: one light violet strip below the last listing**, above "Need help?" |

## Gone
| What | Why, and where its address lands |
|---|---|
| Language screen `/language` | any page opens at once; **हिं A+** is on every screen → Home |
| Welcome cards `/welcome`, "See the welcome screens again" | → Home |
| "What brings you here?" `/onboarding`, the resident's questions `/onboarding/resident` | → Home |
| Own screen for the mobile number `/signin/phone` | the box is on `/signin` |
| Name and "Before you start" as two screens | one screen, same two boxes, same words |
| Host set-up as one long form, "Preview your page" | one question a screen; the check screen shows the page |
| `/host/batches` as a list | → **Students** (kitchen: Orders) |
| `/host/today/add` | → the batch's edit screen, or Extra class |
| `/host/food/payments`, `/host/catalog/payments` | → **Fees** of that page |
| "Send" as a second step after Class cancelled, Change time, Extra class | one button: **Save and tell 12 parents** |
| "Only you see the discount" | was not true; nowhere any more |
| "Open the design gallery" at the end of Home | only on previews, never on the live app; gone since R5b |

## New screens and addresses
`/host/students` (tab) · `/host/message/sent` (who got it, WhatsApp one by one) · `/onboarding/setup` (host's set-up) · `/host/go/page/<id>` (opens a page of someone with several) · `/open?to=…` (R5b: a tapped alert turns to the right side of the app first).

## Unchanged on purpose
Every sentence a person agrees to, the food declaration, all legal pages (only `privacy.en.md` differs, each line logged in `docs/legal/CHANGES-launch-1.md`), the printed QR codes, invite links and page links.
