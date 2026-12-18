import type { SupabaseClient } from "@supabase/supabase-js";

/** S13a Part 1 · one of her own pages that already has a UPI ID, offered on a page that has none. */
export type SameUpi = { upi: string; page: string };

type Row = { id: string; name: string; upi_id: string | null; closed_at: string | null; updated_at: string };

/**
 * Her own pages' UPI IDs. RLS on `business` lets an account read only the pages it owns ("owner reads own
 * businesses"), so another host's UPI ID can never come back from this read. Closed pages are left out.
 */
export async function loadMyUpis(supabase: SupabaseClient): Promise<Row[]> {
  const { data } = await supabase
    .from("business")
    .select("id, name, upi_id, closed_at, updated_at")
    .not("upi_id", "is", null)
    .is("closed_at", null)
    .order("updated_at", { ascending: false })
    .limit(20);
  return (data ?? []) as Row[];
}

/** The suggestion for `pageId`: the most recently edited other page with a UPI ID, or null. Pure, unit-tested. */
export function sameUpiFor(rows: readonly Row[], pageId: string): SameUpi | null {
  const r = rows.find((x) => x.id !== pageId && x.upi_id && !x.closed_at);
  return r?.upi_id ? { upi: r.upi_id, page: r.name } : null;
}
