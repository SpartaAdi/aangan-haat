import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type HostFlag = "trial" | "draft" | "attendance";
/** S13g1 · one page on /admin/hosts. Counts and dates only: never who, a number or a flat. */
export type HostRow = {
  id: string;
  name: string;
  type: "class" | "food" | "service" | "made" | "event";
  tower: string | null;
  host: string | null;
  status: "draft" | "live" | "paused";
  students: number;
  waiting: number;
  oldest: string | null;
  last_class: string | null;
  has_phone: boolean;
  flags: HostFlag[];
};

/** Flagged pages first (the database decides the flags and checks the admin session). null = couldn't load. */
export async function loadHostBoard(s: SupabaseClient): Promise<HostRow[] | null> {
  const { data, error } = await s.rpc("admin_host_board");
  return error ? null : ((data ?? []) as HostRow[]);
}
