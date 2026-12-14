# S10c · Fixes from Aditya's 13 Dec phone test — plan (final)

Branch `seg/s10c` from `origin/main` (`094f112`, all checks green on 13 Dec). One PR, one commit per part. **Paid cost: ₹0** (no new services, no new plan tiers).

**Aditya's answers (13 Dec):** "Defaults for Q1–Q5. Part F last, as its own commit. Database changes must be additive only (no drops, renames, or NOT NULL on existing columns), because Production shares the database. If Part F needs anything else, stop and move it to S10d." Phone-alert retest: **"alert FAIL"** (so Part G went deep).

- Q1 tower card: never rewrite silently; Your page shows "Your page says Tower A3. Your flat is in Tower B2. [Use B2] [It's at the clubhouse]". Confirmed = an admin approved the flat.
- Q2 age range: From / To pickers, "Ages 5–10" (**moved to S10d**, see below).
- Q3 clear a mark: 4th chip "Not marked" in the row under an Absent child; a Present child takes 2 taps; no alert.
- Q4 test alert: this phone only, 5 a day, no names; "another account" line.
- Q5 demand rows: Delete with a reason chip; fresh authenticator code; audit keeps the reason code only.

## What I found in the code (changed the plan)
- **A new host builds the page before signing in.** "Where" runs signed out; the draft is saved at sign-in. Flats are confirmed later by an admin. So for almost every new host the flat is *not* confirmed at "Where" time: the picker stays, with "We'll match this to your flat once it's confirmed." The real fix for live pages is the server rule + the Q1 card.
- **Page location is written straight to the table** (column grants + RLS). The server rule is therefore a trigger on `business` that fires only when `tower_id` / `location_kind` change, so existing mismatched rows keep working until the host taps the card.
- **Mic:** `await import("./speech")` ran before `start()`, and the old listener was never ended.

## Part F (age range) → moved to S10d
The column itself could be added safely (nullable `batch.age_band_to` + checks; `batch_save_v2`, `public_page`, `private.live_card`, `trial_slots` re-created with one extra key). Two things go beyond "additive":
1. **The prompt asks to refuse a trial outside the batch's ages.** Today (S10) a parent may ask for a trial for a child of another age band; the sheet asks "This class is for 5–7 yrs. Book anyway?" and the host decides. pgTAP `s10_trials` checks that ("a different band is kept as chosen"). Refusing is a product-rule change for every existing batch, not a fix.
2. It touches 4 live functions plus ~15 screens/helpers on the database Production uses, in the last hours of the segment.

**Ready design for S10d:** nullable `age_band_to` (same list minus adults; `array_position` order check; equal → stored as null); save keeps the old value when an old client doesn't send the key; read functions add `age_band_to` only; feed filter = any overlap; cards and the class page show "Ages 5–10" (existing `ages` key, so Hindi follows); trial sheet warns only outside the range. **Decided (Aditya, 14 Dec 2026): keep "Book anyway?"** for a child outside the range; the host decides, as in S10. No refusal; pgTAP `s10_trials` stays as is.

## Screens touched (as built)
| Screen | Tag | Change |
|---|---|---|
| Page creation › Where (signed in, flat confirmed) | WEAKER → fixed | Chips "At my home (Tower B2)" / "Clubhouse"; no tower picker |
| Page creation › Where (signed out / not confirmed) | EXISTS | Picker kept + one line "We'll match this to your flat once it's confirmed." |
| Your page (`/host`) | NEW card | Tower card (Q1), only when the page's tower ≠ the confirmed flat's tower |
| Cancel one day / Change time (`/host/batches/[id]/time`) | WEAKER → fixed | ← returns to Message when opened from Message (`?from=message`, allow-list) |
| Public class page, signed in | WEAKER → fixed | ← in the top bar (back, or Today / Home) |
| Mark attendance | EXISTS + chip | "Not marked" chip in the reason row |
| Phone alerts (`/profile/alerts`, Settings) | EXISTS + button/line | "Send me a test alert"; "another account" line |
| Search box (Home) | WEAKER → fixed | Visible listening / failed lines; tap again = stop |
| My activities › accepted trial | EXISTS + button | "WhatsApp {host}" |
| `/admin/demand` | EXISTS + button | Delete with reason |
| `/admin/audit` | EXISTS | Complete action filter (test keeps it complete) |

## Migrations (3 files, additive only; each tested on a fresh `supabase db reset` + full pgTAP before its push)
- `20261221100000_s10c_tower_lock.sql`: trigger `business_tower_guard` (a confirmed host's `tower` location must be their own tower; clubhouse always fine; only when the location changes); `host_page_location_fix(page, 'mine'|'clubhouse')` (owner only, `audit_log` `page.location_fixed`).
- `20261221110000_s10c_push_check.sql`: `private.push_reachable(profile)`; `system_push_attendance` re-created with the same shape (a present alert is only "used up" when the parent can receive it); `system_push_result` also counts `push_gone`; `system_push_count('push_failed')` (service role); `push_device_state(endpoint)`, `push_test_target(endpoint)` (own row only, 5 a day), `push_test_result(endpoint, outcome)`.
- `20261221120000_s10c_admin_demand.sql`: `admin_demand` adds `id`; `admin_demand_delete(id, reason)` (admin + fresh code; `audit_log` `demand.deleted` + reason code).
No drop, rename, NOT NULL or row rewrite.

## Tests
pgTAP 31 files / 1313 (new: s10c_tower_lock 16, s10c_clear_mark 8, s10c_push_check 22, s10c_admin_demand 10). Unit 43 files / 497 (new: test-alert payload, push host, origin, audit action list). e2e `tests/e2e/s10c-fixes.spec.ts` S10c-1 … 7, 9 … 11, both phones (11/11 each locally). No existing test edited.
