import "server-only";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * Has this person never made a single choice on the consent screen? Only then may "Cancel" delete the half-made account.
 * A list that could not be read is not an empty list: `loadAccount` shows both as "nothing agreed", and Cancel then
 * deleted a host's account with every page and student in it (R5b, 31 Dec 2026).
 */
export async function neverAgreed(): Promise<boolean> {
  const { data, error } = await (await createSupabaseServer()).from("consent_current").select("purpose").limit(1);
  return !error && data?.length === 0;
}
