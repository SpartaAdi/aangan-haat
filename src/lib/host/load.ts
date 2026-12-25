import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BusinessType } from "@/lib/onboarding/catalog";
import type { Checklist, HostAnswers, PageReason, PhotoReason } from "./rules";
import type { Timings } from "./timings";

export type MyPage = {
  id: string;
  type: BusinessType;
  category: string;
  category_other: string | null;
  name: string;
  bio: string | null;
  timings_note: string | null;
  timings: Timings | null;
  host_answers: HostAnswers | null;
  host_states_at: string | null;
  location_kind: "tower" | "clubhouse";
  status: "draft" | "live" | "paused";
  status_reason: PageReason | null;
  status_note: string | null;
  /** S-AUDIT 2a: a pause by Aangan that stays with a closed or unpublished page until an admin lifts it. */
  stop_reason: PageReason | null;
  page_code: string;
  published_at: string | null;
  /** S7d: set while the host has closed the page (off Aangan; deleted for good 90 days later). */
  closed_at: string | null;
  created_at: string;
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
  "id, type, category, category_other, name, bio, timings_note, timings, host_answers, host_states_at, location_kind, status, status_reason, status_note, stop_reason, page_code, published_at, closed_at, tower:tower_id(code)";

/** S6c: the page the host chose to work on (several pages per login). Checked against her own pages every read. */
export const PAGE_COOKIE = "aangan_page";

type PageRow = MyPage & { updated_at: string; claimed_at: string | null };

/**
 * All of the host's pages (RLS: owner only), most relevant first: published (live / paused), then the one she
 * worked on most recently, then the claimed one, then the newest. (S4 fix, Aditya 2 Dec: never jump to another draft.)
 * S7d: closed pages always last, so a host with an open page never lands on a closed one by default.
 */
export async function loadMyPages(supabase: SupabaseClient): Promise<MyPage[]> {
  const { data } = await supabase
    .from("business")
    .select(`${PAGE_COLUMNS}, updated_at, claimed_at, created_at`)
    // S7d: closed pages stay 90 days and don't count toward the 3, so order open pages first IN SQL before the cap.
    .order("closed_at", { ascending: true, nullsFirst: true })
    .order("updated_at", { ascending: false })
    .limit(20);
  const rows = (data ?? []) as unknown as PageRow[];
  const published = (r: MyPage) => (r.status === "live" || r.status === "paused" ? 1 : 0);
  const closed = (r: MyPage) => (r.closed_at ? 1 : 0);
  rows.sort(
    (a, b) =>
      closed(a) - closed(b) ||
      published(b) - published(a) ||
      b.updated_at.localeCompare(a.updated_at) ||
      (b.claimed_at ?? "").localeCompare(a.claimed_at ?? "") ||
      b.created_at.localeCompare(a.created_at),
  );
  return rows;
}

/** The page every host screen works on: the one she chose (S6c), else the first of loadMyPages. */
export async function loadMyPage(supabase: SupabaseClient): Promise<MyPage | null> {
  return pickPage(await loadMyPages(supabase), (await cookies()).get(PAGE_COOKIE)?.value);
}

export function pickPage<T extends { id: string }>(pages: T[], chosen: string | undefined): T | null {
  return pages.find((p) => p.id === chosen) ?? pages[0] ?? null;
}

/**
 * R2a · the page a daily screen works on (students, orders, payments, messages): the chosen one when it is of that kind,
 * else her first open page of that kind. So a host with two kinds of page never has to switch pages for daily work.
 * `closedToo`: her own records of a page she closed (Excel) stay within reach while that page is the chosen one.
 */
export async function loadMyPageOf(supabase: SupabaseClient, types: readonly BusinessType[], closedToo = false): Promise<MyPage | null> {
  const chosen = (await cookies()).get(PAGE_COOKIE)?.value;
  const fits = (await loadMyPages(supabase)).filter((p) => types.includes(p.type));
  return (closedToo && fits.find((p) => p.id === chosen)) || pickPage(fits.filter((p) => !p.closed_at), chosen);
}

/**
 * R2a · the page of hers that a batch belongs to, whichever page is chosen. Not her batch (or no batch) → the page
 * loadMyPageOf gives, so the database refuses exactly as before.
 */
export async function loadPageOfBatch(supabase: SupabaseClient, batchId: string | null): Promise<MyPage | null> {
  if (batchId) {
    const [{ data }, pages] = await Promise.all([supabase.from("batch").select("business_id").eq("id", batchId).maybeSingle(), loadMyPages(supabase)]);
    const own = pages.find((p) => p.type === "class" && p.id === (data as { business_id?: string } | null)?.business_id);
    if (own) return own;
  }
  return loadMyPageOf(supabase, ["class"]);
}

/** S6c: the switcher list (host_pages): her pages, whether each can be deleted (an empty, never-published draft). */
export type HostPageItem = {
  id: string;
  name: string;
  type: BusinessType;
  status: "draft" | "live" | "paused";
  page_code: string;
  published: boolean;
  can_delete: boolean;
  /** S7d: closed pages (listed last) and, for the Close screen, active batches + students still in one. */
  closed_at: string | null;
  open_batches: number;
  open_students: number;
};
export async function loadHostPages(supabase: SupabaseClient): Promise<HostPageItem[]> {
  const { data, error } = await supabase.rpc("host_pages");
  if (error) throw new Error("host_pages failed");
  return (data ?? []) as HostPageItem[];
}

/** S-AUDIT 2a: why no page of hers can be published now (business_publish re-checks it). null = nothing in the way. */
export async function loadPublishBlock(supabase: SupabaseClient): Promise<"leaving" | "stopped" | null> {
  const { data } = await supabase.rpc("host_publish_block");
  return data === "leaving" || data === "stopped" ? data : null;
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

/** S4b · opens of the host's page in the last 7 days (today + 6 days back, India time). Owner only. */
export async function loadOpensWeek(supabase: SupabaseClient, businessId: string): Promise<{ qr: number; wa: number } | null> {
  const { data, error } = await supabase.rpc("page_opens_week", { p_business: businessId });
  if (error || !data || typeof data !== "object") return null;
  const d = data as { qr?: unknown; wa?: unknown };
  return { qr: Number(d.qr) || 0, wa: Number(d.wa) || 0 };
}

/**
 * The signed-in person's page, once per request (layout + page share it). S6a: the host bar and the "open the app →
 * Today" landing need the page type.
 */
export const loadMyPageOnce = cache(async (): Promise<MyPage | null> => {
  // S9b: picked from the same once-per-request list as the host bar, so a screen asks the database once, not twice.
  return pickPage(await loadMyPagesOnce(), (await cookies()).get(PAGE_COOKIE)?.value);
});

/** Every page of the signed-in person, once per request. */
export const loadMyPagesOnce = cache(async (): Promise<MyPage[]> => {
  return loadMyPages(await createSupabaseServer()).catch(() => []);
});

/**
 * The page types with a Today of their own: classes (S6a), food (S11a), services and made-at-home (S11b).
 * Not events yet: /host/today sends an event-only host back to /host (their Today is S13d1 run 2).
 */
export const TODAY_TYPES: readonly BusinessType[] = ["class", "food", "service", "made"];
export const hasToday = (p: Pick<MyPage, "type" | "closed_at">) => TODAY_TYPES.includes(p.type) && !p.closed_at;

/**
 * Host view + any open page with a Today = the host bar, and the app opens on Today.
 * S13d1: was isClassHostView and left out service / made-at-home pages, so those hosts had no bar and no way to Today.
 */
export async function hasHostToday(lastMode: string | null | undefined): Promise<boolean> {
  if (lastMode !== "host") return false;
  return (await loadMyPagesOnce()).some(hasToday);
}
