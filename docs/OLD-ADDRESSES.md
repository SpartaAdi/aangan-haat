# Old addresses and where they land

Every address somebody may still have from before the redesign (`1f925c0`, 24 Dec 2026): in a WhatsApp chat, on a printed QR code, in a phone alert, as a bookmark. Checked 31 Dec 2026 (R5b).
This is the only list, and `tests/e2e/r5b-addresses.spec.ts` walks it line by line: a wrong line turns the test red. Add a line here whenever a screen moves.

- **Who**: *guest* = signed out · *parent* · *host* = a class host · *kitchen* = a food host · *work* = a service host. Hosts are in the host's view.
- **Lands on**: the address in the phone's bar at the end. `same` = it stays where it was.
- **You see**: words on that screen.
- `{…}` stands for the code, number or date of a real page, class or invite.

**Two lines end on "This page isn't here", on purpose:** the page of a host who closed it (its QR code may still hang somewhere; the screen has "Go to Home"), and `/admin` for anyone who isn't signed in as admin.
**Alerts:** a tapped alert for `/host/today`, `/host/trials` or `/activities` goes through `/open`, which turns the host's or parent's view first (`src/lib/push/open.ts`, `r5b-alerts.spec.ts`).

| Old address | From | Who | Lands on | You see |
|---|---|---|---|---|
| `/welcome` | first opening | guest | `/` | Your society's own haat |
| `/onboarding` | first opening | guest | `/` | Your society's own haat |
| `/onboarding/resident` | first opening | guest | `/` | Your society's own haat |
| `/onboarding/resident?s=2` | first opening | guest | `/` | Your society's own haat |
| `/language` | first opening | guest | `/` | Your society's own haat |
| `/language?next=/profile` | first opening | guest | `/` | Your society's own haat |
| `/?from=onboarding` | first opening | guest | same | Your society's own haat |
| `/?c=learn&b=movement` | filtered Home | guest | same | Showing Learn & Play · Movement |
| `/onboarding/host` | "Run something from home?" | guest | same | What do you run? |
| `/onboarding/host?s=4` | half-way set-up | guest | `/onboarding/host?s=1` | What do you run? |
| `/signin` | sign-in | guest | same | To join, save and order. |
| `/signin/phone` | sign-in | guest | `/signin` | To join, save and order. |
| `/signin/phone?as=host&next=/host/today` | sign-in | guest | `/signin?as=host&next=/host/today` | Send code by SMS |
| `/signin/email` | sign-in | guest | same | Email me a code |
| `/p/{class}` | page link | guest | `/p/{class}/{classSlug}` | Kathak {tag} |
| `/p/{class}?s=qr` | printed QR code | guest | `/p/{class}/{classSlug}` | Kathak {tag} |
| `/p/{class}?s=wa` | WhatsApp link | guest | `/p/{class}/{classSlug}` | Kathak {tag} |
| `/p/{class}/an-older-name?s=wa` | WhatsApp link, page renamed since | guest | `/p/{class}/{classSlug}` | Kathak {tag} |
| `/p/{kitchen}?s=qr` | printed QR code | guest | `/p/{kitchen}/{kitchenSlug}` | Plum cake |
| `/p/{work}?s=wa` | WhatsApp link | guest | `/p/{work}/{workSlug}` | Tailor {tag} |
| `/p/{closed}?s=qr` | printed QR code of a closed page | guest | same | This page isn't here |
| `/waitlist/{batch}` | waitlist link | guest | same | No waitlist right now |
| `/join/{join}` | invite to a parent | guest | same | Priya added you to a class |
| `/claim/{claim}` | link to a page Aangan prepared | guest | same | Your page is waiting |
| `/tiffin/{tiffin}` | invite to a tiffin customer | guest | same | Your tiffin on Aangan Haat |
| `/search?q=dance` | search | guest | same | Kathak |
| `/search?need=1` | "Tell neighbours what you need" | guest | same | What neighbours are asking for |
| `/saved` | Saved | guest | same | Nothing saved yet |
| `/ideas/disclaimer` | legal | guest | same | About ideas and kits |
| `/terms` | legal | guest | same | Terms of Use |
| `/privacy` | legal | guest | same | Privacy Notice |
| `/contact` | legal | guest | same | Emergency? Call 112. |
| `/host-agreement` | legal | guest | same | Host Agreement |
| `/activities` | bookmark | guest | same | No classes or orders yet |
| `/activities/{enrollment}` | alert, signed out since | guest | `/signin?next=/activities/{enrollment}` | To see your classes |
| `/updates` | bookmark | guest | `/signin?next=/updates` | Send code by SMS |
| `/host/today` | alert, signed out since | guest | `/signin?as=host&next=/host/today` | Send code by SMS |
| `/host/trials` | alert, signed out since | guest | `/signin?as=host&next=/host/trials` | Send code by SMS |
| `/admin` | alert, signed out since | guest | same | This page isn't here |
| `/activities` | bookmark | parent | same | Tara |
| `/activities#tiffin` | bookmark | parent | same | Tara |
| `/activities/{enrollment}` | alert: absent, class message | parent | same | For Tara |
| `/updates` | bookmark | parent | same | For you to do |
| `/saved` | Saved tab | parent | same | Nothing saved yet |
| `/search` | search | parent | same | Search |
| `/ideas` | Ideas to host | parent | same | Practical ideas for a home business |
| `/profile` | Profile | parent | same | Meera Iyer |
| `/profile#switch-view` | Profile | parent | same | Meera Iyer |
| `/profile/settings` | Settings | parent | same | Phone alerts |
| `/profile/alerts` | alert test | parent | same | What you get an alert for |
| `/profile/flat` | Profile | parent | same | Confirm your flat |
| `/profile/name` | Profile | parent | same | What should neighbours call you? |
| `/profile/help#ask` | Profile | parent | same | Raise a complaint |
| `/profile/legal` | Profile | parent | same | Terms, privacy & complaints |
| `/profile/data` | Profile | parent | same | Download my data |
| `/profile/consents` | Profile | parent | same | What you agreed to |
| `/profile/ratings` | Profile | parent | same | Nothing here yet |
| `/profile/delete` | Profile | parent | same | Delete my account |
| `/report/{class}` | report a page | parent | same | What's wrong? |
| `/waitlist/{batch}` | waitlist link | parent | same | No waitlist right now |
| `/host/today` | a host's alert, not a host | parent | `/` | Namaste, Meera |
| `/host/today` | bookmark, alert: running late | host | same | Namaste, Priya |
| `/host/trials` | alert: a new trial | host | same | No trial requests waiting |
| `/host` | Your page | host | same | Your page is live |
| `/host/pages` | Your pages | host | same | One login can run up to 3 pages |
| `/host/batches` | Batches | host | `/host/students` | Beginners {tag} |
| `/host/batches/new` | Batches | host | same | New batch |
| `/host/batches/{batch}` | Batches | host | same | Beginners {tag} |
| `/host/batches/{batch}/edit?day=1` | Batches | host | same | Edit batch |
| `/host/batches/{batch}/add` | Batches | host | same | Add students |
| `/host/batches/{batch}/time` | Change time | host | same | For how long? |
| `/host/batches/{batch}/time?cancel=1` | No class | host | `/host/message?kind=cancel&batch={batch}` | What do you want to say? |
| `/host/batches/{batch}/waitlist` | Waitlist | host | same | Nobody is waiting yet |
| `/host/go/{batch}?to=students` | Your classes | host | `/host/batches/{batch}` | Beginners {tag} |
| `/host/go/{batch}?to=edit` | Your classes | host | `/host/batches/{batch}/edit` | Edit batch |
| `/host/go/{batch}?to=extra` | Your classes | host | `/host/today/extra?batch={batch}` | Extra class |
| `/host/attendance` | Mark attendance | host | `/host/attendance/{batch}/{today}` | Tap who is absent. |
| `/host/attendance?pick=1` | Mark attendance | host | same | Which batch are you marking? |
| `/host/attendance/{batch}/{today}` | Mark attendance | host | same | Tap who is absent. |
| `/host/attendance/{batch}/{today}/tell` | Tell parents | host | same | Nobody is marked absent. |
| `/host/today/add` | Extra class, a host with one batch | host | `/host/batches/{batch}/edit?day={weekday}` | Edit batch |
| `/host/today/extra?batch={batch}` | Extra class | host | same | Extra class |
| `/host/message` | Message | host | same | What do you want to say? |
| `/host/message?batch={batch}` | Message | host | same | What do you want to say? |
| `/host/message?wa=gone` | Message | host | same | What do you want to say? |
| `/host/fees` | Fees | host | same | not paid yet |
| `/host/fees?m={month}` | Fees | host | same | not paid yet |
| `/host/trial` | Free first class | host | same | Free first class |
| `/host/bio` | page's parts | host | same | About you |
| `/host/when` | page's parts | host | same | When do you run it? |
| `/host/photos` | page's parts | host | same | Photos of the space |
| `/host/states` | page's parts | host | same | Host states |
| `/host/poster?lang=hi` | Poster | host | same | Poster language |
| `/host/publish` | Publish | host | `/host` | Your page is live |
| `/host/agreement` | Host Agreement | host | same | Before your page goes live |
| `/host/insights` | How it's going | host | same | Only you see these numbers. |
| `/host/tips` | Learn for hosts | host | same | Learn for hosts |
| `/host/more` | More | host | same | Extra tools |
| `/host/more/tools` | More tools | host | same | Turn on only what you need. |
| `/host/events/clubhouse` | Clubhouse | host | same | Ask for the clubhouse |
| `/onboarding/host?new=1` | Start another page | host | `/onboarding/host?s=1` | What do you run? |
| `/host/today` | bookmark | kitchen | same | Namaste, Asha |
| `/host/food/orders` | Orders | kitchen | same | Add order |
| `/host/food/orders?d={today}` | Prep list | kitchen | same | To make |
| `/host/food/orders/new` | Log an order | kitchen | same | Customer's first name |
| `/host/food/payments` | Payments | kitchen | `/host/fees?p={kitchenId}` | The last 30 days |
| `/host/food/menu` | Menu | kitchen | same | Plum cake |
| `/host/food/menu/item` | Menu | kitchen | same | Add an item |
| `/host/food/fssai` | FSSAI | kitchen | same | FSSAI registration |
| `/host/food/fssai?guide=1` | FSSAI guide | kitchen | same | FSSAI registration |
| `/host/food/declaration` | Food declaration | kitchen | same | Food Seller Declaration |
| `/host/food/drop` | Festive or weekly menu | kitchen | same | Special menu |
| `/host/food/message` | Message | kitchen | same | Share today's menu |
| `/host/food/tiffin` | Tiffin roster | kitchen | same | Your monthly tiffin customers. |
| `/host/batches` | Batches | kitchen | `/host/food/orders` | Add order |
| `/host/catalog` | Catalogue | work | same | Your services |
| `/host/catalog/item` | Catalogue | work | same | Add a service |
| `/host/catalog?where=1` | Catalogue | work | same | Your services |
| `/host/catalog/away` | Away | work | same | Away until |
| `/host/catalog/jobs` | Jobs | work | same | Add job |
| `/host/catalog/jobs/new` | Log a job | work | same | Customer's first name |
| `/host/catalog/payments` | Payments | work | `/host/fees?p={workId}` | The last 30 days |
| `/host/catalog/share` | Share my page | work | same | Send this to your society groups. |

