import { addDays, toMinutes, weekday, type IsoDate } from "@/lib/attendance/rules";
import { timeOnDate, type DayTimes, type TimesBefore } from "@/lib/roster/format";

/**
 * S10d Part A · "Your classes" on host Today: every active batch of every class page, sorted by its next class.
 * Pure: the page loads the rows (owner-only RLS reads) and this works out each batch's next class within 60 days:
 * an extra class that date, else a weekly day that isn't cancelled (with that date's one-time change, else that
 * weekday's own time, else the batch's). Today counts until the class has ended.
 */
export const CLASSES_LOOKAHEAD_DAYS = 60;

export type ClassBatch = {
  id: string;
  name: string;
  business_id: string;
  days: number[];
  start_time: string;
  end_time: string;
  day_times: DayTimes | null;
  /** R2b: this week's old times while a new weekly time waits for its Monday. */
  times_before?: TimesBefore | null;
};
export type DatedTime = { batch_id: string; session_date: IsoDate; start_time: string; end_time: string };
export type Cancelled = { batch_id: string; session_date: IsoDate };
export type NextClass = { date: IsoDate; start: string; end: string; extra: boolean };
export type YourClass = ClassBatch & { next: NextClass | null };

/** R2a · one coming change of a batch: a day off, another time, an extra class, or a second class that day. */
export type ComingChange = { date: IsoDate; kind: "off" | "time" | "extra" | "slot"; start: string; end: string; picked?: boolean };

/** Every coming change of one batch, by date then time (Batch › Change time removes them). */
export function comingChanges(id: string, extras: DatedTime[], changes: DatedTime[], cancels: Cancelled[], slots: (DatedTime & { picked_only: boolean })[]): ComingChange[] {
  const own = <T extends { batch_id: string }>(rows: T[]) => rows.filter((r) => r.batch_id === id);
  return [
    ...own(cancels).map((r): ComingChange => ({ date: r.session_date, kind: "off", start: "", end: "" })),
    ...own(changes).map((r): ComingChange => ({ date: r.session_date, kind: "time", start: r.start_time, end: r.end_time })),
    ...own(extras).map((r): ComingChange => ({ date: r.session_date, kind: "extra", start: r.start_time, end: r.end_time })),
    ...own(slots).map((r): ComingChange => ({ date: r.session_date, kind: "slot", start: r.start_time, end: r.end_time, picked: r.picked_only })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
}

/** Is (or was) there a class of this batch on this day? Also true once it is over: that is when a host marks it. */
export const classOn = (days: number[], coming: ComingChange[], day: IsoDate) =>
  coming.some((c) => c.date === day && (c.kind === "extra" || c.kind === "slot")) || (days.includes(weekday(day)) && !coming.some((c) => c.date === day && c.kind === "off"));

export function nextClass(
  b: ClassBatch,
  today: IsoDate,
  nowMin: number,
  extras: Map<IsoDate, DatedTime>,
  changes: Map<IsoDate, DatedTime>,
  cancelled: Set<IsoDate>,
): NextClass | null {
  for (let i = 0; i <= CLASSES_LOOKAHEAD_DAYS; i++) {
    const date = addDays(today, i);
    const extra = extras.get(date);
    let slot: NextClass | null = null;
    if (extra) slot = { date, start: extra.start_time, end: extra.end_time, extra: true };
    else if (b.days.includes(weekday(date)) && !cancelled.has(date)) {
      const change = changes.get(date);
      const [start, end] = change ? [change.start_time, change.end_time] : timeOnDate(date, b);
      slot = { date, start, end, extra: false };
    }
    if (slot && (i > 0 || toMinutes(slot.end) > nowMin)) return slot;
  }
  return null;
}

/** Sorted by next class (date, then start), ties by name; batches with nothing in 60 days last, by name. */
export function yourClasses(
  batches: ClassBatch[],
  today: IsoDate,
  nowMin: number,
  extras: DatedTime[],
  changes: DatedTime[],
  cancels: Cancelled[],
): YourClass[] {
  const byBatch = <T extends { batch_id: string; session_date: IsoDate }>(rows: T[], id: string) => rows.filter((r) => r.batch_id === id);
  const out = batches.map((b) => ({
    ...b,
    next: nextClass(
      b,
      today,
      nowMin,
      new Map(byBatch(extras, b.id).map((r) => [r.session_date, r])),
      new Map(byBatch(changes, b.id).map((r) => [r.session_date, r])),
      new Set(byBatch(cancels, b.id).map((r) => r.session_date)),
    ),
  }));
  const key = (c: YourClass) => (c.next ? `${c.next.date} ${c.next.start}` : null);
  const cmp = (x: string | null, y: string | null) => (x === y ? 0 : x === null ? 1 : y === null ? -1 : x < y ? -1 : 1);
  return out.sort((a, b) => cmp(key(a), key(b)) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
