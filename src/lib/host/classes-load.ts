import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, indiaMinutes, type IsoDate } from "@/lib/attendance/rules";
import { CLASSES_LOOKAHEAD_DAYS, comingChanges, yourClasses, type Cancelled, type ClassBatch, type ComingChange, type DatedTime, type YourClass } from "./classes";

/** S10d Part A: every batch of these class pages by next class (owner-only RLS reads; nobody else's batches can come back). */
export async function loadYourClasses(supabase: SupabaseClient, pageIds: string[], today: IsoDate, now: Date = new Date()): Promise<YourClass[]> {
  return (await loadClassesAndChanges(supabase, pageIds, today, now)).classes;
}

/** R2a: the same, with every batch's coming changes (Students tab and the batch screen). */
export async function loadClassesAndChanges(
  supabase: SupabaseClient,
  pageIds: string[],
  today: IsoDate,
  now: Date = new Date(),
): Promise<{ classes: YourClass[]; coming: Map<string, ComingChange[]> }> {
  const none = { classes: [], coming: new Map<string, ComingChange[]>() };
  if (!pageIds.length) return none;
  const { data } = await supabase
    .from("batch")
    .select("id, name, business_id, days, start_time, end_time, day_times, times_before")
    .in("business_id", pageIds)
    .eq("active", true);
  const batches = (data ?? []) as ClassBatch[];
  if (!batches.length) return none;
  const ids = batches.map((b) => b.id);
  const last = addDays(today, CLASSES_LOOKAHEAD_DAYS);
  const ranged = async <T>(table: string, cols: string): Promise<T[]> => {
    const r = await supabase.from(table).select(cols).in("batch_id", ids).gte("session_date", today).lte("session_date", last);
    return (r.data ?? []) as unknown as T[];
  };
  const [extras, changes, cancels, slots] = await Promise.all([
    ranged<DatedTime>("batch_extra_session", "batch_id, session_date, start_time, end_time"),
    ranged<DatedTime>("batch_time_change", "batch_id, session_date, start_time, end_time"),
    ranged<Cancelled>("batch_cancel", "batch_id, session_date"),
    ranged<DatedTime & { picked_only: boolean }>("batch_extra_slot", "batch_id, session_date, start_time, end_time, picked_only"),
  ]);
  return {
    classes: yourClasses(batches, today, indiaMinutes(now), extras, changes, cancels),
    coming: new Map(ids.map((id) => [id, comingChanges(id, extras, changes, cancels, slots)])),
  };
}
