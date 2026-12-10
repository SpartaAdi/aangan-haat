/**
 * Attendance (S6a): the pure rules. Every date and weekday is India time (Asia/Kolkata), never the phone's
 * or the server's clock. Mirrors the SQL in 20261206100000_s6a_attendance.sql (expected_students, day_counts,
 * busiest_day); the unit tests use the same cases as the pgTAP file.
 */

/** yyyy-mm-dd */
export type IsoDate = string;
/** 1 = Monday … 7 = Sunday (ISO, same as batch.days). */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const IST_OFFSET_MIN = 330;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const isIsoDate = (s: string): boolean => DATE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

/** Today's date in India. */
export function indiaToday(now: Date = new Date()): IsoDate {
  return new Date(now.getTime() + IST_OFFSET_MIN * 60_000).toISOString().slice(0, 10);
}

/** Minutes since midnight, India time. */
export function indiaMinutes(now: Date = new Date()): number {
  const d = new Date(now.getTime() + IST_OFFSET_MIN * 60_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function addDays(date: IsoDate, n: number): IsoDate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function weekday(date: IsoDate): Weekday {
  const js = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return (js === 0 ? 7 : js) as Weekday;
}

/** The date switcher's window: today and up to 30 days back. Never the future. */
export const ATTENDANCE_DAYS_BACK = 30;
export function dateInWindow(date: IsoDate, today: IsoDate): boolean {
  return isIsoDate(date) && date <= today && date >= addDays(today, -ATTENDANCE_DAYS_BACK);
}

/** The last 30 days, newest first (today first). */
export function windowDates(today: IsoDate): IsoDate[] {
  return Array.from({ length: ATTENDANCE_DAYS_BACK + 1 }, (_, i) => addDays(today, -i));
}

// ---------------------------------------------------------------------------
// Who is expected
// ---------------------------------------------------------------------------
export type DaysPattern = { days: number[]; from: IsoDate };
export type Enrolment = {
  status: "trial" | "active" | "left";
  joined_on: IsoDate;
  left_on: IsoDate | null;
  /** Every days row, any order. */
  patterns: DaysPattern[];
};

/** The days in force on a date: the latest pattern that started on or before it (null = none yet). */
export function daysOn(patterns: DaysPattern[], date: IsoDate): number[] | null {
  let best: DaysPattern | null = null;
  for (const p of patterns) if (p.from <= date && (!best || p.from > best.from)) best = p;
  return best ? best.days : null;
}

/** Trial / active (or left after the date), joined on or before it, and the weekday is one of their days then. */
export function isExpected(e: Enrolment, date: IsoDate, batchDays: number[]): boolean {
  if (e.joined_on > date) return false;
  const live = e.status === "trial" || e.status === "active" || (e.status === "left" && e.left_on !== null && e.left_on > date);
  if (!live) return false;
  const days = daysOn(e.patterns, date) ?? batchDays;
  return days.includes(weekday(date));
}

// ---------------------------------------------------------------------------
// Seats, counted per day
// ---------------------------------------------------------------------------
/** Students per weekday (trial + active, today's days). */
export function dayCounts(students: { status: string; days: number[] }[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const s of students) {
    if (s.status !== "trial" && s.status !== "active") continue;
    for (const d of new Set(s.days)) m.set(d, (m.get(d) ?? 0) + 1);
  }
  return m;
}

/** The busiest day's count — "seats taken". */
export function busiestDay(students: { status: string; days: number[] }[]): number {
  let max = 0;
  for (const n of dayCounts(students).values()) max = Math.max(max, n);
  return max;
}

/** Seats left = capacity − the busiest day, never below 0. */
export function seatsLeftPerDay(capacity: number, students: { status: string; days: number[] }[]): number {
  return Math.max(capacity - busiestDay(students), 0);
}

/** The student's days are a short note on the roster only when they differ from the batch's. */
export function differsFromBatch(days: number[], batchDays: number[]): boolean {
  const a = [...new Set(days)].sort();
  const b = [...new Set(batchDays)].sort();
  return a.length !== b.length || a.some((d, i) => d !== b[i]);
}

// ---------------------------------------------------------------------------
// Which batch opens
// ---------------------------------------------------------------------------
export type DayBatch = { id: string; start: string; end: string; on_day: boolean };

export const toMinutes = (hm: string): number => {
  const [h = "0", m = "0"] = hm.split(":");
  return Number(h) * 60 + Number(m);
};

/**
 * Running now (30 min before start until 60 min after end) → the latest-starting of those. Else the next one
 * today, else the last one today, else null (show the picker).
 */
export function pickBatch<B extends DayBatch>(batches: B[], nowMin: number): B | null {
  const today = batches.filter((b) => b.on_day).sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  if (!today.length) return null;
  const running = today.filter((b) => nowMin >= toMinutes(b.start) - 30 && nowMin <= toMinutes(b.end) + 60);
  if (running.length) return running[running.length - 1] ?? null;
  const next = today.find((b) => toMinutes(b.start) > nowMin);
  return next ?? today[today.length - 1] ?? null;
}

// ---------------------------------------------------------------------------
// Marking
// ---------------------------------------------------------------------------
export type Mark = "present" | "absent" | null;
export type Reason = "sick" | "travel" | "other";
export const REASONS: Reason[] = ["sick", "travel", "other"];

/** First tap on an unmarked row = Absent (Aditya, 5 Dec); then Absent ↔ Present. */
export function nextMark(current: Mark): Exclude<Mark, null> {
  return current === "absent" ? "present" : "absent";
}

export function counts(rows: { status: Mark }[]): { present: number; absent: number; unmarked: number } {
  let present = 0;
  let absent = 0;
  for (const r of rows) {
    if (r.status === "present") present++;
    else if (r.status === "absent") absent++;
  }
  return { present, absent, unmarked: rows.length - present - absent };
}

/** Today tile status: none marked → "not"; all marked → "done"; some → "partial". */
export function dayState(c: { expected: number; present: number; absent: number }): "not" | "partial" | "done" {
  const marked = c.present + c.absent;
  if (marked === 0) return "not";
  return marked >= c.expected ? "done" : "partial";
}

// ---------------------------------------------------------------------------
// WhatsApp backup for absentees (one parent at a time; never a list, never the reason)
// ---------------------------------------------------------------------------
export type AbsentTemplates = {
  /** "Namaste {parent}," */
  greetName: string;
  /** "Namaste," */
  greet: string;
  /** "{greet} {child} wasn't at {batch} {when}. All OK?{sign}" */
  body: string;
  /** "today ({date})" */
  today: string;
  /** "on {date}" */
  onDay: string;
  /** "your child" */
  yourChild: string;
  /** " — {host}" */
  sign: string;
};

const fill = (tpl: string, v: Record<string, string>): string => tpl.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");

/** First word of a name, or null. */
export const firstName = (name: string | null | undefined): string | null => name?.trim().split(/\s+/)[0] || null;

export function absentText(
  tpl: AbsentTemplates,
  v: { parentName: string | null; child: string | null; batch: string; dateText: string; isToday: boolean; hostFirstName: string | null },
): string {
  const parent = firstName(v.parentName);
  const greet = parent ? fill(tpl.greetName, { parent }) : tpl.greet;
  const when = fill(v.isToday ? tpl.today : tpl.onDay, { date: v.dateText });
  const sign = v.hostFirstName ? fill(tpl.sign, { host: v.hostFirstName }) : "";
  return fill(tpl.body, { greet, child: v.child?.trim() || tpl.yourChild, batch: v.batch, when, sign }).replace(/\s+/g, " ").trim();
}
