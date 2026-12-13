# Aangan Haat · Product map (flows + screen inventory)

Written in S9d (12 Dec 2026), from the code on `main` after S9c plus S9d. This lists what **exists**, not what is planned
(plans live in `SEGMENTS.md`, rules in `DESIGN.md`, data and security in `ARCHITECTURE.md`). Update it whenever a segment
adds, removes or renames a screen.

## Who uses it
- **Resident** (adult, 18+, of Tulip Violet): finds classes, food, services, made-at-home and events in the society.
- **Host** (a resident who runs something from home): runs it day to day: attendance, fees, messages, their public page.
- **Parent**: a resident whose child attends a class; sees that class's attendance and fees.
- **Admin** (Aangan team, server-checked role + authenticator code): checks pages, flats, FSSAI numbers, requests.
- One account can be resident and host. Switch in Profile; the last view is remembered. Children never sign in.

## Core flows (each ≤ 3 taps from its start screen)
1. **First visit** → Welcome (3 cards) → "What brings you here?" → resident or host journey. Language and Bigger text can be
   changed at any point (Profile, or the language toggle in the top bar).
2. **Sign in** (no passwords): SMS code, email code, Google, or Face ID / fingerprint (passkey) → consent (first time) → name.
3. **Resident discovers**: Home → one search or a category chip → compact card → listing page → free trial / WhatsApp the host.
   Save with the heart; Saved tab lists them. No results → "Didn't find it?" demand box.
4. **Host sets up**: host journey builds the page first, signs in to save → page basics (bio, timings, photos, tower) →
   batches (days, time, seats) → add children (first name + age band) → publish (admin checks before it goes live; food also
   needs an FSSAI number and the Food Seller Declaration).
5. **Host's day** (Today = 3 big actions): **Mark attendance** (one tap per child, Undo bar, "All present", reasons,
   make-up child from another day, tell parents on WhatsApp) · **Fees** (dues, mark paid cash/UPI/other, WhatsApp reminder,
   Excel) · **Message** (template → recipients → Share to WhatsApp / Copy).
   **Extra class (S10b)**: Today with no class → "Extra class today" → (batch) → day (today, or "Another day" up to 14 days
   ahead) → time → Save → Message step 2 prefilled → parents see "Extra class · {date}, {time}". One date only; the weekly
   days stay the same. Undo: Message → Class cancelled on that date.
   **Clear a mark (S10c)**: an Absent child's reason row has "Not marked" (a Present child: tap → Absent → Not marked).
   No alert. **Back from Message (S10c)**: Message → Class cancelled / Time changed → ← returns to Message.
6. **Parent**: My activities → class page → attendance and fees for their child; tell the host about leave.
   **Free trial (S10)**: listing page → "Book free trial · Thu 4:30 PM" → (sign in, add mobile if needed) → sheet: day,
   child first name + age band, consent box → Request trial → host Accepts on Trial requests → parent sees the host's tower +
   flat + note in My activities → after the class the host taps Enrol → the child is on the class list, first due shows.
   S10c: the accepted trial has "WhatsApp {host}" to agree details (the parent's number never goes to the host).
   **Phone alerts (S10c)**: Profile → Phone alerts → "Send me a test alert" (this phone only, 5 a day).
7. **Admin**: console → drafts, pages, flats, photos, requests, grievances, demand, ideas, import, audit log.
   S10c: demand rows can be deleted with a reason (child's name · flat or phone · other); the audit filter lists every action.

## Screen inventory
Route groups: `(resident)` has the 4-tab bottom bar; `/host/*` has the 3-tab host bar. "Guest" = signed out.

| Route | Screen | Who | Notes |
|---|---|---|---|
| `/` | Home (S-08) | guest, resident | search, chips, feed; guest gets Sign in button |
| `/search` | Search results | guest, resident | |
| `/saved` | Saved | resident | |
| `/activities` | My activities | resident / parent | |
| `/activities/[enrollment]` | Parent class page | parent | attendance + fees for one child's class |
| `/ideas`, `/ideas/[slug]` | Ideas to host | resident | |
| `/updates` | Updates | resident | |
| `/profile` | Profile | resident, host | switch view, Bigger text, tower, Need help |
| `/profile/settings` | Settings | resident, host | alerts, Face ID (passkeys), admin row |
| `/profile/alerts` · `/flat` · `/name` · `/help` · `/legal` | Profile sub-screens | resident, host | |
| `/p/[code]/[[...slug]]` | Public listing page (S-09) | anyone | tower only, never flat number |
| `/welcome` · `/onboarding` · `/onboarding/resident` · `/onboarding/host` | First-visit flows | guest | |
| `/language` | Language choice | anyone | |
| `/signin` · `/signin/phone` · `/mobile` · `/email` · `/continue` · `/consent` · `/name` · `/finish` | Sign-in | guest | Firebase / reCAPTCHA code loads only here |
| `/host/today` | Host Today (S-07) | host | 3 big actions |
| `/host/today/add` | Add to today | host | "Add {day} every week instead" (S9c path) |
| `/host/today/extra` | Extra class (S10b) | host | one date; then Message step 2 prefilled |
| `/host/attendance` | Attendance entry | host | opens the running batch |
| `/host/attendance/[batch]/[date]` | **Mark attendance** (S-10) | host | Undo bar; date / batch / make-up sheets |
| `/host/attendance/[batch]/[date]/tell` | Tell parents | host | WhatsApp bridge |
| `/host/trials` | Trial requests (S10) | host | Accept / Decline, then Enrol / Not this time |
| `/host/trial` | Free first class switch + note (S10) | host | from Your page |
| `/trial/mobile` | Add mobile before a trial (S10) | resident | sets the return step, then the sign-in mobile screen |
| `/host/fees` | Fees | host | |
| `/host/message` | Message | host | |
| `/host` | Your page | host | share, poster, hide/close; S10c tower card when the page's tower ≠ the confirmed flat's |
| `/host/pages` | Your pages (several per login) | host | |
| `/host/batches` · `/new` · `/[id]` · `/[id]/edit` · `/[id]/time` · `/[id]/add` | Batches + roster | host | |
| `/host/bio` · `/host/when` · `/host/photos` · `/host/states` · `/host/publish` · `/host/poster` | Page set-up | host | |
| `/join/[token]` · `/claim/[token]` | Invite / claim links | invited person | |
| `/admin` + `/audit` · `/demand` · `/drafts` (+ `/new`, `/[id]`) · `/flats` · `/grievances` · `/ideas` (+ `/[slug]`) · `/import` · `/pages` · `/photos` · `/requests` | Admin console | admin only (404 for everyone else) | every action writes `audit_log` |
| `/contact` · `/privacy` · `/terms` | Static pages | anyone | |
| `/~offline` | Offline page | anyone | shown by the service worker when there is no network |
| `/dev/ui` | Component gallery | dev only | not linked |

## Sheets and bars that load on tap (S9d)
Mark attendance: Undo bar (its code is fetched on the first touch of the screen), date / batch pickers and "Add a child
from another day" (fetched when their button is pressed, then mounted closed so the tap only opens them). Home, Profile and
Your page: Need help sheet (same). Home: filters sheet (fetched on press; mounted on first open). Listing page (S10): trial
sheet (fetched on press of "Book free trial", mounted closed). See ARCHITECTURE.md
decision log, 12 Dec 2026.
