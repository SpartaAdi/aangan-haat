"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { isMadeFood, isNoGo } from "@/lib/catalog/rules";
import { toPaise } from "@/lib/food/rules";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S11b · host actions for service and made-at-home pages. Every write goes through a SECURITY DEFINER function that
 * checks the page is hers and of the right type (private.my_business). Forms post here and come back with ?e=<code>
 * on a problem: no client JS needed. The word lists are checked here for a quick answer and again by the database.
 */

const UUID = /^[0-9a-f-]{36}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const str = (f: FormData, k: string) => (typeof f.get(k) === "string" ? String(f.get(k)).trim() : "");

async function client() {
  if (!(await accountOrGuest())) redirect("/signin?as=host&next=/host");
  return createSupabaseServer();
}

function back(path: string, e: string, extra: Record<string, string> = {}): never {
  redirect(`${path}?${new URLSearchParams({ ...extra, e }).toString()}`);
}

/** A refusal from the database, as one of the screen's error codes. */
function refusal(error: { code?: string; hint?: string | null; message?: string }): string {
  if (error.code === "23514" && error.hint === "nogo") return "nogo";
  if (error.code === "23514" && error.hint === "made_food") return "food";
  if (error.code === "23514" && error.hint === "stock") return "stock";
  if (error.code === "54000") return "full";
  return "save";
}

// ── Catalogue ────────────────────────────────────────────────────────────────────────────────────────────────────

export async function saveCatalogItem(form: FormData): Promise<void> {
  const page = str(form, "page");
  const item = str(form, "item");
  const kind = str(form, "kind") === "made" ? "made" : "service";
  if (!UUID.test(page) || (item && !UUID.test(item))) redirect("/host/catalog");
  const path = "/host/catalog/item";
  const keep: Record<string, string> = {
    ...(item ? { id: item } : {}),
    n: str(form, "name").slice(0, 60),
    p: str(form, "price").slice(0, 12),
    u: str(form, "unit").slice(0, 20),
    o: str(form, "note").slice(0, 80),
    m: str(form, "mode").slice(0, 6),
    s: str(form, "stock").slice(0, 3),
    l: str(form, "lead").slice(0, 2),
    ph: UUID.test(str(form, "photo")) ? str(form, "photo") : "",
  };
  const name = str(form, "name");
  const price = toPaise(str(form, "price"));
  const unit = str(form, "unit").slice(0, 20);
  const note = str(form, "note").slice(0, 80);
  if (!name || name.length > 60) back(path, "name", keep);
  if (price === null) back(path, "price", keep);
  if (isNoGo(name, unit, note)) back(path, "nogo", keep);
  if (kind === "made" && isMadeFood(name)) back(path, "food", keep);
  let stock: number | null = null;
  let lead: number | null = null;
  if (kind === "made") {
    const mode = str(form, "mode");
    if (mode === "stock") {
      stock = Number(str(form, "stock"));
      if (!str(form, "stock") || !Number.isInteger(stock) || stock < 0 || stock > 999) back(path, "stock_n", keep);
    } else if (mode === "order") {
      lead = Number(str(form, "lead"));
      if (!Number.isInteger(lead) || lead < 1 || lead > 60) back(path, "lead", keep);
    } else back(path, "mode", keep);
  }
  const photo = kind === "made" && UUID.test(str(form, "photo")) ? str(form, "photo") : null;
  const supabase = await client();
  const { error } = await supabase.rpc("catalog_item_save", {
    p_business: page,
    p_item: item || null,
    p_name: name,
    p_price_paise: price,
    p_unit: unit,
    p_note: note,
    p_stock: stock,
    p_lead_days: lead,
    p_photo: photo,
    p_is_on: null,
  });
  if (error) back(path, refusal(error), keep);
  revalidatePath("/host/catalog");
  redirect("/host/catalog?saved=1");
}

export async function setCatalogItemOn(form: FormData): Promise<void> {
  const item = str(form, "item");
  if (UUID.test(item)) {
    const supabase = await client();
    await supabase.rpc("catalog_item_set_on", { p_item: item, p_on: str(form, "on") === "1" });
  }
  revalidatePath("/host/catalog");
  redirect("/host/catalog");
}

export async function deleteCatalogItem(form: FormData): Promise<void> {
  const item = str(form, "item");
  if (UUID.test(item)) {
    const supabase = await client();
    await supabase.rpc("catalog_item_delete", { p_item: item });
  }
  revalidatePath("/host/catalog");
  redirect("/host/catalog");
}

