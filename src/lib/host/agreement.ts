import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * S12b Part 3 (Q3) · has this person ticked the Host Agreement at the version in force?
 * The database decides (host_agreement_done); any error reads as "not yet", so the screen shows rather than skips.
 */
export async function hostAgreementDone(supabase: SupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.rpc("host_agreement_done");
  return !error && data === true;
}

/** Runs a live or paused page and still owes the current tick (host screens send them to /host/agreement once). */
export async function hostAgreementNeeded(supabase: SupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.rpc("host_agreement_needed");
  return !error && data === true;
}
