import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { feeStates, type FeeState } from "./states";
import type { FeesMonth } from "./format";

/** R2a · what is still open this month on these class pages: one fees_month call per page, as the Fees screen makes. */
export async function loadFeeStates(supabase: SupabaseClient, pageIds: string[], today: string): Promise<{ open: number; states: Map<string, FeeState>; said: FeesMonth["rows"]; rows: number }> {
  const months = await Promise.all(pageIds.map((id) => supabase.rpc("fees_month", { p_business: id, p_month: `${today.slice(0, 7)}-01` })));
  return feeStates(months.flatMap((m) => ((m.data as FeesMonth | null)?.rows ?? [])));
}
