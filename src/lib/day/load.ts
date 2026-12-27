import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MyDay } from "./rules";

/**
 * The caller's own children today (R3b). Never in a shared cache: it is read with the caller's own session on every
 * request. Can't load, or an older database: nothing is shown, and the rest of the screen stays as it is.
 */
export async function loadMyDay(s: SupabaseClient, month = false): Promise<MyDay | null> {
  try {
    const { data, error } = await s.rpc("my_day", month ? { p_month: true } : {});
    return error || !data ? null : (data as MyDay);
  } catch {
    return null;
  }
}
