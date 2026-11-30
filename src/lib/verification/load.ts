import "server-only";
import type { Account } from "@/lib/auth/account";
import { createSupabaseServer } from "@/lib/supabase/server";
import { residentView, type RequestStatus, type ResidentView } from "./rules";

/** The signed-in person's own flat status (RLS: owner rows only). */
export async function loadFlatView(account: Account): Promise<ResidentView> {
  if (account.profile.flat_status === "verified") return residentView(account.profile, null);
  const supabase = await createSupabaseServer();
  const { data } = await supabase
    .from("verification_request")
    .select("status, flat_no, reason, reason_note, submitted_at")
    .eq("kind", "flat")
    .in("status", ["pending", "approved", "rejected", "expired"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return residentView(account.profile, (data as { status: RequestStatus; flat_no: string | null; reason: string | null; reason_note: string | null; submitted_at: string | null } | null) ?? null);
}