/** Services: "At my home" and / or "I come to your home". */
export async function setWhere(form: FormData): Promise<void> {
  const page = str(form, "page");
  if (!UUID.test(page)) redirect("/host/catalog");
  const supabase = await client();
  const { error } = await supabase.rpc("business_set_where", { p_business: page, p_home: form.get("home") === "on", p_visit: form.get("visit") === "on" });
  if (error) back("/host/catalog", "save");
  revalidatePath("/host/catalog");
  revalidatePath("/host");
  redirect("/host/catalog?where=1");
}

/** Away until a date (or back now). The page itself shows it; the date passing clears it (read-time). */
export async function setAway(form: FormData): Promise<void> {
  const page = str(form, "page");
  const until = str(form, "until");
  const off = str(form, "off") === "1";
  if (!UUID.test(page)) redirect("/host/catalog");
  if (!off && !DAY.test(until)) back("/host/catalog/away", "away");
  const supabase = await client();
  const { error } = await supabase.rpc("business_set_away", { p_business: page, p_until: off ? null : until });
  if (error) back("/host/catalog/away", "away");
  revalidatePath("/host/catalog");
  revalidatePath("/host");
  redirect(`/host/catalog?away=${off ? "0" : "1"}`);
}

// ── Job / order log (her own records) ───────────────────────────────────────────────────────────────────────────

export async function addCatalogJob(form: FormData): Promise<void> {
  const page = str(form, "page");
  const day = str(form, "on");
  if (!UUID.test(page)) redirect("/host/catalog/jobs");
  const path = "/host/catalog/jobs/new";
  const keep: Record<string, string> = DAY.test(day) ? { d: day } : {};
  const name = str(form, "name");
  const tower = str(form, "tower");
  const flat = str(form, "flat");
  const lines = form
    .getAll("item")
    .map(String)
    .filter((id) => UUID.test(id))
    .map((id) => ({ item: id, qty: Number(form.get(`qty_${id}`) ?? 0) }))
    .filter((l) => Number.isInteger(l.qty) && l.qty >= 1 && l.qty <= 99);
  if (!name || name.length > 40) back(path, "name", keep);
  if (!tower) back(path, "tower", keep);
  if (flat && !/^\d{2,4}$/.test(flat)) back(path, "flat", keep);
  if (!DAY.test(day)) back(path, "save", keep);
  if (!lines.length) back(path, "items", keep);
  const supabase = await client();
  const { error } = await supabase.rpc("catalog_job_add", {
    p_business: page,
    p_name: name,
    p_tower: tower,
    p_flat: flat || null,
    p_on: day,
    p_note: str(form, "note").slice(0, 80) || null,
    p_lines: lines,
  });
  if (error) back(path, refusal(error), error.hint === "stock" ? { ...keep, sn: (error.details ?? "").slice(0, 60), sl: (/\d+/.exec(error.message ?? "") ?? ["0"])[0] } : keep);
  revalidatePath("/host/catalog/jobs");
  revalidatePath("/host/catalog");
  redirect("/host/catalog/jobs?added=1");
}

function jobBack(form: FormData): string {
  return str(form, "from") === "payments" ? "/host/catalog/payments" : "/host/catalog/jobs";
}

export async function setCatalogJobStatus(form: FormData): Promise<void> {
  const job = str(form, "job");
  const status = str(form, "status");
  if (UUID.test(job) && ["open", "done"].includes(status)) {
    const supabase = await client();
    await supabase.rpc("catalog_job_set_status", { p_job: job, p_status: status });
  }
  revalidatePath("/host/catalog/jobs");
  redirect(jobBack(form));
}

export async function setCatalogJobPaid(form: FormData): Promise<void> {
  const job = str(form, "job");
  const method = str(form, "method");
  if (UUID.test(job) && ["upi", "cash", "other", ""].includes(method)) {
    const supabase = await client();
    await supabase.rpc("catalog_job_set_paid", { p_job: job, p_method: method || null });
  }
  revalidatePath("/host/catalog/jobs");
  revalidatePath("/host/catalog/payments");
  redirect(jobBack(form));
}

export async function deleteCatalogJob(form: FormData): Promise<void> {
  const job = str(form, "job");
  if (UUID.test(job)) {
    const supabase = await client();
    await supabase.rpc("catalog_job_delete", { p_job: job });
  }
  revalidatePath("/host/catalog/jobs");
  revalidatePath("/host/catalog");
  redirect(jobBack(form));
}
