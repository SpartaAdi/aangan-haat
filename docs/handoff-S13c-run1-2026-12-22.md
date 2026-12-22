# Handoff · S13c run 1 (Scheduling: second class + chosen students) · 22 Dec 2026

## Active context
A class host can switch on **Scheduling** (More › More tools, Off by default). Extra class then also offers a **second
class on a day that already has one**, and a class for **chosen students** only. Each such class has its own list, marks,
Undo and "Tell absent parents". Parents see it with its time. Fees, Updates, insights and Excel count both marks.
Run 2 (waitlist, pause a fee, two offers, privacy lines) is **not started**.

## Decisions made
- Q1–Q5 defaults (Aditya, "Go with defaults", 22 Dec 2026), plus **Q6**: "This month: came to X of Y" on the parent's
  class page counts second classes too. No client code grew for it.
- **One mechanism** for both kinds: `batch_extra_slot` + `extra_slot_student` + `attendance_extra`. Today's tables, their
  unique rules and the normal extra class are untouched.
- **The second class has its own address** (`/host/attendance/[batch]/[date]/class/[slot]`), same screen. The server ties
  the save to one class, so the browser can't send a mark to the other one.
- Whole batch on a **free** day still makes a normal extra class. A slot is made only on a day that has a class, or for
  chosen students.
- A second class is removed under **Change time for one day › Coming up**. To change the chosen students: remove, add again.
- Undoing a holiday doesn't bring removed second classes back; the screen says so.
- The overlap check runs when a class is added, not when the usual timings are edited later.
- The host's message about a cancelled day never mentions a chosen-students class to the whole batch.

## Who reads which attendance (Part C, final list)
**Both tables (`private.attendance_all` or both by name):**
`fee_for` (per-class fee) · `my_attendance` (parent's class page) · `update_items` (Updates) · `host_insights` ·
`my_data_export` (both sheets, "Class time" column only on second classes) · `enrollment_set_joined` (first mark) ·
`attendance_parent_reason` (a parent's reason goes to the mark it was tapped on).

**Deletes from both:** `child_remove` (take-back, also clears `extra_slot_student`) · `system_purge_left_students`
(90 days) · account deletion (cascade). Old slots: `system_purge_messages`, only when no mark points to them.

**Only the normal class, on purpose:**

| Reader | Why |
|---|---|
| `attendance_sheet`, `attendance_set`, `attendance_absent` | they are the normal class; the slot has its own three |
| `attendance_batches` | normal counts; slots are listed beside them with their own counts |
| `day_students`, `makeup_add`, `makeup_remove`, `enrollment_makeups_month`, `src/lib/roster/load.ts` | no make-ups in a second class |
| `batch_cancel_set`, `batch_holiday_set`, `host_extra_session_remove` | "already marked" for the normal class; slots are checked apart |
| `features_mine` | counts days with attendance for a hint; a second class is on the same day |
| `system_push_attendance` | the normal class's alerts; the slot has its own function with the same once-a-day key |
| `system_test_left_attendance` | test helper |

pgTAP `s13c_scheduling` fails when a new function reads `attendance` directly.

## Open threads
- **Known gap:** the "Your classes" cards on Today pick "next class" from weekly days and normal extra classes only.
- Run 2's Step 0: record this merge, its `main` run and the latest nightly backup.
- Hindi words to check by eye: "दूसरी क्लास", "चुने हुए स्टूडेंट", "आम समय वाली क्लास".

## Key artifacts
- Database: `supabase/migrations/20270101100000_s13c_scheduling.sql`, `supabase/tests/database/s13c_scheduling.test.sql`.
- Code: `src/lib/attendance/slots.ts`, `src/app/host/attendance/[batch]/[date]/class/`, `src/app/host/today/extra/page.tsx`,
  `addSecondClass` / `removeSecondClass` in `src/app/host/batches/actions.ts`, `saveSlotMarks` in `attendance/actions.ts`.
- Tests: `tests/e2e/s13c-scheduling.spec.ts`. Screenshots: `docs/plans/s13c-shots/`.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY §4.5:** "Scheduling, part 1: **V1.0** (S13c run 1, 22 Dec 2026). More tools › Scheduling, Off by default.
  A second class on the same day, and a class for chosen students only. Each has its own attendance; a per-class fee counts
  both; parents get at most one 'present' alert a day. Part 2 (waitlist, pause a fee) follows."
- **Phone-test checklist (106–108, run 1–2 Jan):** copy from `docs/PHONE-TESTS.md` › S13c run 1.

## Next step
After this PR has merged, start **Run 2** in a fresh session with the same brief (first line "Run 2").
Only when Aditya asks.
