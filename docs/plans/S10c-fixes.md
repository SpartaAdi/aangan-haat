# S10c · Fixes from Aditya's 13 Dec phone test — plan

Branch `seg/s10c` from `origin/main` (`094f112`, all checks green on 13 Dec). One PR, one green commit per part. **Paid cost: ₹0** (no new services, no new plan tiers).

Status: **waiting for Aditya's answers** (Q1–Q5 + "alert OK / alert FAIL").

## What I found in the code (changes the plan)
- **A new host builds the page before signing in.** The "Where" step (`HostJourney.tsx`) runs while signed out; the draft is saved at sign-in (`signin/actions.ts` › `business` insert with `tower_id`). Flats are confirmed later, by an admin (`verification_decide` sets `flat_status = 'verified'` and `tower_id` from the flat). So for almost every new host the flat is *not* confirmed at "Where" time: the picker stays, with the line "We'll match this to your flat once it's confirmed". The real fix for live pages is the server rule + the Q1 card.
- **Page location is written straight to the table** (column grants + RLS), not through a function. The server-side rule is therefore a `before insert or update` trigger on `business` that only fires when `tower_id` or `location_kind` changes, so existing mismatched rows (Chess = A3) keep working until the host taps the Q1 card. No screen edits a page's location after creation today (`updatePage` only edits the bio).
- **Mic:** `MicButton` does `await import("./speech")` and only then `new Ctor(); start()`. On WebKit that likely loses the tap's user gesture. The status line is `sr-only`; a second tap while listening does nothing.
- **Age:** `batch.age_band` is read by 10 migrations' worth of functions and ~33 source files. Part F is the biggest part.

## Screens touched
| Screen | Tag | Change |
|---|---|---|
| Page creation › Where (signed in, flat confirmed: "another page") | WEAKER → fixed | Chips "At my home (Tower B2)" / "Clubhouse"; no tower picker |
| Page creation › Where (signed out / not confirmed) | EXISTS | Picker kept + one line |
| Your page (`/host`) | NEW card | Q1 one-time card |
| Cancel one day / Change time / Holiday (`/host/batches/[id]/time`) | WEAKER → fixed | ← goes back to Message when opened from Message |
| Public class page signed in | WEAKER → fixed | ← in the top bar |
| Mark attendance | EXISTS + chip | "Not marked" chip in the reason row (on-tap chunk) |
| Phone alerts card | EXISTS + button/line | "Send me a test alert"; "another account" line |
| Search box (Home) | WEAKER → fixed | Visible listening / failed lines; tap again = stop |
| Edit batch | EXISTS + picker | From / to age |
| Feed card, class page, My activities, Excel | EXISTS | "Ages 5–10" |
| Parent's accepted-trial card | EXISTS + button | "WhatsApp {host}" |
| `/admin/demand` | EXISTS + button | Delete with reason |
| `/admin/audit` | EXISTS | Complete action filter |

## Migration (one file, additive only)
`20261221100000_s10c_fixes.sql`
- `batch.age_band_to text null` (same check list; not `adults`; not earlier than `age_band`).
- `private.business_tower_guard()` trigger: refuses a `tower` location whose tower ≠ the owner's tower when the owner's flat is verified; clubhouse always allowed; only when the location columns change.
- New functions: `host_page_location_fix(page, 'mine'|'clubhouse')`, `push_test_target(endpoint)`, `admin_demand_delete(id, reason)` (fresh code), each writing `audit_log` (ids/codes only).
- `create or replace` (add keys only): `batch_save`, `trial_request` band check, discovery filter/feed, public page batches, `my_classes`, `attendance_*` where the band is shown, Excel export reader.
- No drop, rename or row rewrite. Tested with `supabase db reset` + full pgTAP before the first push.

## Tests
pgTAP: tower guard (other tower refused for a verified host; clubhouse allowed; unverified unchanged; existing rows untouched), fix RPC owner-only + audit, clear mark lowers the per-class due + no push row, test-alert RPC caller-only + 5/day, age range save/check/trial/filter, demand delete (non-admin refused, row gone, audit has no text), audit action list complete. e2e `tests/e2e/s10c-fixes.spec.ts` S10c-1 … S10c-11, both phones. Unit: test payload has no names; nextMark/clear.

## Perf
Before/after with `node scripts/perf/bundle-report.mjs`. Host Today, Mark attendance and Home first load must not grow.
