"use server";

import { getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { ALLERGENS, DECLARATION_LINES, DECLARATION_VERSION, cleanFssai, toPaise } from "@/lib/food/rules";
import type { Kept } from "@/components/aangan/KeepForm";
import { contentProblem, contentRefused } from "@/lib/host/content";
import { kept } from "@/lib/host/kept";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S11a · host food actions. Every write goes through a SECURITY DEFINER function that checks the page is hers and a
 * food page (private.my_business). Forms post here and come back with ?e=<code> on a problem: no client JS needed.
 */

const UUID = /^[0-9a-f-]{36}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const str = (f: FormData, k: string) => (typeof f.get(k) === "string" ? String(f.get(k)).trim() : "");

async function client() {
  if (!(await accountOrGuest())) redirect("/signin?as=host&next=/host");
  return createSupabaseServer();
}

function back(path: string, e: string, extra: Record<string, string> = {}): never {
  const q = new URLSearchParams({ ...extra, e });
  redirect(`${path}?${q.toString()}`);
}

// ── Menu ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export async function saveMenuItem(form: FormData): Promise<void> {
  const page = str(form, "page");
  const item = str(form, "item");
  if (!UUID.test(page) || (item && !UUID.test(item))) redirect("/host/food/menu");
  // On a problem the form comes back with what she typed (no client JS to hold it).
  const keep: Record<string, string> = {
    ...(item ? { id: item } : {}),
    n: str(form, "name").slice(0, 60),
    p: str(form, "price").slice(0, 12),
    u: str(form, "unit").slice(0, 20),
    v: str(form, "veg").slice(0, 3),
    a: form.getAll("allergens").map(String).join(",").slice(0, 80),
    s: str(form, "shelf").slice(0, 5),
    sn: str(form, "shelf_note").slice(0, 60),
    m: str(form, "max").slice(0, 3),
  };
  const name = str(form, "name");
  const price = toPaise(str(form, "price"));
  const veg = str(form, "veg");
  const allergens = form.getAll("allergens").map(String).filter((a) => a === "none" || (ALLERGENS as readonly string[]).includes(a));
  const shelf = str(form, "shelf") === "keeps" ? str(form, "shelf_note") : "";
  const maxRaw = str(form, "max");
  const max = maxRaw ? Number(maxRaw) : null;
  if (!name || name.length > 60) back("/host/food/menu/item", "name", keep);
  if (price === null) back("/host/food/menu/item", "price", keep);
  if (veg !== "veg" && veg !== "egg") back("/host/food/menu/item", "mark", keep);
  if (!allergens.length || (allergens.includes("none") && allergens.length > 1)) back("/host/food/menu/item", "allergens", keep);
  if ((veg === "egg") !== allergens.includes("egg")) back("/host/food/menu/item", "eggmark", keep);
  if (contentProblem("food", name, str(form, "unit").slice(0, 20), shelf.slice(0, 60))) back("/host/food/menu/item", "content", keep);
  if (max !== null && !(Number.isInteger(max) && max >= 1 && max <= 500)) back("/host/food/menu/item", "max", keep);
  const supabase = await client();
  const { error } = await supabase.rpc("menu_item_save", {
    p_business: page,
    p_item: item || null,
    p_name: name,
    p_price_paise: price,
    p_unit: str(form, "unit").slice(0, 20),
    p_veg_mark: veg,
    p_allergens: allergens,
    p_shelf_note: shelf.slice(0, 60),
    p_max_per_day: max,
    p_is_on: null,
  });
  if (error) back("/host/food/menu/item", contentRefused(error) ? "content" : error.code === "54000" ? "full" : "save", keep);
  revalidatePath("/host/food/menu");
  redirect("/host/food/menu?saved=1");
}

export async function setMenuItemOn(form: FormData): Promise<void> {
  const item = str(form, "item");
  if (UUID.test(item)) {
    const supabase = await client();
    await supabase.rpc("menu_item_set_on", { p_item: item, p_on: str(form, "on") === "1" });
  }
  revalidatePath("/host/food/menu");
  redirect("/host/food/menu");
}

export async function deleteMenuItem(form: FormData): Promise<void> {
  const item = str(form, "item");
  if (UUID.test(item)) {
    const supabase = await client();
    await supabase.rpc("menu_item_delete", { p_item: item });
  }
  revalidatePath("/host/food/menu");
  redirect("/host/food/menu");
}

