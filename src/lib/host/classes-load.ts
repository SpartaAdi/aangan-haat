import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, indiaMinutes, type IsoDate } from "@/lib/attendance/rules";
import { CLASSES_LOOKAHEAD_DAYS, yourClasses, type Cancelled, type ClassBatch, type DatedTime, type YourClass } from "./classes";

/** S10d Part A: Your classes for these class pages (owner-only RLS reads; nobody else's batches can come back). */
export async function loadYourClasses(supabase: SupabaseClient, pageIds: string[], today: IsoDate, now: Date = new Date()): Promise<YourClass[]> {
  if (!pageIds.length) return [];
  const { data } = await supabase
    .from("batch")
    .select("id, name, business_id, days, start_time, end_time, day_times")
    .in("business_id", pageIds)
    .eq("active", true);
  const batches = (data ?? []) as ClassBatch[];
  if (!batches.length) return [];
  const ids = batches.map((b) => b.id);
  const last = addDays(today, CLASSES_LOOKAHEAD_DAYS);
  const ranged = (table: string, cols: string) => supabase.from(table).select(cols).in("batch_id", ids).gte("session_date", today).lte("session_date", last);
  const [extras, changes, cancels] = await Promise.all([
    ranged("batch_extra_session", "batch_id, session_date, start_time, end_time"),
    ranged("batch_time_change", "batch_id, session_date, start_time, end_time"),
    ranged("batch_cancel", "batch_id, session_date"),
  ]);
  return yourClasses(
    batches,
    today,
    indiaMinutes(now),
    (extras.data ?? []) as unknown as DatedTime[],
    (changes.data ?? []) as unknown as DatedTime[],
    (cancels.data ?? []) as unknown as Cancelled[],
  );
}