## Screens that belong to a switch

Aangan starts with these switches Off, so nobody has such a link yet. If a switch goes Off again later, its links end as "Switch Off" says. Walked by hand with `SWITCHES=off` and `SWITCHES=on` in front of the same test (they change the whole app, so the normal run leaves them out).

| Old address | From | Who | Switch | Off: lands on | Off: you see | On: lands on | On: you see |
|---|---|---|---|---|---|---|---|
| `/event/{event}` | WhatsApp link | guest | Events | same | This page isn't here | same | Winter evening {tag} |
| `/activities/progress/{enrollment}` | Progress | parent | Levels | same | Levels and badges are switched off | same | Tara's progress |
| `/activities/rate/{class}` | Rate | parent | Ratings | same | This page isn't here | same | Rate Kathak {tag} |
| `/event/{event}` | WhatsApp link | parent | Events | same | This page isn't here | same | Winter evening {tag} |
| `/host/batches/{batch}/levels` | Levels | host | Levels | `/host/batches/{batch}` | Beginners {tag} | same | Levels & badges |
| `/host/families` | Families list | host | Families | `/host/more` | Extra tools | same | Families list |
| `/host/campaigns` | Campaign text | host | Families | `/host/more` | Extra tools | same | Offer text |
| `/host/ratings` | Ratings | host | Ratings | same | Milestones | same | Milestones |
| `/host/events` | Your events | host | Events | `/host/more` | Extra tools | same | Your events |
| `/host/events/{event}` | Your events | host | Events | `/host/more` | Extra tools | same | Winter evening {tag} |
