import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** S8 · One line in the parents' updates corner (own linked children only; the database decides). */
export type UpdateItem = {
  k: "present" | "time" | "cancel" | "message";
  at: string;
  e: string;
  child: string | null;
  class: string;
  /** the class date */
  d: string | null;
  t1: string | null;
  t2: string | null;
  t3: string | null;
  t4: string | null;
  body: string | null;
  unread: boolean;
};
/** "Yes, that's us": only the host's first name, the class name and the child's first name the host typed. */
export type MatchCard = { student: string; host: string | null; class: string; child: string | null };
export type Updates = { items: UpdateItem[]; cards: MatchCard[]; linked: boolean };

export async function loadUpdates(supabase: SupabaseClient): Promise<Updates | null> {
  const { data, error } = await supabase.rpc("my_updates");
  if (error || !data) return null;
  return data as Updates;
}

export async function loadMatchCards(supabase: SupabaseClient): Promise<MatchCard[]> {
  const { data, error } = await supabase.rpc("roster_match_cards");
  return error || !Array.isArray(data) ? [] : (data as MatchCard[]);
}

/** The bell: null = no bell (no linked child and no card); otherwise how many unread. */
export async function loadUnread(supabase: SupabaseClient): Promise<number | null> {
  const { data, error } = await supabase.rpc("updates_unread");
  return error || typeof data !== "number" ? null : data;
}
