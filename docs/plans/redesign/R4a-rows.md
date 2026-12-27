# R4a · Every row of today's host set-up, claim, My page, editors, sending and Download my data, and where it goes

Listed from the app's code on `main` (`57ac28b`), 27 Dec 2026, before anything was changed. It is the check list for the
finished screens. "Same" = same words and behaviour. "Gone" = PLAN.md 19c or part 8 lists it as meant to go.
Rows marked **(Q1)** to **(Q5)** follow Aditya's answers of 27 Dec 2026 ("Go with the defaults"); they stand at the top of PLAN.md.

## The way in
| Today's row, button or line | New place |
|---|---|
| Home "Run something from home?" → set-up; Profile "Set up your page"; My page without a page → set-up | Same doors, first screen of set-up |
| `/onboarding/host`, `?s=1` to `?s=4`, `?both=1` (`?s=5`) | Still open. A saved draft opens at its first unfinished screen; nobody lands on an empty one |
| `?new=1` "Add another page" (up to 3) | Same: always a new draft, never the page already saved. A confirmed flat isn't asked for again (part 18, row 33) |
| `?idea=…` "Host this" from an idea: kind, category and name filled in | Same, "Nothing is published" stays on the idea |
| "And what are you looking for?" (`both`) | Gone: the interests question was cut in R3a (part 3e) |
| `/claim/<token>`: sign-in screen, preview, "Is this your business?", Yes, Not mine, all nine answers of the link | Same words. After "Yes, it's mine" the button opens set-up at the first thing that is missing, and ends on the same "Send for checking" (part 3e) |

