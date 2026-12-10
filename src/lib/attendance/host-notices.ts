/**
 * S6b host-side notice rules, kept apart from ./notices (the parent screen's rules) so Mark attendance stays small.
 */
import type { Mark, Reason } from "./rules";
import type { RowNotice } from "./notices";

// ---------------------------------------------------------------------------
// Host: "All present" with parents' notices (Aditya, 10 Dec, Q1 a)
// ---------------------------------------------------------------------------
export type AllPresentRow = { e: string; status: Mark; notice: RowNotice | null };
export type AllPresentChange = { e: string; s: "present" | "absent"; r: Reason | null; b?: "parent" };

/**
 * Every unmarked row → Present, except a child with an Absent today / On leave notice → Absent with the parent's
 * reason (kept as the parent's). Running late → Present. Marked rows are left alone.
 */
export function allPresentChanges(rows: AllPresentRow[]): AllPresentChange[] {
  return rows
    .filter((r) => r.status === null)
    .map((r): AllPresentChange => {
      const away = r.notice && (r.notice.kind === "absent" || r.notice.kind === "leave");
      if (!away) return { e: r.e, s: "present", r: null };
      return r.notice?.reason ? { e: r.e, s: "absent", r: r.notice.reason, b: "parent" } : { e: r.e, s: "absent", r: null };
    });
}

// ---------------------------------------------------------------------------
// Make-ups: seats that day
// ---------------------------------------------------------------------------
/** Would one more child (a make-up) go over the batch's seats that day? listed = expected + make-ups already. */
export const makeupOver = (listed: number, capacity: number): boolean => listed + 1 > capacity;

