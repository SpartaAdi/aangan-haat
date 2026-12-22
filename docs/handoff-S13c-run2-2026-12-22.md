# Handoff · S13c run 2 (Scheduling: waitlist, pause a fee, two offers) · 22 Dec 2026

## Active context
Scheduling is complete: run 1 (second class, chosen students) merged as `e66483d`; run 2 is this PR. With **Scheduling**
on (More › More tools, Off by default), a parent can join a full class's **waitlist**, and a host can **pause a monthly
fee for some days**. Two one-time offers point hosts to these. Privacy lines are inside `launch-1`; nobody is asked again.

## Decisions made
Q1–Q5 defaults from run 1, plus Aditya's "Go with defaults" on:
- **Q6** An adult joining for themselves gets one line, no consent box (same as trials).
- **Q7** Hindi `child-2` approved. It also covers joining the class, so no second question on Enrol.
- **Q8** A class cancelled after a pause is saved changes the fee until it is paid, waived or the parent taps "I've paid".
- **Q9** This month and earlier unpaid months can be paused. A leave into next month gets its own pause then.

Small ones (announced in the plan): Enrol only after Offer seat · "full" = what the public page calls full; if a seat
opened, the shared link opens the class page · a child already in the class can't join · archiving a class or closing the
page closes its waitlist · Scheduling Off stops new joins and pauses, existing ones stay usable · 10 joins a day.

Made while building:
- **Cancelled dates are kept longer** (up to 400 days, was 30) only while a paused month counts on them. Dates only.
- "Not now" on "Pause the fee?" is for good for that leave; on "Keep a waitlist?" 30 days, the second time for good.
- Privacy's "In short" line s4 was **not** changed (LAWYER-CHECKS row 49).

## aangan-ui §7 self-audit (changed screens, 320 px, en + हिं + Bigger text)
1. Rules §0: pass. No badge claims, no public count or place in line, first name + age group only, no flat, no paywall.
2. Host screens: pass. One main action per card or screen; pausing a fee is 3 steps (dates, sum, Save) from the child.
3. No dead ends: pass after a fix ("Pause the fee" had no way on when a month can't be paused; it now links back).
4. Buttons say what they do: pass ("Offer seat" + "This shows you their mobile number").
5. Photos: not used. 6. Hierarchy: pass, the new fee is the biggest thing on the pause page.
7. Motion: press feedback only (transform); nothing else moves. Checked in code, not recorded on a phone.
8. Broken on purpose: long names, ₹1,00,000 fees, 30-seat class, empty waitlist, Hindi. Fixed: two tap targets under
   44 px wide, squashed icons on Share / Copy, Hindi button text over three lines.
9. Copy: pass; the consent sentence is long because it is the approved legal text.

## Open threads
- LAWYER-CHECKS rows 47–50 (waitlist lines, `child-2`, summary s4, adults without a box).
- **Launch gate:** the Privacy lines went into `launch-1` because there are no real residents yet. After 3 Jan any legal
  change needs a new version.
- "Your classes" cards on Today still ignore second classes (from run 1).
- Hindi words to check by eye: "वेटलिस्ट", "फ़ीस रोकें", "रोक हटाएँ".

## Key artifacts
- Database: `supabase/migrations/20270102100000_s13c_waitlist_pause.sql`,
  `supabase/tests/database/s13c_waitlist_pause.test.sql` (127 checks).
- Code: `src/lib/waitlist/`, `src/app/waitlist/[batch]/`, `src/app/host/batches/[id]/waitlist/`,
  `src/app/host/fees/pause/`, `src/components/aangan/OfferCard.tsx`, `src/app/host/offers/actions.ts`,
  `src/app/(resident)/activities/MyWaitlist.tsx`.
- Tests: `tests/e2e/s13c-waitlist-pause.spec.ts`. Screenshots: `docs/plans/s13c-shots/`.
- **For new code:** read the fee through `private.fee_for`, never batch fee × days. Read attendance through
  `private.attendance_all`.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY §4.5:** "Scheduling, part 2: **V1.0** (S13c run 2, 22 Dec 2026). Waitlist for a full class: parents join
  themselves; the host sees a first name and age group, and the number only after Offer seat. Pause a monthly fee for some
  days, worked out by class days. Two one-time offers. Privacy lines added inside `launch-1`, no re-accept."
- **Phone-test checklist (109–111, run 1–2 Jan):** copy from `docs/PHONE-TESTS.md` › S13c run 2.
- **Lawyer list:** rows 47–50 in `docs/legal/LAWYER-CHECKS.md`.

## Next step
Phone checks 106–111 on 1–2 Jan. The next segment records this merge, its `main` run and the 23 Dec backup (the first one
that holds run 1's tables). Only when Aditya asks.
