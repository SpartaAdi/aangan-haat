import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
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
