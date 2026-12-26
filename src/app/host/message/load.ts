import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, indiaMinutes, toMinutes, weekday, type IsoDate } from "@/lib/attendance/rules";
import { AHEAD_DAYS, type Recipient } from "@/lib/message/compose";
import type { Times } from "@/lib/message/ready";
import { timeOnDate, type DayTimes, type TimesBefore } from "@/lib/roster/format";

export type BatchRow = { id: string; business_id: string; name: string; days: number[]; start_time: string; end_time: string; day_times: DayTimes | null; times_before: TimesBefore | null };
export const BATCH_COLS = "id, business_id, name, days, start_time, end_time, day_times, times_before";

/** A class on one date: its time, the time it would have by the week, and a second class of the whole batch. */
export type DayClass = { t: Times; usual: Times; /** An extra class, not one of the weekly days. */ x?: 1; still?: Times };
export type Moved = { date: IsoDate; start: string; end: string };
export type Extra = Moved & { id: string; picked?: boolean };
export type Ahead = {
  /** The dates that have a class, today … +60. */
  on: Record<IsoDate, DayClass>;
  changes: Moved[];
  cancels: IsoDate[];
  extras: Extra[];
  slots: Extra[];
  /** Somebody is marked in today's class: it can't be cancelled any more. */
  marked: boolean;
};

type Row = { id: string; batch_id: string; session_date: string; start_time: string; end_time: string; picked_only?: boolean };

/** What is coming up in these batches, day by day. The same rules as the database (private.batch_start_on, batch_on). */
export async function loadAhead(supabase: SupabaseClient, batches: BatchRow[], today: IsoDate): Promise<Map<string, Ahead>> {
  const ids = batches.map((b) => b.id);
  if (!ids.length) return new Map();
  const last = addDays(today, AHEAD_DAYS);
  const from = (table: string, cols: string) => supabase.from(table).select(cols).in("batch_id", ids).gte("session_date", today).lte("session_date", last).order("session_date");
  const [changes, cancels, extras, slots, marked] = await Promise.all([
    from("batch_time_change", "batch_id, session_date, start_time, end_time"),
    from("batch_cancel", "batch_id, session_date"),
    from("batch_extra_session", "id, batch_id, session_date, start_time, end_time"),
    from("batch_extra_slot", "id, batch_id, session_date, start_time, end_time, picked_only").order("start_time"),
    supabase.from("attendance").select("batch_id").in("batch_id", ids).eq("session_date", today),
  ]);
  if (changes.error || cancels.error || extras.error || slots.error) throw new Error("classes ahead failed");
  const mine = (r: { data: unknown }, id: string) => ((r.data ?? []) as Row[]).filter((x) => x.batch_id === id);
  const moved = (x: Row): Moved => ({ date: x.session_date, start: x.start_time, end: x.end_time });
  return new Map(
    batches.map((b) => {
      const ch = mine(changes, b.id).map(moved);
      const off = mine(cancels, b.id).map((x) => x.session_date);
      const ex = mine(extras, b.id).map((x) => ({ id: x.id, ...moved(x) }));
      const sl = mine(slots, b.id).map((x) => ({ id: x.id, ...moved(x), picked: x.picked_only === true }));
      const on: Record<IsoDate, DayClass> = {};
      for (let d = today; d <= last; d = addDays(d, 1)) {
        const extra = ex.find((x) => x.date === d);
        const usual = timeOnDate(d, b);
        const change = ch.find((x) => x.date === d);
        const second = sl.find((x) => x.date === d && !x.picked);
        const still = second ? { still: [second.start, second.end] as Times } : {};
        if (extra) on[d] = { t: [extra.start, extra.end], usual, x: 1, ...still };
        else if (b.days.includes(weekday(d)) && !off.includes(d)) on[d] = { t: change ? [change.start, change.end] : usual, usual, ...still };
      }
      return [b.id, { on, changes: ch, cancels: off, extras: ex, slots: sl, marked: ((marked.data ?? []) as { batch_id: string }[]).some((x) => x.batch_id === b.id) }];
    }),
  );
}

type EnrollmentRow = {
  id: string;
  batch_id: string;
  student: { child_first_name: string | null; parent_name: string | null; parent_phone: string | null; parent_profile_id: string | null; consent_state: string; purged_at: string | null } | null;
};

/** Who is in each batch: first names and the last 4 digits. A parent's number never reaches a screen. */
export async function loadRecipients(supabase: SupabaseClient, ids: string[]): Promise<Map<string, Recipient[]>> {
  const people = new Map<string, Recipient[]>(ids.map((id) => [id, []]));
  if (!ids.length) return people;
  const { data, error } = await supabase
    .from("enrollment")
    .select("id, batch_id, student:student_id (child_first_name, parent_name, parent_phone, parent_profile_id, consent_state, purged_at)")
    .in("batch_id", ids)
    .in("status", ["trial", "active"]);
  if (error) throw new Error("people failed");
  for (const r of (data ?? []) as unknown as EnrollmentRow[]) {
    const s = r.student;
    if (!s || s.purged_at) continue;
    people.get(r.batch_id)?.push({
      e: r.id,
      child: s.child_first_name,
      parent: s.parent_name?.trim().split(/\s+/)[0] || null,
      tail: (s.parent_phone ?? "").slice(-4),
      app: !!s.parent_profile_id && s.consent_state === "parent_confirmed",
    });
  }
  for (const list of people.values()) list.sort((x, y) => (x.child ?? x.parent ?? "~").localeCompare(y.child ?? y.parent ?? "~"));
  return people;
}

/** The batch whose class comes next (or is on now); without one, the first. */
export function nextBatch(batches: BatchRow[], ahead: Map<string, Ahead>, today: IsoDate, now = indiaMinutes()): string | undefined {
  let best: { id: string; at: string } | null = null;
  for (const b of batches) {
    const on = ahead.get(b.id)?.on ?? {};
    const d = Object.keys(on).find((x) => x > today || toMinutes(on[x]!.t[1]) > now);
    const at = d && `${d} ${on[d]!.t[0]}`;
    if (at && (!best || at < best.at)) best = { id: b.id, at };
  }
  return best?.id ?? batches[0]?.id;
}
