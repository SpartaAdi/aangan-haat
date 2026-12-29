import type { HostNotice } from "@/lib/attendance/load";
import type { DayBatch } from "@/lib/attendance/load";
import { dayState, type IsoDate } from "@/lib/attendance/rules";

/** One class of today: a batch's normal class, or its second / third one (S13c) with its own time and counts. */
export type TodayRow = {
  key: string;
  batch: string;
  name: string;
  page: string;
  href: string;
  start: string;
  end: string;
  expected: number;
  present: number;
  absent: number;
  cancelled: boolean;
  extra: boolean;
  changed: boolean;
  slot: { n: number; picked: boolean } | null;
};

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const byTime = (a: TodayRow, b: TodayRow) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name);

export function todayRows(batches: (DayBatch & { page: string })[], today: IsoDate): TodayRow[] {
  return batches
    .flatMap((b) => {
      const href = `/host/attendance/${b.id}/${today}`;
      const base = { batch: b.id, name: b.name, page: b.page };
      const normal: TodayRow = {
        ...base, key: b.id, href, start: b.start, end: b.end, expected: b.expected, present: b.present, absent: b.absent,
        cancelled: !!b.cancelled, extra: !!b.extra, changed: !!b.changed, slot: null,
      };
      const more = (b.slots ?? []).map((s): TodayRow => ({
        ...base, key: s.id, href: `${href}/class/${s.id}`, start: s.start, end: s.end, expected: s.expected, present: s.present, absent: s.absent,
        cancelled: false, extra: false, changed: false, slot: { n: s.n, picked: s.picked },
      }));
      return [...(b.on_day ? [normal] : []), ...more];
    })
    .sort(byTime);
}

export type Queue = {
  /**
   * The class on the first card, of those not marked yet: the one going on, else one that starts within 30 minutes,
   * else one that ended within the last hour (the Mark attendance button always waited that long), else the next one,
   * else the last one that is over.
   */
  lead: TodayRow | null;
  when: "ended" | "now" | "next";
  /** Nothing to mark, nothing marked, but a class without students runs today. */
  empty: TodayRow | null;
  later: TodayRow[];
  heading: "also" | "marked" | "later";
  marked: number;
};

/** R2a · What a host has to mark today, in the order she does it (PLAN.md §7 › What Today looks like). */
export function dayQueue(rows: TodayRow[], now: number): Queue {
  const on = rows.filter((r) => !r.cancelled && r.expected > 0);
  const done = on.filter((r) => dayState(r) === "done");
  const todo = on.filter((r) => dayState(r) !== "done");
  const over = (r: TodayRow) => minutes(r.end) <= now;
  const next = todo.find((r) => minutes(r.start) > now);
  const lead =
    todo.findLast((r) => minutes(r.start) <= now && !over(r)) ??
    (next && minutes(next.start) - now <= 30 ? next : null) ??
    todo.findLast((r) => over(r) && now - minutes(r.end) <= 60) ??
    next ??
    todo.at(-1) ??
    null;
  const rest = rows.filter((r) => !on.includes(r));
  const empty = !lead && !done.length ? (rest.find((r) => !r.cancelled) ?? null) : null;
  const top = lead ?? empty;
  const later = [...todo, ...done, ...rest].filter((r) => r !== top);
  return {
    lead,
    when: !lead || over(lead) ? "ended" : minutes(lead.start) <= now ? "now" : "next",
    empty,
    later,
    heading: todo.some((r) => r !== lead && over(r)) ? "also" : later.length > 0 && later.length === done.length ? "marked" : "later",
    marked: done.length,
  };
}

/** R4b · Nothing to do with a class now or within the hour: the only time a tip may stand on Today (PLAN.md §12). */
export function quietNow(rows: TodayRow[], q: Queue, now: number): boolean {
  if (q.lead && q.when !== "next") return false;
  return !rows.some((r) => !r.cancelled && minutes(r.start) - 60 <= now && now < minutes(r.end));
}

/** Parents' notes stand on the class they are about; what no class of today carries stays "From parents" (leave in the next days). */
export function splitNotices(notices: HostNotice[], rows: TodayRow[], today: IsoDate): { on: Map<string, HostNotice[]>; ahead: HostNotice[] } {
  const on = new Map<string, HostNotice[]>();
  const ahead: HostNotice[] = [];
  for (const n of notices) {
    const row = n.from <= today && today <= n.to ? (rows.find((r) => r.batch === n.batch && !r.slot) ?? rows.find((r) => r.batch === n.batch)) : undefined;
    if (row) on.set(row.key, [...(on.get(row.key) ?? []), n]);
    else ahead.push(n);
  }
  return { on, ahead };
}
