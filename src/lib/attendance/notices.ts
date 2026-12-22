/**
 * Parent notices, make-ups and the parent's attendance view (S6b): the pure rules. India time throughout.
 * Mirrors the SQL in 20261211100000_s6b_parent_attendance.sql (notice_send / notice_cancel windows, makeup_add seats).
 */
import { addDays, firstName, toMinutes, weekday, type IsoDate, type Mark, type Reason } from "./rules";

export type NoticeKind = "late" | "absent" | "leave";
export const NOTICE_KINDS: NoticeKind[] = ["late", "absent", "leave"];
export type Notice = { id: string; kind: NoticeKind; from: IsoDate; to: IsoDate; reason: Reason | null; seen: boolean };
/** The notice the host sees on a child's row (absent beats leave beats late). */
export type RowNotice = { id: string; kind: NoticeKind; reason: Reason | null };

/** "Running late" opens this long before the start. */
export const LATE_OPENS_MIN = 120;
/** Leave: To ≤ From + 60 days. */
export const LEAVE_MAX_DAYS = 60;
/** A parent may add or clear an absence reason this many days after the date. */
export const PARENT_REASON_DAYS = 30;

export type ClassTimes = { start: string; end: string };

/** Is the child expected today by their own days (make-ups don't count)? */
export const expectedOn = (days: number[], joinedOn: IsoDate, date: IsoDate): boolean => joinedOn <= date && days.includes(weekday(date));

/**
 * Which of the two one-tap buttons show (On leave always shows). nowMin = minutes since midnight, India.
 * Late: 2 h before start until the class ends. Absent: until the class ends. Only on a day the child is expected.
 */
export function noticeButtons(t: ClassTimes, expectedToday: boolean, nowMin: number): { late: boolean; absent: boolean } {
  if (!expectedToday) return { late: false, absent: false };
  const end = toMinutes(t.end);
  return { late: nowMin >= toMinutes(t.start) - LATE_OPENS_MIN && nowMin < end, absent: nowMin < end };
}

/** Today's class is over (on a day the child is expected): Running late / Absent today are gone until the next one. */
export const classOverToday = (t: ClassTimes, expectedToday: boolean, nowMin: number): boolean => expectedToday && nowMin >= toMinutes(t.end);

/**
 * Cancel ("I'm coming after all"): late / absent until today's class ends. Leave: while a day whose class hasn't
 * passed is left — today counts as passed once today's class (on the child's day) has ended. Mirrors notice_cancel
 * (20261211120000_s6b_leave_cancel.sql).
 */
export function canCancel(n: Pick<Notice, "kind" | "from" | "to">, t: ClassTimes, today: IsoDate, nowMin: number, expectedToday: boolean): boolean {
  if (n.kind === "leave") return n.to >= (classOverToday(t, expectedToday, nowMin) ? addDays(today, 1) : today);
  return n.from === today && nowMin < toMinutes(t.end);
}

/** The latest allowed To for a leave starting on `from`. */
export const leaveMaxTo = (from: IsoDate): IsoDate => addDays(from, LEAVE_MAX_DAYS);

export function leaveValid(from: IsoDate, to: IsoDate, today: IsoDate): boolean {
  return from >= today && to >= from && to <= leaveMaxTo(from);
}

/** "Covers N classes": the child's own class days between from and to (inclusive). */
export function leaveCovers(days: number[], from: IsoDate, to: IsoDate): number {
  if (to < from) return 0;
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (days.includes(weekday(d))) n++;
  return n;
}

// Host-side rules (All present with notices, make-up seats) live in ./host-notices so Mark attendance doesn't
// download the parent screen's rules. Re-exported here for one import path in tests.
export { allPresentChanges, makeupOver, type AllPresentChange, type AllPresentRow } from "./host-notices";

// ---------------------------------------------------------------------------
// Parent's view
// ---------------------------------------------------------------------------
export type ParentRow = {
  date: IsoDate;
  id: string | null;
  status: Mark;
  reason: Reason | null;
  reason_by: "host" | "parent" | null;
  makeup: boolean;
  leave: boolean;
  /** S13c: a second class's id; `label` = the line's words on a day with two classes (from the server). */
  slot?: string;
  label?: string;
};

/**
 * "This month: 9 of 11 classes · 1 make-up · 2 not marked yet" (Aditya, 10 Dec: marked days only, the rest shown
 * apart). Own class days of the current month up to today; make-ups counted on their own.
 */
export function monthSummary(rows: ParentRow[], today: IsoDate): { present: number; marked: number; unmarked: number; makeups: number } {
  const month = today.slice(0, 7);
  let present = 0;
  let marked = 0;
  let unmarked = 0;
  let makeups = 0;
  for (const r of rows) {
    if (!r.date.startsWith(month) || r.date > today) continue;
    if (r.makeup) {
      makeups++;
      continue;
    }
    if (r.status === null) unmarked++;
    else {
      marked++;
      if (r.status === "present") present++;
    }
  }
  return { present, marked, unmarked, makeups };
}

/** The parent may add / clear a reason: absent, not the host's reason, within 30 days. */
export function parentCanReason(r: ParentRow, today: IsoDate): boolean {
  return r.status === "absent" && r.id !== null && r.reason_by !== "host" && r.date >= addDays(today, -PARENT_REASON_DAYS);
}

// ---------------------------------------------------------------------------
// "Also tell {host} on WhatsApp" — never the reason
// ---------------------------------------------------------------------------
export type NoticeTemplates = {
  /** "Namaste {host}," */
  greetName: string;
  /** "Namaste," */
  greet: string;
  /** "{greet} {child} will be late for {batch} today.{sign}" */
  late: string;
  /** "{greet} {child} won't come to {batch} today.{sign}" */
  absent: string;
  /** "{greet} {child} is on leave from {from} to {to} ({batch}).{sign}" */
  leave: string;
  /** "my child" */
  yourChild: string;
  /** " — {parent}" */
  sign: string;
};

const fill = (tpl: string, v: Record<string, string>): string => tpl.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");

export function noticeText(
  tpl: NoticeTemplates,
  kind: NoticeKind,
  v: { host: string | null; child: string | null; batch: string; parent: string | null; fromText: string; toText: string },
): string {
  const host = firstName(v.host);
  const parent = firstName(v.parent);
  const greet = host ? fill(tpl.greetName, { host }) : tpl.greet;
  const sign = parent ? fill(tpl.sign, { parent }) : "";
  return fill(tpl[kind], { greet, child: v.child?.trim() || tpl.yourChild, batch: v.batch, from: v.fromText, to: v.toText, sign })
    .replace(/\s+/g, " ")
    .trim();
}
