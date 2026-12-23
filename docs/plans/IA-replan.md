# S-IA · Where every screen lives (plan, APPROVED)

> **Changed in S13d1 (23 Dec 2026):** (1) each event has its own screen `/event/[id]`, not a sheet on `/p/[code]`; (2) an RSVP asks only how many adults and children, no child's name; (3) the Events tool also has an admin switch above it, like levels and families, and event pages need that one too. Event-page Today, the Events chip, offer O5 and paid events are S13d1 run 2.
>
> **Changed in S13d2 (23 Dec 2026):** (1) the certificate sits on the event, with its own screen `/event/certificate/[entry]`, not in Progress on the class page: an event has no enrolment, and many children who enter won't be in that host's class; (2) entries and results are kept 90 days after the event, not 1 year; the parent can save the certificate; (3) no `clubhouse_request` table: a ready message the host sends herself, because the society has no login to answer from; (4) the clubhouse is also a row on More, because it needs no switch; (5) `event_result` became `event_entry`, made only by the parent; (6) Competitions has its own admin switch.
>
> **Changed in S13g2 (23 Dec 2026):** (1) no `/admin/content` with five screens: one new screen, `/admin/guide`; new ideas and kits sit on `/admin/ideas`, because kits are already rows there; (2) editing message templates and categories waits until **after launch**; (3) no `content_block` table: a small `guide_version` for the guide only; (4) "Draft an idea" starts only from the 32 fixed words, never from what a neighbour typed; (5) the RWA page (run 2) shows society totals only, from 5 or more hosts, no tower counts.


