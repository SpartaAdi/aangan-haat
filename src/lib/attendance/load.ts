import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgeBand } from "@/lib/roster/batch-name";
import type { IsoDate, Mark, Reason } from "./rules";

/** One active batch on a date: does it run that weekday, and that day's counts (SQL attendance_batches). */
export type DayBatch = {
  id: string;
  name: string;
  days: number[];
  start: string;
  end: string;
  on_day: boolean;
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
};

export type Sheet = { batch: { id: string; name: string; days: number[]; start: string; end: string }; date: IsoDate; rows: SheetRow[] };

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
