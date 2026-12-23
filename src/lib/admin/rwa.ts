import "server-only";
import type { createSupabaseServer } from "@/lib/supabase/server";

export const TIMES = ["before_12", "from_12", "from_4", "from_8"] as const;

/**
 * S13g2 run 2 · the monthly page for the RWA. Every "fewer than 5 hosts" rule is applied in the database
 * (admin_rwa_month), so a number that must stay hidden never gets here: null = "too few to show".
 */
export type RwaMonth = {
  /** Last month in India, "2026-12". */
  month: string;
  /** The day it was counted. */
  day: string;
} & (
  | { enough: false }
  | {
      enough: true;
      types: Array<{ type: "class" | "food" | "service" | "made" | "event"; pages: number }>;
      /** Pages of all the types counted together; null = every type has a line of its own. */
      other: number | null;
      /** Classes in a normal week. */
      times: Record<(typeof TIMES)[number], number | null>;
      held: number | null;
    }
);

/** null = couldn't load (never shown as "not enough hosts"). Each call writes one audit_log line: the month only. */
export async function loadRwaMonth(supabase: Awaited<ReturnType<typeof createSupabaseServer>>): Promise<RwaMonth | null> {
  const { data, error } = await supabase.rpc("admin_rwa_month");
  return error || !data ? null : (data as RwaMonth);
}
