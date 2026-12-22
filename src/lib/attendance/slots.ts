import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AbsentList, Sheet } from "./load";
import type { IsoDate } from "./rules";

/**
 * S13c · A second class of a batch on one date (table batch_extra_slot): for the whole batch, or for chosen students
 * (picked_only). Its marks live apart from the normal class's, so one can never overwrite the other.
 */
export type Slot = { id: string; batch_id: string; session_date: IsoDate; start_time: string; end_time: string; picked_only: boolean };

/** The host's own slots between two dates (owner-only RLS), by date and time. */
export async function loadSlots(supabase: SupabaseClient, batchId: string, from: IsoDate, to: IsoDate): Promise<Slot[]> {
  const { data } = await supabase
    .from("batch_extra_slot")
    .select("id, batch_id, session_date, start_time, end_time, picked_only")
    .eq("batch_id", batchId)
    .gte("session_date", from)
    .lte("session_date", to)
    .order("session_date")
    .order("start_time")
    .order("id");
  return (data ?? []) as Slot[];
}

/** Message key (namespace "slot") for "Extra class" / "2nd class" / "3rd class". n = its place that day (SQL slot_nth). */
export const nthKey = (n: number): "n1" | "n2" | "n3" => (n <= 1 ? "n1" : n === 2 ? "n2" : "n3");

export type SlotSheet = Omit<Sheet, "cancelled" | "extra"> & { n: number; picked: boolean };

/** null = not this host's class, archived, or out of the 30-day window. */
export async function loadSlotSheet(supabase: SupabaseClient, slotId: string): Promise<SlotSheet | null> {
  const { data, error } = await supabase.rpc("extra_slot_sheet", { p_slot: slotId });
  if (error) {
    if (error.code === "42501" || error.code === "55000" || error.code === "22023") return null;
    throw new Error("extra_slot_sheet failed");
  }
  return data as SlotSheet;
}

export type SlotAbsent = AbsentList & { date: IsoDate; start: string; end: string };

export async function loadSlotAbsent(supabase: SupabaseClient, slotId: string): Promise<SlotAbsent | null> {
  const { data, error } = await supabase.rpc("extra_slot_absent", { p_slot: slotId });
  if (error) {
    if (error.code === "42501" || error.code === "22023") return null;
    throw new Error("extra_slot_absent failed");
  }
  return data as SlotAbsent;
}