**Status:** APPROVED 21 Dec 2026, Aditya: **"Go with defaults"** for Q1–Q5 (Q1 own `/host/more` · Q2 option A, additive `batch_extra_slot` + `attendance_extra` + `attendance_all` view · Q3 one switch per group on More tools, all Off, new `host_tool` table, plus offers · Q4 no 5th tab · Q5 low-fi sketches, ₹0). The S-IA build is the next segment, from its own brief. Nothing in `src/`, `supabase/` or `messages/` changes in this segment. Built from `main` at `2b2477f` (S-DOMAIN, PR #34, merged after the brief was written).
**Paid cost: ₹0** (no new service, no paid tool; sketches are plain HTML screenshotted with the Playwright already in the repo).

---

## One-screen summary (read this; the rest is evidence)

1. **Host More becomes its own screen, `/host/more`** (Q1). Today the host's More tab opens the resident Profile: 3.2 screens and 20 taps-worth of rows at 320 px. The new More has **4 groups: Your business · Grow · Families & events · Help & account**. A basic host at launch sees **16 rows (today: 20)**; groups with every tool Off don't show at all.
2. **Host Today does not change.** 3 tiles, Your classes, trials card. No new card: the one "Want more tools?" slot S10d already has is the only place an offer may appear on Today, at most one at a time, 0 B of JavaScript. **Mark attendance gains nothing** (level marking is its own screen).
3. **Every new tool is Off** behind **one "More tools" screen with one switch per group** (Q3): Levels & badges · Families list & campaigns · Scheduling · Events · plus today's Discounts · Fee types · Poster. A tool that is Off sends no code and no row.
4. **Tools find the host at the moment they help**: 6 one-time offers (batch full → waitlist; 4 classes marked → levels; long leave → pause fees; 10+ families → families list; 2 extra classes in a month → events; existing 4-week nudge). One offer per screen, never on Mark attendance, "Not now" = quiet for 30 days, twice at most.
5. **Residents get no 5th tab** (Q4): "This week" tops My activities, events are a Home chip + feed cards, Discover Yourself is one Home card. Parent-only things (levels, badges, certificates) live in one folded **Progress** section on the child's class page.
6. **Admin nav goes from 14 flat links to 4 groups**; "View as host" is read-only with a red banner that never scrolls away and writes `audit_log`.
7. **Two things you must decide that the brief didn't foresee:**
   - **3.3 (Q2): the brief's default alone doesn't work.** The blocker is not only the extra-class table: **attendance itself allows one mark per child per day** (`attendance` unique `(enrollment_id, session_date)`). A second same-day class needs a second, additive attendance table (my recommendation) or dropping that rule (non-additive).
   - **Adding tools to the switch list is a constraint change.** `profile_feature.feature` has a fixed `check (feature in (...))`; widening it means dropping and re-adding the check. I recommend a **new additive table `host_tool`** for the new groups instead, so rule 2 holds without an exception.
8. **One thing gets one tap longer:** turning a tool On (today More → switch = 2; after More → More tools → switch = 3). It is rare and inside the ≤ 3-tap rule, and the offers turn a tool on in 1 tap. Every other job keeps its tap count (B.7), because the account and privacy rows stay on host More.
9. **Road map: confirmed with 2 changes**: (a) **privacy lines, export, deletion and retention ship inside each build segment** for its own tables (S12d becomes an audit, not the place they're written), and (b) **event pages get their own Today** (RSVPs · Payments · Message) in S13d1, same pattern as Food Today.

---

## Step 0 · Last merges (recorded in STATE.md)
- **S-TEST** PR #33, `3781573`, 21 Dec 2026 18:35 IST: CI full suite green (run 50806954405, 10 min) · Database migrations green (run 50806954602). (S-DOMAIN's session had already recorded this.)
- **S-DOMAIN** PR #34, `2b2477f`, merged 21 Dec 2026 16:49 UTC (22:19 IST): CI full suite green (run 50850469790, **10 min**) · Database migrations green (run 50850470056).
- **Nightly Database backup:** last green 21 Dec 00:00 UTC (run 50697928343, before both merges). The 22 Dec 00:00 UTC run had not started when this plan was written; the next segment checks it.
- **Rule 14:** `main` green; nothing to fix.

---

## Part A · What exists (checked against the code, not memory)

### A.1 How the route list was checked
`find src/app -name page.tsx -o -name route.ts` → **126 entries** (97 screens + 29 endpoints/downloads/redirects), compared one by one with `docs/PRODUCT.md` › Screen inventory, and with `node scripts/perf/bundle-report.mjs` (107 built routes). Every one of the 126 is a row in §B.1. **PRODUCT.md drift found and fixed in this PR:** missing rows for `/profile/data` (+ `/export`), `/profile/consents`, `/profile/delete` (S12a); all 11 `/host/food/*` screens (S11a); `/admin/fssai`, `/admin/tips/[slug]`; `/tiffin/[token]`; `/host/mobile`, `/join/[token]/mobile`, `/host/qr`, `/again`; the Excel downloads; the admin nav list was missing fssai, reports and tips.

### A.2 Navigation today (as built)
**Resident bar (4):** Home · Saved · My activities · Profile. **Host bar (3):** Today · Your page · More, and **More = `/profile`**, the same screen residents use.

```
HOST (class page, host view)
Today (/host/today)                          [3.3 screens at 320 px with 2 batches]
  ├─ Trial requests card (only while some wait) → /host/trials
  ├─ Mark attendance (tile) → /host/attendance → /host/attendance/[batch]/[date] → /tell
  ├─ Fees (tile) → /host/fees
  ├─ Message (tile) → /host/message
  ├─ Today's classes / "Extra class today" (empty state) → /host/today/extra, /host/today/add
  ├─ Your classes (first 5 + See more): Students → /host/batches/[id] · Edit → /edit · Extra class → /host/today/extra
  └─ "Want more tools?" nudge (once, after 4 weeks + 8 days marked) → /profile#advanced
Your page (/host)                            [3.3 screens]
  ├─ Switch page → /host/pages
  ├─ Status card (live / paused / draft checklist) · See your page → /p/…
  ├─ Ideas card · Edit your page: About you → /host/bio · Class times → /host/when · Host states → /host/states · Free first class → /host/trial
  ├─ Batches and students → /host/batches · How it's going → /host/insights
  ├─ Share on WhatsApp / Copy link · Poster (Poster tool On) → /host/poster · Opens in 7 days
  └─ Need help · Hide my page · Switch view · Your pages · Profile and settings · Close page
More = Profile (/profile)                    [3.2 screens]
  ├─ You (name, Flat confirmed, Edit profile → /profile/name) · Switch to resident view
  ├─ Page card: Switch page · Make another → /host/pages · Your page → /host
  ├─ How it's going → /host/insights · Tips → /host/tips
  ├─ ACCOUNT: Tower (Change) · Bigger text · Settings → /profile/settings (alerts, Face ID, admin, welcome)
  ├─ PRIVACY & DATA: Download my data · What you agreed to · Delete my account · Terms & privacy
  ├─ HELP: Help, complaints & terms → /profile/help · Need help?
  ├─ Advanced features card: Discounts · Per-class and one-time fees · Poster and QR code (switches)
  └─ Sign out
FOOD host: Today = Log orders · Payments · Message; Your page adds Menu, FSSAI, Declaration, Festive menu, Tiffin roster.
SERVICE / MADE host: Today = Log jobs|orders · Payments · Share my page; Your page adds Catalogue, Where, Away.

RESIDENT / PARENT
Home (/)              search · chips (Learn & Play · Food · Services & Made at home) · feed · demand box
Saved (/saved)
My activities         classes (→ /activities/[enrollment]: tell host, fees, this month, last 90 days [4.1 screens]), trials, orders
Profile               as above minus host rows; Ideas card instead of the page card

ADMIN (/admin, desktop, English)   14 flat nav links:
home · flats · fssai · photos · pages · import · drafts · requests · grievances · reports · demand · ideas · tips · audit
```

### A.3 Tap counts today (from Today for host jobs, from Home / the tab for resident jobs)
| # | Job | Who | Today | How |
|---|---|---|---|---|
| 1 | Mark attendance | host | 1 | Today › tile |
| 2 | Mark a fee paid | host | 2 | Fees › Mark paid |
| 3 | Message parents | host | 1 | Message tile (then template + Share) |
| 4 | Extra class | host | 2 | Your classes › Extra class › Save |
| 5 | Accept a trial | host | 2 | Trial requests card › Accept |
| 6 | Log a job (service) | host | 1 | Log jobs tile |
| 7 | Share my page | host | 2 (class: Your page › Share) · 1 (service: tile) | |
| 8 | How it's going | host | 2 | More › row (or Your page › card) |
| 9 | Tips | host | 2 | More › Tips |
| 10 | Turn an Advanced tool on | host | 2 | More › (scroll) › switch |
| 11 | Switch to parent view | host | 2 | More › Switch to resident view |
| 12 | Find a class | resident | 2 | Home › chip › card |
| 13 | See my child's attendance | parent | 2 | My activities › class |
| 14 | Download my data | anyone | 2 | Profile/More › Download my data |
| 15 | Report a page | resident | 1 from the page | page foot › Report this page |

### A.4 Screenshots (before)
`docs/plans/ia-shots/before/`: host More/Profile, host Today (class, food, service), Your page, resident Home, My activities, parent class page, resident Profile. Each in **English (en-320), Hindi (hi-320) and Bigger text (en-big-320)** at 320 px: 27 shots, taken with `scripts/ui-audit.mjs` (its worst-case seed: longest real names). `report.json` beside them: **0 sideways scroll** on all 27. Note: the full-page shots show the fixed bottom bar half-way down the page; that is the screenshot tool, not the app.

---
## Part B · The plan

### B.1 Every screen, tagged
**EXISTS** = stays as it is. **WEAKER** = exists but gets more crowded unless changed (the note says what changes). **NEW** = new route or sheet. "Taps" = from host Today (host screens) or from the tab (resident). "KB" = first-load JS today, gzip, from `bundle-report.mjs` on `2b2477f`; for NEW rows it is the **budget**. Rows marked `·` keep the screen name and audience in `PRODUCT.md`.

#### B.1a NEW screens and sheets
| Route | Screen | Who | Tag | Segment | Reached from | Taps | KB budget (first load / on tap) | Data it adds |
|---|---|---|---|---|---|---|---|---|
| `/host/more` | **More (grouped)** | host | **NEW** | S-IA build | host bar | 1 | ≤ 163 / — (server-rendered rows, reuses Profile's pieces) | none |
| `/host/more/tools` | **More tools** (one switch per group) | host | **NEW** | S-IA build | More › Help & account | 2 | ≤ 158 / — (switch = today's `AdvancedCard`) | `host_tool` (Q3) |
| `/host/batches/[id]/levels` | Levels & badges for one batch | host | **NEW** | S13b | Your classes › Students › Levels | 2 | ≤ 162 / badge sheet ≤ 12 | `student_level`, `child_badge` |
| `/host/families` | Families list (mini CRM) | host | **NEW** | S13b | More › Families & events | 2 | ≤ 160 / note sheet ≤ 10 | `family_note` |
| `/host/campaigns` | Campaign text (share to WhatsApp only) | host | **NEW** | S13b | More › Grow | 2 (3 to send) | ≤ 158 / — | `campaign` (text only) |
| `/host/batches/[id]/waitlist` | Waitlist | host | **NEW** | S13c | Students › Waitlist (or the offer) | 2 | ≤ 160 / — | `waitlist_entry` |
| sheet on `/host/fees` | Pause / pro-rata for one child | host | **NEW** | S13c | Fees › child › Pause | 2 | Fees +0 / sheet ≤ 15 | `fee_pause` |
| choice on `/host/today/extra` | Extra class for one student · Second class today | host | **NEW** | S13c | Your classes › Extra class | 2 | +≤ 2 on the route / — | `extra_session_student`, Q2 tables |
| `/host/events` | Your events (list + New) | host | **NEW** | S13d1 | More › Families & events | 2 | ≤ 160 / — | `event`, `event_rsvp` |
| `/host/events/new` · `/[id]` · `/[id]/edit` | Event / workshop / camp form + RSVPs | host | **NEW** | S13d1 | Your events | 3 | ≤ 165 / date sheet ≤ 15 | as above |
| Event-page **Today** (component, like Food Today) | RSVPs · Payments · Message | host of an event page | **NEW** | S13d1 | host bar | 0 | `/host/today` +0 for class hosts (own chunk) | reads `event_rsvp` |
| `/host/events/[id]/results` | Competition results + certificates | host | **NEW** | S13d2 | Your events › event | 3 | ≤ 162 / certificate preview ≤ 25 | `event_result` (child, first name) |
| `/host/events/clubhouse` | Clubhouse request | host | **NEW** | S13d2 | Your events › Ask for the clubhouse | 3 | ≤ 158 / — | `clubhouse_request` |
| `/host/ratings` | Your ratings (overall + private sub-scores) | host | **NEW** | S13e | More › Grow (and Your page card) | 2 | ≤ 158 / — | reads `rating` |
| sheet on `/p/…` | Recommend (endorse) | signed-in resident | **NEW** | S13e | listing page | 1 from the page | page +0 / sheet ≤ 8 | `endorsement` |
| sheet on `/activities/[enrollment]` | Rate this class | parent | **NEW** | S13e | class page row (after 30 days) | 3 | page +≤ 1 / sheet ≤ 15 | `rating` |
| sheet on `/p/…` (event pages) | RSVP | signed-in resident | **NEW** | S13d1 | event page | 1 from the page | page +0 / sheet ≤ 15 | `event_rsvp` |
| card on `/` | Discover Yourself | signed-in resident | **NEW** | after launch (23 Dec) | Home | 1 | Home +≤ 1 (server) / quiz chunk ≤ 25 | `discover_answer` (optional, deletable) |
| `/discover` | Discover Yourself questions + result | signed-in resident | **NEW** | after launch (23 Dec) | Home card | 1 | ≤ 160 / — | as above |
| strip on `/activities` | This week | resident, parent | **NEW** | S13f | My activities | 1 | +≤ 2 (server) | none (reads existing) |
| section on `/activities/[enrollment]` | Progress (level · badges · certificates), folded | parent of that child only | **NEW** | S13b / S13d2 | class page | 2 | +≤ 1 (native `<details>`) | reads S13b/S13d2 tables |
| `/admin/hosts` | Host health board | admin | **NEW** | S13g1 | admin nav › Pages & hosts | 1 | admin, desktop: ≤ 170 | reads existing |
| `/admin/hosts/[id]` | Host detail + coaching notes | admin | **NEW** | S13g1 | health board | 2 | ≤ 170 | `coaching_note` |
| `/admin/hosts/[id]/view/…` | **View as host** (read-only, banner) | admin | **NEW** | S13g1 | host detail | 3 | host route's own size + banner ≤ 2 | `audit_log` rows |
| `/admin/featured` | Featured (rotating, rule shown) | admin | **NEW** | S13g1 | admin nav › Pages & hosts | 1 | ≤ 165 | `featured_slot` |
| `/admin/broadcast` | Broadcast to hosts (share text + in-app notice) | admin | **NEW** | S13g1 | admin nav › Pages & hosts | 1 | ≤ 165 | `host_notice` |
| `/admin/content` (+ `/kits`, `/templates`, `/categories`, `/fssai-guide`) | Content manager, rest of 6.4 | admin | **NEW** | S13g2 | admin nav › Content | 1–2 | ≤ 170 | `content_block` |
| `/admin/reports/rwa` | RWA monthly report (PDF) | admin | **NEW** | S12d | admin nav › Demand & logs | 1 | ≤ 160 / PDF built on the server, 0 KB | none (counts only) |
| — | **Reserved, not designed (lawyer-gated, S13h):** class photos (4.10) · CCTV guide (4.15) · co-parent (5.3) · substitute host · public review text | — | reserved | S13h | — | — | — | — |

#### B.1b Every existing route (126, from `src/app/**`)
| Route | Screen | Who | Tag | Segment | Reached from | Taps | KB today | What changes |
|---|---|---|---|---|---|---|---|---|
| `/activities/[enrollment]` | Parent class page | parent | **WEAKER** | S13b | My activities | 2 | 168.4 | already 4.1 screens: S13b Progress (level · badges) and S13d certificates go in ONE folded "Progress" section; S13e "Rate this class" row once |
| `/activities` | My activities | resident, parent | **WEAKER** | S13f | tab | 1 | 166.4 | S13f: "This week" strip on top; S13d: RSVP’d events listed |
| `/ideas/[slug]` | · | anyone | **EXISTS** | — | · | · | 155.0 | no change |
| `/ideas/disclaimer` | · | anyone | **EXISTS** | — | · | · | 154.9 | no change |
| `/ideas` | Ideas to host | resident | **WEAKER** | S13f | Profile / empty states | 2 | 155.0 | S13f: demand counts by term (+ tower at ≥ 3) |
| `/` | Home | guest, resident | **WEAKER** | S13f | tab | 0 | 160.9 | S13f/S13d: Discover Yourself card (signed in) + Events chip; feed shows event cards. Keep ≤ 1 new card above the feed |
| `/profile/alerts` | · | resident, host | **EXISTS** | — | · | · | 156.3 | no change |
| `/profile/consents` | · | resident, host | **EXISTS** | — | · | · | 155.1 | no change |
| `/profile/data/export` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/profile/data` | · | resident, host | **EXISTS** | — | · | · | 155.0 | no change |
| `/profile/delete` | · | resident, host | **EXISTS** | — | · | · | 155.0 | no change |
| `/profile/flat` | · | resident, host | **EXISTS** | — | · | · | 160.5 | no change |
| `/profile/help` | · | resident, host | **EXISTS** | — | · | · | 158.9 | no change |
| `/profile/legal` | · | resident, host | **EXISTS** | — | · | · | 155.0 | no change |
| `/profile/name` | · | resident, host | **EXISTS** | — | · | · | 159.7 | no change |
| `/profile` | Profile | resident (+ host in resident view) | **WEAKER** | S-IA build | tab | 1 | 163.1 | S-IA build: host-only rows (How it’s going, Tips, Advanced card) move to /host/more; account groups stay |
| `/profile/settings` | · | resident, host | **EXISTS** | — | · | · | 157.4 | no change |
| `/saved` | · | anyone | **EXISTS** | — | · | · | 155.1 | no change |
| `/search` | Search | guest, resident | **WEAKER** | S13f | Home | 1 | 156.7 | S13f: "What neighbours are asking for" shows tower only at ≥ 3 requests from it, never ages |
| `/updates` | · | anyone | **EXISTS** | — | · | · | 158.2 | no change |
| `/admin/audit` | · | admin | **EXISTS** | — | · | · | 154.6 | no change |
| `/admin/demand` | Demand | admin | **WEAKER** | S13g2 | admin nav | 1 | 154.6 | S13g2: "Draft an idea from this" (6.9) |
| `/admin/drafts/[id]` | · | admin | **EXISTS** | — | · | · | 165.8 | no change |
| `/admin/drafts/new` | · | admin | **EXISTS** | — | · | · | 165.0 | no change |
| `/admin/drafts` | · | admin | **EXISTS** | — | · | · | 154.6 | no change |
| `/admin/flats` | · | admin | **EXISTS** | — | · | · | 160.1 | no change |
| `/admin/fssai` | · | admin | **EXISTS** | — | · | · | 155.6 | no change |
| `/admin/grievances` | Grievances | admin | **WEAKER** | S13g2 | admin nav | 1 | 164.1 | S13g2: complaint notes + filter (6.8) |
| `/admin/ideas/[slug]` | · | admin | **EXISTS** | — | · | · | 154.6 | no change |
| `/admin/ideas` | Ideas (admin) | admin | **WEAKER** | S13g2 | admin nav | 1 | 154.6 | S13g2: kits / templates / categories / FSSAI guide join here (6.4) |
| `/admin/import` | · | admin | **EXISTS** | — | · | · | 165.6 | no change |
| `/admin/import/template` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/admin` | Admin home | admin | **WEAKER** | S13g | — | 0 | 155.6 | S13g: nav grouped (Inbox · Pages & hosts · Content · Demand & logs); health board tile |
| `/admin/pages` | Pages (admin) | admin | **WEAKER** | S13g1 | admin nav | 1 | 158.2 | S13g1: Featured toggle (6.3) + "View as host" (6.6) per page |
| `/admin/photos` | · | admin | **EXISTS** | — | · | · | 158.4 | no change |
| `/admin/reports` | · | admin | **EXISTS** | — | · | · | 154.6 | no change |
| `/admin/requests` | · | admin | **EXISTS** | — | · | · | 164.0 | no change |
| `/admin/tips/[slug]` | · | admin | **EXISTS** | — | · | · | 154.6 | no change |
| `/admin/tips` | · | admin | **EXISTS** | — | · | · | 154.6 | no change |
| `/again` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/api/auth/phone-event` | server endpoint (no screen) | system | **EXISTS** | — | · | · | — | no change |
| `/api/auth/sms-hook` | server endpoint (no screen) | system | **EXISTS** | — | · | · | — | no change |
| `/api/cron/verification-expiry` | server endpoint (no screen) | system | **EXISTS** | — | · | · | — | no change |
| `/api/csp-report` | server endpoint (no screen) | system | **EXISTS** | — | · | · | — | no change |
| `/api/feed-count` | server endpoint (no screen) | system | **EXISTS** | — | · | · | — | no change |
| `/api/message-wa` | server endpoint (no screen) | system | **EXISTS** | — | · | · | — | no change |
| `/auth/callback` | server endpoint (no screen) | system | **EXISTS** | — | · | · | — | no change |
| `/auth/google` | server endpoint (no screen) | system | **EXISTS** | — | · | · | — | no change |
| `/claim/[token]` | · | anyone | **EXISTS** | — | · | · | 159.7 | no change |
| `/contact` | · | anyone | **EXISTS** | — | · | · | 149.0 | no change |
| `/dev/ui` | component gallery | dev only | **EXISTS** | — | not linked | · | not in prod build | no change |
| `/host-agreement` | · | host | **EXISTS** | — | · | · | 149.0 | no change |
| `/host/agreement` | · | host | **EXISTS** | — | · | · | 154.9 | no change |
| `/host/attendance/[batch]/[date]` | Mark attendance | host | **EXISTS** | — | Today tile | 1 | 161.3 | gains nothing (no offer, no level marking, +0 B) |
| `/host/attendance/[batch]/[date]/tell` | · | host | **EXISTS** | — | · | · | 158.5 | no change |
| `/host/attendance` | · | host | **EXISTS** | — | · | · | 155.1 | no change |
| `/host/batches/[id]/add` | · | host | **EXISTS** | — | · | · | 164.5 | no change |
| `/host/batches/[id]/edit` | · | host | **EXISTS** | — | · | · | 164.6 | no change |
| `/host/batches/[id]` | Batch · Students | host | **WEAKER** | S13b | Today › Your classes | 1 | 165.0 | S13b: Levels row (tool On); S13c: Waitlist row + "Batch full" offer; Extra class for one student |
| `/host/batches/[id]/time` | · | host | **EXISTS** | — | · | · | 162.4 | no change |
| `/host/batches/export` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/host/batches/new` | · | host | **EXISTS** | — | · | · | 164.6 | no change |
| `/host/batches` | · | host | **EXISTS** | — | · | · | 157.3 | no change |
| `/host/bio` | · | host | **EXISTS** | — | · | · | 158.3 | no change |
| `/host/catalog/away` | · | host | **EXISTS** | — | · | · | 154.9 | no change |
| `/host/catalog/item` | · | host | **EXISTS** | — | · | · | 157.1 | no change |
| `/host/catalog/jobs/export` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/host/catalog/jobs/new` | · | host | **EXISTS** | — | · | · | 154.9 | no change |
| `/host/catalog/jobs` | · | host | **EXISTS** | — | · | · | 154.9 | no change |
| `/host/catalog` | · | host | **EXISTS** | — | · | · | 154.9 | no change |
| `/host/catalog/payments` | · | host | **EXISTS** | — | · | · | 159.8 | no change |
| `/host/catalog/share` | · | host | **EXISTS** | — | · | · | 156.4 | no change |
| `/host/fees/export` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/host/fees` | Fees | host | **WEAKER** | S13c | Today tile | 1 | 161.3 | S13c: Pause / pro-rata per child (tool On); pause offer row on a long leave |
| `/host/food/declaration` | · | host | **EXISTS** | — | · | · | 154.9 | no change |
| `/host/food/drop` | · | host | **EXISTS** | — | · | · | 154.9 | no change |
| `/host/food/fssai` | · | host | **EXISTS** | — | · | · | 154.9 | no change |
| `/host/food/menu/item` | · | host | **EXISTS** | — | · | · | 157.1 | no change |
| `/host/food/menu` | · | host | **EXISTS** | — | · | · | 154.9 | no change |
| `/host/food/message` | · | host | **EXISTS** | — | · | · | 156.4 | no change |
| `/host/food/orders/export` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/host/food/orders/new` | · | host | **EXISTS** | — | · | · | 154.9 | no change |
| `/host/food/orders` | · | host | **EXISTS** | — | · | · | 156.4 | no change |
| `/host/food/payments` | · | host | **EXISTS** | — | · | · | 159.8 | no change |
| `/host/food/tiffin` | · | host | **EXISTS** | — | · | · | 156.4 | no change |
| `/host/go/[batch]` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/host/insights` | How it’s going | host | **EXISTS** | — | More / Your page | 2 | 156.4 | row moves from Profile to /host/more |
| `/host/message` | Message | host | **WEAKER** | S13b | Today tile | 1 | 163.1 | S13b: "Families list" offer once (10+ families) |
| `/host/mobile` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/host` | Your page | host | **WEAKER** | S13e | host tab | 1 | 163.9 | S13e: ratings + facts card (private sub-scores link); poster link only when Poster tool On (as today). Footer links → "More" |
| `/host/pages` | · | host | **EXISTS** | — | · | · | 156.6 | no change |
| `/host/photos` | · | host | **EXISTS** | — | · | · | 158.1 | no change |
| `/host/poster` | · | host | **EXISTS** | — | · | · | 160.8 | no change |
| `/host/publish` | · | host | **EXISTS** | — | · | · | 162.7 | no change |
| `/host/qr` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/host/states` | · | host | **EXISTS** | — | · | · | 157.5 | no change |
| `/host/tips` | Tips | host | **EXISTS** | — | More | 2 | 154.9 | row moves to /host/more › Grow |
| `/host/today/add` | · | host | **EXISTS** | — | · | · | 155.1 | no change |
| `/host/today/extra` | Extra class | host | **WEAKER** | S13c | Your classes card | 1 | 157.0 | S13c: "For one student" + "Second class today" choices (tools On) |
| `/host/today` | Host Today | host | **EXISTS** | — | host tab | 0 | 160.3 | 3 tiles unchanged, nothing new; the ONE existing nudge slot may carry one offer (0 B JS) |
| `/host/trial` | · | host | **EXISTS** | — | · | · | 156.8 | no change |
| `/host/trials` | · | host | **EXISTS** | — | · | · | 158.5 | no change |
| `/host/when` | · | host | **EXISTS** | — | · | · | 160.2 | no change |
| `/join/[token]/mobile` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/join/[token]` | · | anyone | **EXISTS** | — | · | · | 155.9 | no change |
| `/language` | · | guest | **EXISTS** | — | · | · | 147.5 | no change |
| `/onboarding/host` | · | guest | **EXISTS** | — | · | · | 164.0 | no change |
| `/onboarding` | · | guest | **EXISTS** | — | · | · | 152.3 | no change |
| `/onboarding/resident` | · | guest | **EXISTS** | — | · | · | 159.6 | no change |
| `/p/[code]/[[...slug]]` | Public listing page | anyone | **WEAKER** | S13e | link / feed | — | 158.9 | S13e stars (≥ 5), facts/milestones, "N neighbours recommend"; S13d RSVP sheet on event pages (on tap). Each new block server-rendered |
| `/privacy` | · | anyone | **EXISTS** | — | · | · | 149.0 | no change |
| `/report/[code]` | · | anyone | **EXISTS** | — | · | · | 152.3 | no change |
| `/signin/consent` | · | guest | **EXISTS** | — | · | · | 158.0 | no change |
| `/signin/continue` | · | guest | **EXISTS** | — | · | · | 146.9 | no change |
| `/signin/email` | · | guest | **EXISTS** | — | · | · | 158.8 | no change |
| `/signin/finish` | · | guest | **EXISTS** | — | · | · | 151.4 | no change |
| `/signin/mobile` | · | guest | **EXISTS** | — | · | · | 160.1 | no change |
| `/signin/name` | · | guest | **EXISTS** | — | · | · | 157.1 | no change |
| `/signin` | · | guest | **EXISTS** | — | · | · | 153.9 | no change |
| `/signin/phone` | · | guest | **EXISTS** | — | · | · | 159.9 | no change |
| `/signin/updated` | · | guest | **EXISTS** | — | · | · | 152.4 | no change |
| `/terms` | · | anyone | **EXISTS** | — | · | · | 149.0 | no change |
| `/tiffin/[token]` | · | anyone | **EXISTS** | — | · | · | 152.3 | no change |
| `/trial/mobile` | download / redirect (no screen) | as parent screen | **EXISTS** | — | · | · | — | no change |
| `/welcome` | · | guest | **EXISTS** | — | · | · | 155.9 | no change |
| `/~offline` | · | anyone | **EXISTS** | — | · | · | 151.0 | no change |

**Counts:** 126 existing routes → **17 WEAKER** (each with its fix above), 109 EXISTS, 0 removed. **28 NEW** screens/sheets/sections + 5 reserved lines. No existing route moves; `/profile` stays for everyone, it only loses the 3 host-only blocks.

### B.2 The new trees
```
HOST (host view; bar = Today · Your page · More)
Today (/host/today)          UNCHANGED: 3 tiles · trials card · Your classes · one offer slot (existing nudge)
  ├─ Your classes card › Students (/host/batches/[id])
  │     ├─ Levels & badges ............... [Levels & badges On]  /host/batches/[id]/levels      S13b
  │     ├─ Waitlist ...................... [Scheduling On]      /host/batches/[id]/waitlist    S13c
  │     └─ Batch full → offer "Keep a waitlist?" (once)
  ├─ Your classes card › Extra class (/host/today/extra)
  │     └─ + "For one student" · "Second class today" [Scheduling On]                         S13c
  └─ Fees tile › child › Pause / pro-rata sheet [Scheduling On]                                S13c
Event page Today (separate component)  RSVPs · Payments · Message                             S13d1
Your page (/host)            as today; + Ratings & facts card (live, ≥ 1 rating) S13e; footer "Profile and settings" → "More"
More (/host/more)                                                                               S-IA build
  YOUR BUSINESS
    Your page · Switch page / make another            (today: Profile page card)
    How it's going                                    (moved from Profile)
  GROW
    Tips                                              (moved from Profile)
    Poster and QR code ........ [Poster On]           (today: Your page link only)
    Campaign text ............. [Families list & campaigns On]              S13b
    Your ratings .............. shows once the page has its first rating     S13e
  FAMILIES & EVENTS            (group hidden while all its tools are Off)
    Families list ............. [Families list & campaigns On]              S13b
    Your events ............... [Events On; always for event pages]          S13d1
  HELP & ACCOUNT
    More tools  (n on)  → /host/more/tools                                   S-IA build
    Edit profile · Switch to resident view
    Tower · Bigger text · Settings
    Download my data · What you agreed to · Delete my account · Terms & privacy
    Help, complaints & terms · Need help? · Sign out
  More tools (/host/more/tools): one switch per group, each one line + one example
    Discounts · Per-class and one-time fees · Poster and QR code              (today's 3, unchanged)
    Levels & badges · Families list & campaigns · Scheduling · Events         (new, all Off)

RESIDENT (bar = Home · Saved · My activities · Profile; NO 5th tab)
Home (/)               search · Discover Yourself card (signed in, until done or dismissed) · chips + **Events** · feed (event cards)
Saved                  unchanged
My activities          **This week** strip (classes, events RSVP'd, orders due) · then today's lists
  └─ class (/activities/[enrollment]) → PARENT block below
Profile                as today minus host rows (How it's going, Tips, Advanced move to /host/more)
Listing page (/p/…)    + stars ≥ 5 · facts & milestones · "N neighbours recommend" · Recommend sheet · RSVP sheet (event pages)
/discover              Discover Yourself (questions → suggestions from live pages only)                S13f

PARENT (inside My activities › a class; only that child's parent ever sees this)
Class page
  ├─ class card · Tell the host · Fees · This month     (unchanged order)
  ├─ Progress  [folded; shows only when the host uses Levels & badges or an event result exists]
  │     Level: "Bharatanatyam · Level 2 since Nov"   Badges: facts only   Certificates: "Took part in…, Dec 2026"
  ├─ Rate this class  (row, once, after 30 days enrolled; later "Change your rating")             S13e
  └─ Last 90 days (current month open, older folded, as today)

ADMIN (desktop; nav grouped: 14 flat links → 4 groups, 22 links)
  INBOX            Home · Flats · FSSAI · Photos · Reports · Grievances (+ notes, filter 6.8) · Requests
  PAGES & HOSTS    Pages (+ Featured toggle, View as host) · Host health 6.1 (→ host detail: coaching notes 6.2 · View as host 6.6) · Featured 6.3 · Broadcast 6.5
  CONTENT          Drafts · Import · Ideas · Tips · Kits · Templates · Categories · FSSAI guide (6.4)
  DEMAND & LOGS    Demand (+ "Draft an idea" 6.9) · RWA report (1.4) · Audit log
  (6.7 messaging spend: DROPPED, nothing to measure without a WhatsApp API)
```

### B.3 Advanced-Off map
| Group (one switch) | Tools inside | Hidden while Off | Default | How it turns on |
|---|---|---|---|---|
| Discounts *(exists)* | 4 discount kinds | discount part of the student sheet | Off new / On if used | More tools · S10d nudge |
| Per-class and one-time fees *(exists)* | fee type chips | "How is it paid?" chips | same | More tools · nudge |
| Poster and QR code *(exists)* | poster, QR, Create with AI | Poster link (Your page) and row (More › Grow) | same | More tools · nudge |
| **Levels & badges** | 4.1 levels · 4.9 child badges | Levels row on Students, Progress section for parents | **Off** | More tools · offer O2 |
| **Families list & campaigns** | 4.2 mini CRM · 4.3 campaign text | Families + Campaign rows | **Off** | More tools · offer O4 |
| **Scheduling** | 4.16 waitlist · 4.17 pause/pro-rata · 4.18 extra for one student · 3.3 second class today | Waitlist row, Pause sheet, the 2 extra-class choices | **Off** | More tools · offers O1, O3 |
| **Events** | 4.5 events + RSVP · 4.21 workshops/camps · 4.6 competitions + certificates · 4.11 clubhouse | Your events row | **Off** (always On for event pages: it is their page type) | More tools · offer O5 |
| *(not a switch)* Ratings 4.7/10.3, facts 10.4, "Most loved" fact 4.8, endorsements 5.4 | resident-facing trust facts | — | **platform-wide** once S13e ships | — |

**Why ratings are not a host switch (a decision not in the brief):** a host who could switch ratings Off could hide a bad average, which defeats the point for residents. Stars already stay hidden below 5 ratings, and sub-scores are private to the host. Her own *Your ratings* screen appears in More once there is one rating. If you want ratings opt-in per host instead, say so in Q3.

**Rows a host sees in More (row = one tappable line, switch or button):**
| Host | Today (`/profile`) | After (`/host/more`) |
|---|---|---|
| **Basic host at launch** (class page, all new tools Off) | **20** (3.2 screens at 320 px) | **16** (about 2.4 screens; the 3 Advanced switches move to More tools) |
| **All-on host** | — | **21** (+ Poster, Campaign text, Your ratings, Families list, Your events) |
| Basic **food / service** host | 17 (no Advanced card) | 16 |

**Where the switches are stored (Q3 detail):** today's 3 live in `profile_feature`, whose `feature` column has a fixed `check (feature in ('discounts','fee_types','poster','nudge'))`. Adding names means dropping and re-adding that check: not a DROP of data, but it is a DROP in the migration, which segment rule 2 forbids. **Recommended: a new table `host_tool (profile_id, tool, enabled, offer_state)`** for the 4 new groups and the offers' "Not now" memory; the 3 old switches stay where they are. Cost: `loadFeatures()` reads two tables in one function (same round trip).

### B.4 One-time offers
Rules for all: **never on Mark attendance; never more than one offer on a screen; server-rendered (a form post like today's `dismissNudge`, 0 B JS); "Turn on" switches on only that group; "Not now" hides it for 30 days; shown at most twice per page, then never again; nothing about other hosts.**
| # | When (computed from her own records) | Offer text (EN, lean) | Where | "Not now" |
|---|---|---|---|---|
| O0 *(exists)* | page 28+ days old AND attendance on 8+ days | "Want more tools?" → More tools | Today's existing nudge slot | gone for good (as today) |
| O1 | a batch reaches its seat limit, or Enrol is refused as full | "{batch} is full. Keep a waitlist?" | that batch's Students page; Trial requests after a full Enrol | 30 days, that batch |
| O2 | 4+ classes of one batch marked, Levels never used | "Track each student's level?" | that batch's Students page | 30 days |
| O3 | a parent's leave covers 7+ days in this fee month | "Riya is away 9 days. Pause her fee?" | the child's row on Fees | that leave only |
| O4 | 10+ families (enrolled + trial requests, all time) | "Keep notes on families who asked?" | Message screen, top | 30 days |
| O5 | 2 extra classes saved in 30 days | "Run a one-off workshop or camp?" | Extra class, after Save | 30 days |
Today itself gets nothing new: if O0 is due it shows; otherwise O1–O5 never use Today's slot (they live on the screen where the moment happens). Mark attendance never shows one.

### B.5 Resident and parent side (Q4: no 5th tab)
- **Built 23 Dec 2026 (S13g1), smaller than this plan:** only the host board (6.1), with counts and three flags, no score. Featured (6.3), View as host (6.6), host detail and coaching notes (6.2) and the message to all hosts (6.5) wait until after launch. S13g1 also covers a cancelled class with a free trial in it.
- **Built 23 Dec 2026 (S13f), changed from this plan:** no tiffin or order lines; the strip hides when it would only repeat one card; Discover Yourself waits until after launch (and should suggest **ideas to host**, not live pages).
- **This week (5.2):** a strip at the top of My activities: each line one fact ("Thu 4:30 PM · Chess · Riya", "Sat · Diwali workshop · going", "Fri · Tiffin due"). Nothing new on Home.
- **Events + RSVP (4.5, 4.21):** a 4th chip **Events** on Home (Hindi "इवेंट" is short; checked at 320 px Bigger text in the sketch); event cards in the feed as today's listing cards with the date first; RSVP is a sheet on the event page (on tap). Paid events: UPI link to the host's own ID + "mark paid", same as fees (P5). No ticketing.
- **Discover Yourself (5.1):** one Home card for signed-in residents, under search, until they finish or tap "Not now"; `/discover` asks 4–5 tap questions, suggests only live pages. Answers are optional and deletable.
- **Ratings (4.7/10.3):** "Rate this class" row on the parent's class page after 30 days enrolled; overall stars public at ≥ 5; sub-scores private to the host; no review text (lawyer-gated).
- **Endorsements (5.4):** "Recommend" on a listing page for signed-in residents with a confirmed flat, not their own page; shows as the fact "5 neighbours recommend". Never ranked, never names.
- **Most loved (4.8):** the fact "4.6★ from 12 parents" on the card and page (≥ 5 ratings). No badge name.
- **Facts & milestones (10.4):** "Running on Aangan since Mar 2026", "120 classes held" (counted from attendance), server-rendered.
- **Certificates (4.6) and child badges (4.9):** only inside the child's own class page › Progress, first name only, seen by that child's parent only. No public results list.
- **Demand board (5.5):** search-focus list and the Ideas page show term + count; tower only when 3+ requests come from it; never ages.

### B.6 Admin console
Nav becomes 4 labelled groups (B.2). **View as host (6.6):** opens the host's screens read-only under `/admin/hosts/[id]/view/…`; a red bar "Viewing as {host} · read-only · Exit" fixed at the top that never scrolls away; every open writes `audit_log` (who, which host, which screen, when); any save button is disabled server-side, not just hidden. **Featured (6.3):** a labelled "Featured" row on Home, rotating weekly through pages that meet a written rule shown to hosts in Help (live 30+ days, no open report); never "best". **Broadcast (6.5):** composes share text + an in-app notice on host Today's existing notice line (not a new card), no bulk WhatsApp.

### B.7 Tap counts, before → after
**Part A jobs:**
| # | Job | Before | After | |
|---|---|---|---|---|
| 1 | Mark attendance | 1 | 1 | |
| 2 | Mark a fee paid | 2 | 2 | |
| 3 | Message parents | 1 | 1 | |
| 4 | Extra class | 2 | 2 | |
| 5 | Accept a trial | 2 | 2 | |
| 6 | Log a job | 1 | 1 | |
| 7 | Share my page | 2 / 1 | 2 / 1 | |
| 8 | How it's going | 2 | 2 | More › Your business |
| 9 | Tips | 2 | 2 | More › Grow |
| 10 | **Turn a tool on** | **2** | **3** (1 from an offer) | **only breach**: rare, inside ≤ 3 |
| 11 | Switch to parent view | 2 | 2 | More › Help & account |
| 12 | Find a class | 2 | 2 | |
| 13 | See my child's attendance | 2 | 2 | |
| 14 | Download my data | 2 | 2 | account rows stay on host More |
| 15 | Report a page | 1 | 1 | |

**New tools:**
| Tool | How often | Taps | Path |
|---|---|---|---|
| Waitlist (4.16) | weekly | 2 | Your classes › Students › Waitlist |
| Pause / pro-rata (4.17) | monthly | 2 | Fees › child › Pause |
| Extra class for one student (4.18) | weekly | 2 | Your classes › Extra class › For one student |
| Second class today (3.3) | weekly | 2 | Your classes › Extra class › Second class today |
| Mark levels (4.1) | monthly | 2 | Students › Levels |
| Give a badge (4.9) | monthly | 3 | Students › Levels › child |
| Families list (4.2) | weekly | 2 | More › Families list |
| Campaign text (4.3) | monthly | 3 | More › Campaign text › Share |
| New event / workshop (4.5, 4.21) | monthly | 3 | More › Your events › New |
| RSVPs (event page) | daily near the date | 1 | event-page Today tile |
| Results + certificates (4.6) | rare | 3 | More › Your events › event |
| Clubhouse request (4.11) | rare | 3 | More › Your events › Ask for the clubhouse |
| Your ratings (4.7) | monthly | 2 | More › Your ratings (or Your page card) |
| Resident: RSVP | — | 2 | Home › Events chip › card › RSVP on the page (+1) = 3 |
| Resident: This week | — | 1 | My activities |
| Resident: Discover Yourself | — | 1 | Home card |
| Parent: rate a class | — | 3 | My activities › class › Rate |
| Parent: see level / certificate | — | 3 | My activities › class › Progress |
| Resident: recommend a host | — | 1 from the page | |
| Admin: host health | — | 1 | nav |
All weekly ≤ 2, monthly/rare ≤ 3.

### B.8 Page budget
Today (`2b2477f`, gzip): shared base **149.9 KB**; largest route `/activities/[enrollment]` **168.4**; Mark attendance **161.3**; host Today **160.3**; `/profile` **163.1**; `/host` **163.9**; `/` **160.9**; `/p/…` **158.9**; `/activities` **166.4**. Full list in B.1b.
- **Mark attendance and host Today: +0 B.** Offers are server-rendered forms; event-page Today is its own component (as Food Today) so class Today doesn't load it.
- **Watch item:** `/activities/[enrollment]` is already 168.4 of 170. Progress and Rate must be server-rendered (`<details>`, no client code) and the Rate sheet loads on tap. If it would cross 170, the 90-day list's client part is split first (S13b's job, measured before/after).
- `/activities` 166.4: This week strip must be server-only (+0 client).
- Every NEW route: first load ≤ the budget in B.1a (all ≤ 165 except admin ≤ 170); each sheet its own on-tap chunk ≤ 30 KB (budgets above are tighter), usable < 300 ms on Pixel 5 Fast 4G + 4× CPU.
- `/host/more`: reuses Profile's server pieces; budget ≤ 163 (Profile today 163.1, and More has no follows list).

### B.9 Data each tool adds (for S12d and for each build segment)
| Tool | Table (idea) | Personal? | Child data? | Who reads | Keep for | Privacy line | Lawyer row? |
|---|---|---|---|---|---|---|---|
| Tool switches + offers | `host_tool` | yes (host's choices) | no | the host | while account lives | no (settings) | no |
| 4.1 levels | `student_level` | yes | **yes** | host + that child's parent | while enrolled + 1 year (as attendance) | yes | yes (new child data) |
| 4.9 badges | `child_badge` | yes | **yes** | host + that child's parent | same | yes | yes |
| 4.2 families list | `family_note` | yes (parent name, notes) | maybe (notes) | host only | until deleted / host leaves; 1 year idle | yes ("hosts can keep notes") | yes |
| 4.3 campaigns | `campaign` | no (text) | no | host | until deleted | no | no |
| 4.16 waitlist | `waitlist_entry` | yes | yes (first name + age band) | host + that parent | 90 days after it closes | yes | no (same as trials) |
| 4.17 pause | `fee_pause` | yes | yes (enrolment) | host + parent | as fees (Excel) | yes | no |
| 4.18 / 3.3 | `extra_session_student`, `batch_extra_slot`, `attendance_extra` (Q2) | yes | yes | as attendance | as attendance | no new line (attendance) | no |
| 4.5/4.21 events | `event`, `event_rsvp` | yes (who's going) | RSVP may name children (first name) | host + the RSVPer | 90 days after the event | yes | yes (event headcounts by tower) |
| 4.6 results | `event_result` | yes | **yes** | host + that child's parent | 1 year | yes | yes (certificates wording, P8) |
| 4.11 clubhouse | `clubhouse_request` | yes (host) | no | host + admin | 1 year | yes | no |
| 4.7 ratings | `rating` (overall + sub-scores) | yes | no | public: average ≥ 5; host: sub-scores; admin | while page lives | yes | yes (harassment/defamation) |
| 5.4 endorsements | `endorsement` | yes | no | public: count only | while both accounts live | yes | maybe |
| 5.1 Discover | `discover_answer` | yes | maybe (ages, if asked: **don't ask**) | the resident | until deleted; 1 year idle | yes | no |
| 5.5 demand tower | (existing `demand`) | no new | never ages | public counts | as today | no | no |
| 6.2 coaching notes | `coaching_note` | yes (about the host) | no | admin only | 2 years | yes (host can ask) | yes |
| 6.3 featured | `featured_slot` | no | no | public | 1 year | no | no |
| 6.5 broadcast | `host_notice` | no | no | hosts | 1 year | no | no |
| 6.6 view as host | `audit_log` rows | yes | yes (sees what host sees) | admin | as audit log | yes ("admins may view your host screens to help, logged") | **yes** |
| 6.8 complaint notes | `grievance_note` | yes | maybe | admin | as grievance | no (same purpose) | no |
| 1.4 RWA report | none (counts) | no | no (tower counts ≥ 3 only) | admin → RWA | — | yes (what RWA sees) | yes |
**Recommendation:** each segment ships its own table's RLS test, Download-my-data rows, deletion, retention job and Privacy line (as the S11/S12 segments did). S12d then checks them; it doesn't write them.

### B.10 3.3 · Second class on the same day (answers Q2)
**What blocks it today (checked in the migrations):**
1. `batch_extra_session` is `unique (batch_id, session_date)` (S10b): one extra class per batch per date.
2. **`attendance` is `unique (enrollment_id, session_date)` (S6a): a child can have only one mark per day in a batch.** The brief's default (a new extra-session table) fixes (1) but not (2): the second class's attendance has nowhere to go.

**Options:**
| | A · Additive (recommended) | B · Drop 2 unique rules | C · Second class = its own batch |
|---|---|---|---|
| How | new `batch_extra_slot` (batch, date, start, end; no unique on date) + new `attendance_extra` (enrollment, slot, status, reason) | add a `slot` column; replace both uniques with `(…, session_date, slot)` | host makes "Chess · evening" as a 2nd batch with the same students |
| Rule 2 | holds | **breaks** (needs your OK + fresh-DB test of every attendance/fee query) | holds, no DB change |
| Attendance | Mark attendance for the 2nd slot writes `attendance_extra`; the screen itself unchanged (same component, different save target) | one table | separate list |
| Fees | monthly fee unchanged; per-class fee counts both marks (fees query sums both tables) | counts both | 2nd fee unless Discount |
| Parent alerts | "2nd class today · 6–7 PM" uses the existing extra-class alert text with the time | same | separate batch alerts |
| Cost | every read of attendance (parent 90 days, This month, insights, monthly summary, Excel, RWA report, attendance pgTAP) unions 2 tables: ~8 queries | ~8 queries change their unique key logic | none, but double enrolment and double fees is wrong for parents |
**Recommendation: A**, done in S13c with one SQL view `attendance_all` so the 8 readers change once.

### B.11 Hindi and Bigger text
Group names (go into `messages/*.json` only in S-IA build), measured in the sketch at 320 px with Bigger text:
| EN | HI (Devanagari Hinglish, glossary words) | EN chars → HI chars |
|---|---|---|
| Your business | आपका काम | 13 → 8 |
| Grow | काम बढ़ाएँ | 4 → 10 (+150 %: a heading, one line, fits) |
| Families & events | परिवार और इवेंट | 17 → 15 |
| Help & account | मदद और अकाउंट | 14 → 13 |
| More tools | और टूल | 10 → 6 |
| Levels & badges | लेवल और बैज | 15 → 11 |
| Families list & campaigns | परिवारों की लिस्ट और मैसेज | 25 → 26 (2 lines at Bigger text; allowed, wraps whole words) |
| Scheduling | क्लास शेड्यूल | 10 → 12 |
| Events (chip) | इवेंट | 6 → 5 |
| This week | इस हफ़्ते | 9 → 8 |
| Progress | प्रोग्रेस | 8 → 8 |
Every new label is drawn in Hindi with Bigger text (1.2×) at 320 px in the sketches (`ia-shots/after/*-hi-big-320.png`): page width stays 320 on all 10 shots (no sideways scroll), no word breaks. The real check with the app's fonts happens in each build segment (rule 8).

### B.12 Sketches (low-fi, 320 px)
`docs/plans/ia-shots/after/`: (1) host More, basic at launch · (2) More tools · (3) offer O1 on a full batch · (4) parent class page with Progress folded · (5) resident event card + Home chips. Each in English and in Hindi with Bigger text (10 shots). The bottom bar shows half-way down long full-page shots: a screenshot artefact, as in the before shots. Plain HTML (`ia-shots/after/sketches.html`), not the app's components: layout and order only.

### B.13 Road map (confirmed, 2 adjustments)
| # | Segment | Builds (screens) | KB it may spend | Size |
|---|---|---|---|---|
| 0 | **S-IA build** | `/host/more` (grouped), `/host/more/tools` (4 new switches, all Off; nothing behind them yet, so hidden rows), `host_tool` table, host bar More → `/host/more`, host rows leave `/profile`, Your page footer link, Today nudge target, admin nav groups | `/host/more` ≤ 163; Profile must shrink | M |
| 1 | S13b · Levels, badges, CRM, campaigns | levels screen, Progress section, families list, campaign text, offers O2 + O4 | `/activities/[enrollment]` +0 client (watch item) | L |
| 2 | S13c · Scheduling | waitlist, pause sheet, extra-class choices, Q2 tables + `attendance_all` view, offers O1 + O3 | Fees +0 first load | L |
| 3a | S13d1 · Events | events list/form, RSVP sheet, event-page Today, Events chip, offer O5 | `/` +≤ 1 | L |
| 3b | S13d2 · Competitions + clubhouse | results + certificates, clubhouse request | ≤ 162 | L |
| 4 | S13e · Trust | ratings (sheet, host screen), facts & milestones, "Most loved" fact, Recommend | `/p` +≤ 1 first load | L |
| 5 | S13f · Families + supply | This week, Discover Yourself, demand tower | `/activities` +0 client | M |
| 6a | S13g1 · Admin | host health, host detail + notes, View as host, Featured, Broadcast | admin only | L |
| 6b | S13g2 · Admin | content manager (6.4), complaint notes (6.8), demand → idea (6.9) | admin only | L |
| 7 | S12d · Hardening | RWA PDF; **audit** of export/deletion/retention/Privacy per table (written in 1–6); RLS audit; Hindi; speed | — | M |
**Adjustment 1:** privacy pieces move into each build segment (see B.9). **Adjustment 2:** event pages get their own Today in S13d1. **Timebox check:** 10 segments from 22 Dec to ~10 Jan is about 1 every 2 days; the recent pace (5 merges on 21 Dec alone, several small) makes it possible, but the L segments are 2–3× S-TEST. If S13d2 or S13g2 slips, they are the natural ones to leave Off at launch.

### B.14 Steelman: the strongest case against this IA
**"A 16–21 row More is still a menu nobody reads; hosts won't find tools, so building 25 features is wasted."** Evidence for it: S13a's How it's going sits in More and Your page; we have no data on whether anyone opens it.
**Answer:** (1) More is not the main way in: tools reach hosts through the 6 offers at the moment they matter, and the weekly ones sit on the screen of the job (Students, Fees, Extra class), ≤ 2 taps from Today. (2) Groups put host rows first, account rows last; the basic host's list is *shorter* than today. (3) Measure, don't guess: S-IA build adds one PostHog event per More row tap (adapter exists), read at the pre-launch audit; a row nobody taps in the pilot moves to More tools.
**Second case: "Off by default means nobody ever turns them on; you're building 25 features for ~0 users."** That is real. The offers are the mitigation; the honest fallback is the timebox: if a group isn't built by ~10 Jan, it stays Off, which costs nothing.
**Third case: "/host/more duplicates Profile's account rows: two places to maintain."** True; mitigated by one shared server component (`AccountGroups`) used by both screens, tested once.

### B.15 Decisions not in the brief
1. Attendance unique rule is the real 3.3 blocker (B.10). 2. `host_tool` table instead of widening `profile_feature`'s check (B.3). 3. Ratings are platform-wide, not a host switch (B.3). 4. Account rows stay on host More so no basic job gets longer (B.7). 5. Event pages get their own Today (B.13). 6. Privacy pieces ship per segment (B.9). 7. Offers never use Today's slot except the existing O0 (B.4). 8. Discover Yourself never asks children's ages (B.9). 9. S-DOMAIN had already merged; recorded in Step 0.
