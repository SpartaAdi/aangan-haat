import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { WeekLine } from "./rules";

/** The caller's own next 7 days. Can't load (or an older database) = no strip; the cards below stay as they are. */
export async function loadMyWeek(s: SupabaseClient): Promise<WeekLine[]> {
  try {
    const { data, error } = await s.rpc("my_week");
    return error || !Array.isArray(data) ? [] : (data as WeekLine[]);
  } catch {
    return [];
  }
}