// ── FSSAI + declaration ─────────────────────────────────────────────────────────────────────────────────────────

export async function submitFssai(form: FormData): Promise<void> {
  const page = str(form, "page");
  const no = cleanFssai(str(form, "fssai"));
  if (!UUID.test(page)) redirect("/host");
  if (!no) back("/host/food/fssai", "digits");
  const supabase = await client();
  const { error } = await supabase.rpc("fssai_submit", { p_business: page, p_no: no });
  if (error) back("/host/food/fssai", error.code === "55000" ? "live" : "save");
  revalidatePath("/host");
  redirect("/host/food/fssai?sent=1");
}

export async function acceptDeclaration(form: FormData): Promise<void> {
  const page = str(form, "page");
  if (!UUID.test(page)) redirect("/host");
  // Every line must be ticked (one checkbox each). The server logs the acceptance with the version in force.
  const ticked = Array.from({ length: DECLARATION_LINES }, (_, i) => form.get(`l${i + 1}`) === "on").every(Boolean);
  if (!ticked) back("/host/food/declaration", "ticks");
  const supabase = await client();
  const { error } = await supabase.rpc("food_declaration_accept", { p_business: page, p_version: DECLARATION_VERSION });
  if (error) back("/host/food/declaration", "save");
  revalidatePath("/host");
  redirect("/host?declared=1");
}

// ── Orders (her own records) ────────────────────────────────────────────────────────────────────────────────────

/** Answers with the problem and every typed word (R2b), or goes to that day's orders. */
export async function addFoodOrder(_before: Kept, form: FormData): Promise<Kept> {
  const page = str(form, "page");
  const day = str(form, "pickup_on");
  if (!UUID.test(page)) redirect("/host/food/orders");
  const t = await getTranslations("food");
  const name = str(form, "name");
  const tower = str(form, "tower");
  const flat = str(form, "flat");
  const lines = form
    .getAll("item")
    .map(String)
    .filter((id) => UUID.test(id))
    .map((id) => ({ item: id, qty: Number(form.get(`qty_${id}`) ?? 0) }))
    .filter((l) => Number.isInteger(l.qty) && l.qty >= 1 && l.qty <= 99);
  if (!name || name.length > 40) return kept(form, t("errOrderName"));
  if (!tower) return kept(form, t("errOrderTower"));
  if (flat && !/^\d{2,4}$/.test(flat)) return kept(form, t("errOrderFlat"));
  if (!DAY.test(day)) return kept(form, t("errGeneric"));
  if (!lines.length) return kept(form, t("errOrderItems"));
  const supabase = await client();
  const { error } = await supabase.rpc("food_order_add", {
    p_business: page,
    p_name: name,
    p_tower: tower,
    p_flat: flat || null,
    p_pickup_on: day,
    p_pickup_note: str(form, "pickup_note").slice(0, 40) || null,
    p_lines: lines,
  });
  if (error) return kept(form, t("errGeneric"));
  revalidatePath("/host/food/orders");
  revalidatePath("/host/today");
  redirect(`/host/food/orders?d=${day}&added=1`);
}

/** The screen refreshes in place, so she keeps her spot in the list. */
function refreshOrders(): void {
  for (const path of ["/host/food/orders", "/host/fees", "/host/today"]) revalidatePath(path);
}

export async function setFoodOrderStatus(form: FormData): Promise<void> {
  const order = str(form, "order");
  const status = str(form, "status");
  if (UUID.test(order) && ["open", "ready", "collected"].includes(status)) {
    const supabase = await client();
    await supabase.rpc("food_order_set_status", { p_order: order, p_status: status });
  }
  refreshOrders();
}

export async function setFoodOrderPaid(form: FormData): Promise<void> {
  const order = str(form, "order");
  const method = str(form, "method");
  if (UUID.test(order) && ["upi", "cash", "other", ""].includes(method)) {
    const supabase = await client();
    await supabase.rpc("food_order_set_paid", { p_order: order, p_method: method || null });
  }
  refreshOrders();
}

export async function deleteFoodOrder(form: FormData): Promise<void> {
  const order = str(form, "order");
  if (UUID.test(order)) {
    const supabase = await client();
    await supabase.rpc("food_order_delete", { p_order: order });
  }
  refreshOrders();
}
