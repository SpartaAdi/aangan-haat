import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CatalogKind, Serves } from "./rules";

/** One item as private.catalog_json returns it (S11b). photo = id of an approved page photo, else null. */
export type CatalogItem = {
  id: string;
  kind: CatalogKind;
  name: string;
  price: number;
  unit: string | null;
  note: string | null;
  /** Made, "N in stock" (0 = Sold out). */
  stock: number | null;
  /** Made, "Made to order · ready in N days". */
  lead: number | null;
  on: boolean;
  photo: string | null;
  /** Host only: the photo she picked, even while it waits for review. */
  photo_set?: string | null;
};

export type CatalogMine = {
  items: CatalogItem[];
  serves_at: Serves[] | null;
  away_until: string | null;
  photos: { id: string; live: boolean }[];
};

export type PublicCatalog = { items: CatalogItem[]; serves_at: Serves[] | null; away_until: string | null };

export type CatalogJob = {
  id: string;
  name: string;
  tower: string;
  flat: string | null;
  on: string;
  note: string | null;
  status: "open" | "done";
  paid_method: "upi" | "cash" | "other" | null;
  paid_at: string | null;
  total: number;
  lines: { name: string; qty: number; price: number }[];
};

const EMPTY: CatalogMine = { items: [], serves_at: null, away_until: null, photos: [] };

export async function loadCatalogMine(supabase: SupabaseClient, businessId: string): Promise<CatalogMine> {
  const { data, error } = await supabase.rpc("catalog_mine", { p_business: businessId });
  if (error || !data) return EMPTY;
  return { ...EMPTY, ...(data as CatalogMine) };
}

/** Public catalogue of a live service / made page (anon allowed). Null when the page isn't one. */
export async function loadPublicCatalog(supabase: SupabaseClient, code: string): Promise<PublicCatalog | null> {
  const { data, error } = await supabase.rpc("public_catalog", { p_code: code });
  if (error || !data) return null;
  return data as PublicCatalog;
}

/** Her log: every job from 7 days ago on (today, upcoming, last week). */
export async function loadCatalogJobs(supabase: SupabaseClient, businessId: string): Promise<CatalogJob[]> {
  const { data, error } = await supabase.rpc("catalog_jobs", { p_business: businessId });
  return error || !Array.isArray(data) ? [] : (data as CatalogJob[]);
}

export async function loadCatalogUnpaid(supabase: SupabaseClient, businessId: string): Promise<CatalogJob[]> {
  const { data, error } = await supabase.rpc("catalog_unpaid", { p_business: businessId });
  return error || !Array.isArray(data) ? [] : (data as CatalogJob[]);
}
