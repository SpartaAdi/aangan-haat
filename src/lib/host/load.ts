import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BusinessType } from "@/lib/onboarding/catalog";
import type { Checklist, HostStateKey, PageReason, PhotoReason } from "./rules";

export type MyPage = {
  id: string;
  type: BusinessType;
  category: string;
  category_other: string | null;
  name: string;
  bio: string | null;
  timings_note: string | null;
  host_states: HostStateKey[] | null;
  host_states_at: string | null;
  location_kind: "tower" | "clubhouse";
  status: "draft" | "live" | "paused";
  status_reason: PageReason | null;
  status_note: string | null;
  page_code: string;
  published_at: string | null;
  tower: { code: string } | null;
};

export type MyPhoto = {
  id: string;
  business_id: string;
  status: "uploading" | "pending" | "live" | "rejected" | "removed";
  sort: number;
  width: number | null;
  height: number | null;
  reason: PhotoReason | null;
  reason_note: string | null;
  moved_at: string | null;
};

const PAGE_COLUMNS =
  "id, type, category, category_other, name, bio, timings_note, host_states, host_states_at, location_kind, status, status_reason, status_note, page_code, published_at, tower:tower_id(code)";

/** The host's page: her newest (a claimed concierge draft counts as newest). RLS: owner only. */
export async function loadMyPage(supabase: SupabaseClient): Promise<MyPage | null> {
  const { data } = await supabase
    .from("business")
    .select(PAGE_COLUMNS)
    .order("claimed_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as unknown as MyPage | null) ?? null;
}

export async function loadChecklist(supabase: SupabaseClient, businessId: string): Promise<Checklist | null> {
  const { data, error } = await supabase.rpc("business_checklist", { p_business: businessId });
  if (error || !data) return null;
  return data as Checklist;
}

/** Her photos, in page order, without uploads in progress or ones she removed. */
export async function loadMyPhotos(supabase: SupabaseClient, businessId: string): Promise<MyPhoto[]> {
  const { data } = await supabase
    .from("business_photo")
    .select("id, business_id, status, sort, width, height, reason, reason_note, moved_at")
    .eq("business_id", businessId)
    .in("status", ["pending", "live", "rejected"])
    .order("sort", { ascending: true })
    .order("created_at", { ascending: true });
  return (data ?? []) as MyPhoto[];
}
