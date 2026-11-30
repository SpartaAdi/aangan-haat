import "server-only";
import { createSupabaseServer } from "@/lib/supabase/server";

export type DraftRow = {
  id: string;
  name: string;
  type: "class" | "food" | "service" | "made" | "event";
  category: string;
  category_other: string | null;
  tower: string | null;
  source: "noticeboard" | "concierge" | "host";
  created_at: string;
  expires_at: string | null;
  claimed_at: string | null;
  owner_name: string | null;
  phone_last4: string | null;
  contact_name: string | null;
  claim_language: "en" | "hi";
  seen_on: string;
  timings_note: string | null;
  admin_note: string | null;
  link_state: "none" | "live" | "used" | "revoked" | "expired" | "claimed";
  link_expires_at: string | null;
  flagged_not_mine_at: string | null;
  claim_asked: boolean;
};

/** Every admin-made draft (admin function: role + aal2 + fresh code checked in SQL). */
export async function loadDrafts(): Promise<DraftRow[]> {
  const { data } = await (await createSupabaseServer()).rpc("admin_draft_list");
  return (data ?? []) as DraftRow[];
}
