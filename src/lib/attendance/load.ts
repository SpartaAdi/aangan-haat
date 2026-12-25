import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgeBand } from "@/lib/roster/batch-name";
import type { RowNotice } from "./notices";
import type { DayTimes } from "@/lib/roster/format";
import type { IsoDate, Mark, Reason } from "./rules";

export type DaySlot = { id: string; start: string; end: string; n: number; picked: boolean; expected: number; present: number; absent: number };

/** One active batch on a date: does it run that weekday, and that day's counts (SQL attendance_batches). */
export type DayBatch = {
  id: string;
  name: string;
  days: number[];
  /** That date's time: a one-date change (S6d), else that weekday's time, else the batch's. */
  start: string;
  end: string;
  /** S6d: true when this date has a one-date time change. */
  changed?: boolean;
  /** S8: this date is cancelled (nobody expected). */
  cancelled?: boolean;
  /** S10b: a one-off extra class on this date (everyone in the batch expected). */
  extra?: boolean;
  day_times?: DayTimes | null;
  /** R2b: the Monday a new weekly time starts on, while it waits. */
  new_from?: string | null;
  /** S6d: the batch's own time (before weekday / one-date changes). */
  base_start?: string;
  base_end?: string;
  on_day: boolean;
  /** S13c: second classes on this date, each with its own counts (n = its place that day). */
  slots?: DaySlot[];
  expected: number;
  present: number;
  absent: number;
};

export type SheetRow = {
  e: string;
  child: string | null;
  parent: string | null;
  tail: string | null;
  age_band: AgeBand;
  trial: boolean;
  status: Mark;
  reason: Reason | null;
  /** S6b: who set the reason. */
  reason_by: "host" | "parent" | null;
  /** S6b: a make-up (came on a day that isn't one of their days); `a` = its attendance id (for Remove). */
  makeup: boolean;
  a: string | null;
  /** S6b: the parent's notice for this date (absent beats leave beats late), or null. */
  notice: RowNotice | null;
};

/** S6b: a child of this batch who isn't on this date's list (the make-up picker). */
export type OtherRow = { e: string; child: string | null; parent: string | null; tail: string | null; age_band: AgeBand };

export type Sheet = {
  batch: { id: string; name: string; days: number[]; start: string; end: string; capacity: number; changed?: boolean };
  date: IsoDate;
  /** S8: this date is cancelled: no list, no All present. */
  cancelled?: boolean;
  /** S10b: a one-off extra class on this date. */
  extra?: boolean;
  rows: SheetRow[];
  others: OtherRow[];
};

/** S6b: a parent's notice as the host's Today lists it. */
export type HostNotice = {
  id: string;
  kind: "late" | "absent" | "leave";
  from: IsoDate;
  to: IsoDate;
  reason: Reason | null;
  seen: boolean;
  batch: string;
  batch_name: string;
  start: string;
  child: string | null;
  parent: string | null;
  tail: string | null;
};

export type AbsentRow = { e: string; child: string | null; parent: string | null; phone: string; age_band: AgeBand };
export type AbsentList = { batch: { id: string; name: string }; host_first_name: string | null; rows: AbsentRow[] };

export async function loadDayBatches(supabase: SupabaseClient, businessId: string, date: IsoDate): Promise<DayBatch[]> {
  const { data, error } = await supabase.rpc("attendance_batches", { p_business: businessId, p_date: date });
  if (error) throw new Error("attendance_batches failed");
  return (data ?? []) as DayBatch[];
}

/** null = not this host's batch, archived, or out of the 30-day window. */
export async function loadSheet(supabase: SupabaseClient, batchId: string, date: IsoDate): Promise<Sheet | null> {
  const { data, error } = await supabase.rpc("attendance_sheet", { p_batch: batchId, p_date: date });
  if (error) {
    if (error.code === "42501" || error.code === "55000" || error.code === "22023") return null;
    throw new Error("attendance_sheet failed");
  }
  return data as Sheet;
}

export async function loadAbsent(supabase: SupabaseClient, batchId: string, date: IsoDate): Promise<AbsentList | null> {
  const { data, error } = await supabase.rpc("attendance_absent", { p_batch: batchId, p_date: date });
  if (error) {
    if (error.code === "42501" || error.code === "22023") return null;
    throw new Error("attendance_absent failed");
  }
  return data as AbsentList;
}

/** S6b: parents' notices for every class page of this host, overlapping [from, to] (≤ 31 days). */
export async function loadHostNotices(supabase: SupabaseClient, from: IsoDate, to: IsoDate): Promise<HostNotice[]> {
  const { data, error } = await supabase.rpc("notices_for_host", { p_from: from, p_to: to });
  if (error) throw new Error("notices_for_host failed");
  return (data ?? []) as HostNotice[];
}