## Set-up, screen by screen
| Today's row, button or line | New place |
|---|---|
| "Tulip Violet" before the bars, "Step 1 of 4" | "Step 1 of 8" in words beside the bars. True for everyone: fewer when sign-in or flat is done already; food per **(Q2)** |
| 1 · "What do you run?" with four kinds and their examples | Screen 1, same words. New under them: a small picture, "Example" |
| 1 · "Event or playdate" | Joins the list only when Events is On (part 8). An event draft or page that exists keeps everything |
| 2 · "Which one?", the categories, "Other", "What is it called?", its example | Screen 2 |
| 3 · "Page name", the suggested name, "This is what neighbours see. You can change it anytime." | Screen 2. The last sentence isn't true today once the page is saved: no screen changes the name. New words say until when |
| 3 · "Where": At my home (Tower …), Clubhouse; tower picker; "We'll match this to your flat once it's confirmed." | Screen 2. The tower stays here, so the page can be saved right after sign-in; on "Your flat" it is filled in already. The taps are the same |
| 3 · "Who it's for": ages, Adults, Everyone | Screen 3 for a class: the batch's ages. The page's own "who" follows them, so search and filters find it |
| 3 · Refused words, named at the box ("content") | Same, at the box |
| 4 · "Preview your page", "This is how residents will see your card." | The small copy of the page from screen 2 on, and in full on "Check and send" |
| 4 · "Your page shows your tower, never your flat number." | On "Your flat" and on "Check and send" |
| 4 · "Batches, timings, fees and photos come next. Nothing is public until you publish." | Gone: they are asked right here. "Nothing is public" stays, on "Check and send" |
| 4 · "Next: sign in to save your draft. It stays private until you publish." | Screen 5's button line, just before sign-in |
| 4 · "Extra tools come later: More › Extra tools." | After sending |
| "Let's pick what you run first." · Go back | Same, for an old link to a later screen |
| Batch form: style, days (Weekdays, Weekends, Every day), start and end, ages, seats, fee and how often, price help, all limits and "Right?" for a long class | Screen 3 asks days, start, end, ages, seats, fee a month. Everything else is in Students → batch, unchanged |
| Menu item: name, price, unit, veg or egg, 8 allergens or "None of these", keeps for, max a day, all errors, "no meat, fish or infant food" | Screen 3 for food: name, price, veg or egg, allergens. The rest is in My page → Menu, unchanged |
| Service or item: name, price, unit, stock or ready in days, where (at my home, I come to you) | Screen 3: name, price, and what the database needs (made at home: ready now or made to order; service: where). The rest in My page |
| Photos: "Show where it happens…", "No children in photos. Not even from the back.", "No faces of others, no flat number or name plate.", "Ideas for good photos", "{n} of 6", Cover, up, down, Remove with its question | Screen 4 and My page → Photos, same words |
| Photos: "Getting the photo ready…", "Sending…", ten errors; a failed photo is lost and must be picked again | Same words. A failed or slow photo stays, with "Try again" |
| Photos: Under review, Live, Not accepted with its reason, "Aangan checks every new photo before neighbours see it, usually within a day." | Same; "Under review" reads **"Being checked"** (glossary) |
| Host states: intro, seven lines (four for food, services, made at home), Yes, No, "Answer every item with Yes or No." | Screen 5, word for word, nothing answered beforehand. Next names the line that is missing |
| Sign-in for a host: mobile first, Google, email, Face ID; why the mobile; name; the two ticks and the alerts choice | Screen 6, unchanged (R3a). No consent word, tick or version changes |
| "Confirm your flat": intro, tower, flat number, "Your flat: …", kind of paper, photo or PDF, sizes, privacy line, ten errors | Screen 7 and More → You, same words |
| Under review (now **"Being checked"**, the glossary's word), Flat confirmed, Not accepted with reason and note, Expired, "Your document has been deleted.", Try again | Same place (More → You) and in "What's left" |
| "About you": intro, four ready sentences per kind, at least 20 letters, 500 at most, "Don't write your flat number or phone here…" | "Check and send" and My page → About you |
| "When do you run it?": examples, days, time, By appointment, Message me, note, "Neighbours will see:" | "Check and send" for food, services and made at home; My page → When. A class shows its batch |
| FSSAI: intro, number, hint, "Don't have one yet? How to get it" with six steps, two facts, "Checked on …", official link | Food's last part **(Q2)** and My page. The guide stays one tap away, because the first tick says it was read |
| FSSAI: Being checked, on file, Not accepted with reason and note, "Check the number and send it again.", fixed once the page is live | Same, My page and "What's left" |
| Food Seller Declaration: intro, six lines, one box each, "Tick every line to agree", "Agreed on …", asked again when the words change (`food-1`) | Food's last part **(Q2)**, word for word, in the same order, nothing ticked beforehand |
| Host Agreement: "Aangan's Host Agreement, in short:", six lines, "Read the full Host Agreement", the tick, "Tick the box to continue." | "Check and send", word for word. The version and time are logged as today (`host_agreement_acceptance`) |
| `/host/agreement` on its own, for hosts whose page is live already or when the text changes | Same |

## Sending and going live
| Today's row, button or line | New place |
|---|---|
| "Publish your page", "Everything's ready. This is what neighbours will see.", the card | "Check and send" |
| "A few things are still to do:" with a link for each | "What's left" on My page; on "Check and send" the button names the first thing that is missing |
| "Signed-in neighbours can WhatsApp you on ••••4298." · without a number | "Check and send", same words |
| "Your page shows your tower, never your flat number." · "Publishing is free. Aangan never takes a cut." | "Check and send", same words |
| "Publish my page" (first time) | **"Send for checking"**, then one tap on **"Go live"** when everything is through **(Q5)** |
| "Publish" again after Hide, Open again, or after Aangan took the page down | Same: one tap, no second sending, as today |
| "You're live!", share line, WhatsApp, Copy, back to the page | After "Go live": the one next step |
| One page stopped for child safety, account being deleted, page paused: no page can go live, with the words and the way to ask | Same words, on "Check and send" and beside "Go live" (part 18, row 35) |
| – | New on Today, above the day while no page is live: "Your page isn't ready yet", or "Sent for checking. You get a WhatsApp message when it's ready.", or what is still missing, or "This page can't go live now · See why". Then Aditya's note with "Go live", then Share. Then nothing |

## My page
| Today's row, button or line | New place |
|---|---|
| Chips for two or three pages, with their state | Same |
| Live: "Your page is live", opened n times, See it, Share, Copy, address in letters, away until | Same (R2a) |
| Draft: "Your page is a draft", "Only you can see it. Finish these steps to publish." | "Only you can see it", then **What's left** with one button, "Carry on" |
| Draft list with 10 to 13 steps, done ones too, "Page created", "Signed in", "n of m done" | "What's left" names only what the host still has to do. Done parts stand under "What neighbours see", each still opens |
| Photos or flat that were already sent, shown as "to do" | Fixed: they stand apart as "Being checked" |
| Paused, paused after a report, taken down, stopped, closed, reopened: reason, note, what to do, who to ask | Same words |
| "Your page says Tower B2. Your flat is in Tower B3." with its two buttons | Same |
| This month, whole month, ratings (Off), opens with QR and shared links, "Only you see these" | Same (R2a) |
| "What neighbours see": menu, FSSAI, special menu, tiffin list, services or items, away, photos, about you, batches, when, Host states, free first class, events (Off) | Same rows. New, as PLAN 19b asks: the Food Seller Declaration with its date |
| "Free first class" · "मुफ़्त ट्रायल" | "फ़्री ट्रायल" in Hindi, the glossary's word |
| "Add your first batch · Optional" | Gone when set-up made one (19c); stays for a class page without a batch |
| "How your card looks" | Same |
| Settings: UPI ID in full, poster, Add another page, Your pages, Close, Delete this draft, Hide with its question | Same |
| "Everything is saved as you go." | Same, in set-up and under "What's left" |
| Ideas card and Need help on a draft; help and More for a host with only events; Face ID offer | Same |

## A host's page
| Today's row, button or line | New place |
|---|---|
| "For: Everyone" or ages, on a class page with batches | Gone (★ R3a-b, Aditya's yes). Each batch says its own ages |
| "For" on a page without batches | Same |

## Download my data
| Today's row, button or line | New place |
|---|---|
| 46 sheets | Same |
| – | New (A.14): Host Agreement ticks (version, language, date) · Food Seller Declaration (page, version, date) · FSSAI checks (number, answer, reason, note, date) · tiffin notices (own, and those on the host's list) · tiffin money by month · the tower on food orders and jobs |
| "Other people's phone numbers, e-mails and flats are never in this file." | Same, and it stays true: a customer's **flat** and the free **note** (it can hold a flat or a number) stay out, although A.14 names them. The host has the flat in the Excel of Orders, as today |
| – | New: when a page was sent, and when Aditya said yes to it **(Q5)** |

## Nightly
| Today | New |
|---|---|
| A half-finished sign-up keeps its mobile number for good | Deleted after 7 days **(Q1)** |

## Lines not in 19a to 19d, found in the code
| Line | What happens |
|---|---|
| "You can change it anytime" under the page's name: no screen can, once the page is saved | True words in set-up. Changing the name of a live page is a new feature: ★ idea, not built |
| A page needs no yes from Aditya today, only its photos, flat and FSSAI number do | **(Q5)** |
| Download my data promises that other people's flats are never in it; A.14 asks for the flat on orders | The promise wins. Aditya told, 27 Dec |
| No message says "your page is ready" today: the app has one for the flat and one general "Can I help?" | **(Q3)** |
