import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { regulars, type OrderBefore, type RegularOrder } from "./pickup";
import type { Allergen, VegMark } from "./rules";

/** One menu item as private.menu_json returns it (S11a). left = max_per_day minus today's logged quantity. */
export type MenuItem = {
  id: string;
  name: string;
  price: number;
  unit: string | null;
  veg: VegMark;
  allergens: Allergen[];
  shelf: string | null;
  max: number | null;
  on: boolean;
  left: number | null;
  /** S11a Part F: the item's drop (festive / weekly menu), and whether its "order by" has passed. */
  drop: string | null;
  closed: boolean;
};

/** S11a Part F · a festive / weekly drop (private.drop_json). */
export type MenuDrop = {
  id: string;
  name: string;
  order_by: string;
  ends_on: string;
  published: boolean;
  closed: boolean;
  items: number;
};

/** S11a Part F · tiffins on a date, per plan (count = tiffins to make; off = skips / pauses that day). */
export type TiffinDay = { plan: string; meals: number; count: number; off: number };

export type FoodStatus = {
  fssai_no: string | null;
  fssai_status: "none" | "pending" | "checked" | "rejected";
  reason: "not_found" | "name_mismatch" | "expired" | "other" | null;
  reason_note: string | null;
  decided_at: string | null;
  version: string;
  declared_at: string | null;
};

export type FoodOrder = {
  id: string;
  name: string;
  tower: string;
  flat: string | null;
  pickup_on: string;
  pickup_note: string | null;
  status: "open" | "ready" | "collected";
  paid_method: "upi" | "cash" | "other" | null;
  paid_at: string | null;
  total: number;
  lines: { name: string; qty: number; price: number }[];
};

export type FoodDay = { orders: FoodOrder[]; prep: { name: string; qty: number }[]; tiffin: TiffinDay[] };

export async function loadMenu(supabase: SupabaseClient, businessId: string): Promise<MenuItem[]> {
  const { data, error } = await supabase.rpc("menu_mine", { p_business: businessId });
  if (error) return [];
  return (data ?? []) as MenuItem[];
}

export async function loadFoodStatus(supabase: SupabaseClient, businessId: string): Promise<FoodStatus | null> {
  const { data, error } = await supabase.rpc("food_status", { p_business: businessId });
  if (error || !data) return null;
  return data as FoodStatus;
}

export async function loadFoodDay(supabase: SupabaseClient, businessId: string, day: string): Promise<FoodDay> {
  const { data, error } = await supabase.rpc("food_day", { p_business: businessId, p_on: day });
  if (error || !data) return { orders: [], prep: [], tiffin: [] };
  const d = data as FoodDay;
  return { ...d, tiffin: d.tiffin ?? [] };
}

/** ★9 · her regular customers with their newest order, from her own orders of the last 60 days (row rules: hers only). */
export async function loadRegulars(supabase: SupabaseClient, businessId: string, today: string, menu: MenuItem[]): Promise<RegularOrder[]> {
  const from = new Date(Date.parse(today) - 60 * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("food_order")
    .select("id, customer_name, customer_flat, pickup_note, tower:tower_id(code), lines:food_order_line(menu_item_id, item_name, qty)")
    .eq("business_id", businessId)
    .gte("pickup_on", from)
    .order("pickup_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(300);
  return error ? [] : regulars((data ?? []) as unknown as OrderBefore[], new Set(menu.map((m) => m.id)));
}

export async function loadFoodUnpaid(supabase: SupabaseClient, businessId: string): Promise<FoodOrder[]> {
  const { data, error } = await supabase.rpc("food_unpaid", { p_business: businessId });
  if (error) return [];
  return (data ?? []) as FoodOrder[];
}

/** Public menu of a live food page (anon allowed). Null when the page isn't a live food page. */
export type PublicMenu = { fssai_no: string | null; items: MenuItem[]; drop: MenuDrop | null };

export async function loadPublicMenu(supabase: SupabaseClient, code: string): Promise<PublicMenu | null> {
  const { data, error } = await supabase.rpc("public_menu", { p_code: code });
  if (error || !data) return null;
  const m = data as PublicMenu;
  return { ...m, drop: m.drop ?? null };
}

/** S11a Part F · the seller's running drop (draft or published), or null. */
export async function loadMyDrop(supabase: SupabaseClient, businessId: string): Promise<MenuDrop | null> {
  const { data, error } = await supabase.rpc("drop_mine", { p_business: businessId });
  if (error || !data) return null;
  return data as MenuDrop;
}

/** S11a Part F · how many neighbours follow her kitchen (a number only, never who). */
export async function loadFollowCount(supabase: SupabaseClient, businessId: string): Promise<number> {
  const { data, error } = await supabase.rpc("follow_count", { p_business: businessId });
  return error || typeof data !== "number" ? 0 : data;
}

/* ---------------- S11a Part F · tiffin roster ---------------- */

export type TiffinPlan = { id: string; name: string; meals: number; days: number[]; price: number; active: boolean };
export type TiffinSub = { id: string; plan: string; name: string; tower: string; flat: string | null; start_on: string; ends_on: string | null; linked: boolean; invited: boolean };
export type TiffinNotice = { id: string; sub?: string; kind: "skip" | "pause"; from: string; to: string; by_seller?: boolean };
export type TiffinRoster = { plans: TiffinPlan[]; subs: TiffinSub[]; notices: TiffinNotice[] };
export type TiffinMine = { id: string; kitchen: string; code: string; plan: string; meals: number; days: number[]; price: number; start_on: string; ends_on: string | null; notices: TiffinNotice[] };
export type TiffinDue = { id: string; month: string; amount: number; name: string | null; tower: string | null; plan: string; paid_method: string | null };

/** Seller: plans, subscribers (with the flat, seller-only) and notices from today on. */
export async function loadTiffinRoster(supabase: SupabaseClient, businessId: string): Promise<TiffinRoster> {
  const { data, error } = await supabase.rpc("tiffin_roster", { p_business: businessId });
  if (error || !data) return { plans: [], subs: [], notices: [] };
  return data as TiffinRoster;
}

/** Resident: their own tiffins (never the flat), for My activities. */
export async function loadTiffinMine(supabase: SupabaseClient): Promise<TiffinMine[]> {
  const { data, error } = await supabase.rpc("tiffin_mine");
  return error || !Array.isArray(data) ? [] : (data as TiffinMine[]);
}

/** Seller › Payments: unpaid tiffin dues of this month and last (this month's rows are made on first look, Q2). No name = the customer deleted their account. */
export async function loadTiffinDues(supabase: SupabaseClient, businessId: string): Promise<TiffinDue[]> {
  const { data, error } = await supabase.rpc("tiffin_dues", { p_business: businessId });
  return error || !Array.isArray(data) ? [] : (data as TiffinDue[]);
}
