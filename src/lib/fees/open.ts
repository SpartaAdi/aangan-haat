import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { feeStates, type FeeState } from "./states";
import type { FeeRow, FeesMonth } from "./format";

/**
 * R2a · what is still open this month on these class pages: one fees_month call per page, as the Fees screen makes.
 * `before` (Today, R2b): a parent who says they paid an earlier month waits for an answer too. It is not in the count.
 */
export async function loadFeeStates(supabase: SupabaseClient, pageIds: string[], today: string, before = false): Promise<{ open: number; states: Map<string, FeeState>; said: (FeeRow & { period?: string })[]; rows: number }> {
  const [months, earlier] = await Promise.all([
    Promise.all(pageIds.map((id) => supabase.rpc("fees_month", { p_business: id, p_month: `${today.slice(0, 7)}-01` }))),
    before ? Promise.all(pageIds.map((id) => supabase.rpc("fees_earlier", { p_business: id }))) : [],
  ]);
  const now = feeStates(months.flatMap((m) => (m.data as FeesMonth | null)?.rows ?? []));
  const old = feeStates(earlier.flatMap((m) => (m.data ?? []) as (FeeRow & { period: string })[]));
  return { ...now, said: [...old.said, ...now.said] };
}
