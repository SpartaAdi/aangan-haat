import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, indiaToday, type IsoDate } from "@/lib/attendance/rules";
import { AHEAD_DAYS } from "@/lib/message/compose";
import type { Say } from "@/lib/message/ready";
import { loadHostTrials } from "./load";
import { trialsBetween } from "./rules";

/**
 * S13g1 · how many people have a free trial on a day the host has just changed. Aangan shows them the change; the host
 * reads how many there are, also when nobody has joined the class yet.
 */
export async function trialsWaiting(supabase: SupabaseClient, x: { did: Say; page: string; batch: string | null; on?: IsoDate | null; from?: IsoDate | null; to?: IsoDate | null }): Promise<number> {
  if (x.did === "own" || x.did === "extra" || x.did === "soff") return 0;
  const [a, b] = x.did === "hol" ? [x.from, x.to] : x.did === "week" ? [x.from, addDays(indiaToday(), AHEAD_DAYS)] : [x.on, x.on];
  if (!a || !b) return 0;
  const [trials, mine] = await Promise.all([
    loadHostTrials(supabase),
    x.batch ? [x.batch] : supabase.from("batch").select("id").eq("business_id", x.page).eq("active", true).then((r) => ((r.data ?? []) as { id: string }[]).map((r) => r.id)),
  ]);
  const off = x.did === "no" || x.did === "xoff" || x.did === "hol";
  return mine.reduce((n, id) => n + trialsBetween(trials, id, a, b, off), 0);
}
