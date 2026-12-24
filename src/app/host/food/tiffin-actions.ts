"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";
import { SUB_AHEAD_DAYS } from "@/lib/food/rules";
import { contentRefused } from "@/lib/host/content";

/**
 * S11a Part F · the seller's tiffin roster. Every write goes through a SECURITY DEFINER function that checks the page
 * (or subscriber, notice, due) is hers. Forms post here and come back to /host/food/tiffin with ?e=<code> or ?ok=1.
 * A subscriber is the adult who pays: first name + tower, flat optional and seller-only. No child data.
 */

const UUID = /^[0-9a-f-]{36}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TOWER = /^[AB]\d{1,2}$/i;
const PATH = "/host/food/tiffin";
const str = (f: FormData, k: string) => (typeof f.get(k) === "string" ? String(f.get(k)).trim() : "");

async function db() {
  if (!(await accountOrGuest())) redirect(`/signin?as=host&next=${PATH}`);
  return createSupabaseServer();
}
function fail(e: string): never {
  redirect(`${PATH}?e=${e}`);
}
function done(extra = ""): never {
  revalidatePath(PATH);
  revalidatePath("/host/today");
  redirect(`${PATH}?ok=1${extra}`);
}

export async function savePlan(form: FormData): Promise<void> {
  const page = str(form, "page");
  if (!UUID.test(page)) redirect("/host");
  const name = str(form, "name");
  const meals = Number(str(form, "meals"));
  const days = form.getAll("day").map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7);
  const rupees = Number(str(form, "price"));
  if (!name || name.length > 40 || ![1, 2, 3].includes(meals) || !days.length || !Number.isFinite(rupees) || rupees < 1 || rupees > 100000) fail("plan");
  const supabase = await db();
  const plan = str(form, "plan");
  const { error } = await supabase.rpc("tiffin_plan_save", {
    p_business: page,
    p_plan: UUID.test(plan) ? plan : null,
    p_name: name,
    p_meals: meals,
    p_days: [...new Set(days)].sort(),
    p_price_paise: Math.round(rupees * 100),
  });
  if (contentRefused(error)) redirect(`${PATH}?${new URLSearchParams({ e: "content", n: name })}`);
  if (error) fail(error.code === "22023" || error.code === "23514" ? "plan" : "save");
  done();
}

export async function saveSubscriber(form: FormData): Promise<void> {
  const page = str(form, "page");
  const plan = str(form, "plan");
  if (!UUID.test(page)) redirect("/host");
  const first = str(form, "first");
  const tower = str(form, "tower").toUpperCase();
  const flat = str(form, "flat");
  const start = str(form, "start_on");
  if (!UUID.test(plan) || !first || first.length > 30 || /\d/.test(first) || !TOWER.test(tower) || (flat && !/^\d{2,4}$/.test(flat))) fail("sub");
  const today = indiaToday();
  if (!DAY.test(start) || start < today || start > addDays(today, SUB_AHEAD_DAYS)) fail("start");
  const supabase = await db();
  const { error } = await supabase.rpc("tiffin_sub_save", { p_business: page, p_sub: null, p_plan: plan, p_first: first, p_tower: tower, p_flat: flat, p_start_on: start });
  if (error) fail(error.code === "22023" || error.code === "23514" ? "sub" : "save");
  done();
}

/** "Last tiffin on" a date (empty clears it). Keeps everything else as it was. */
export async function endSubscriber(form: FormData): Promise<void> {
  const page = str(form, "page");
  const sub = str(form, "sub");
  if (!UUID.test(page) || !UUID.test(sub)) redirect("/host");
  const ends = str(form, "ends_on");
  if (ends && !DAY.test(ends)) fail("dates");
  const supabase = await db();
  const { data: row } = await supabase.from("tiffin_subscriber").select("plan_id, first_name, flat, start_on, tower:tower_id(code)").eq("id", sub).maybeSingle();
  const r = row as { plan_id: string; first_name: string; flat: string | null; start_on: string; tower: { code: string } | null } | null;
  if (!r) fail("save");
  if (ends && ends < r.start_on) fail("dates");
  const { error } = await supabase.rpc("tiffin_sub_save", {
    p_business: page,
    p_sub: sub,
    p_plan: r.plan_id,
    p_first: r.first_name,
    p_tower: r.tower?.code ?? "",
    p_flat: r.flat ?? "",
    p_start_on: r.start_on,
    p_ends_on: ends || null,
  });
  if (error) fail(error.code === "23514" ? "dates" : "save");
  done();
}

/** A one-time invite link (30 days). The raw token comes back once in the URL so she can copy/share it. */
export async function makeInvite(form: FormData): Promise<void> {
  const sub = str(form, "sub");
  if (!UUID.test(sub)) redirect("/host");
  const supabase = await db();
  const { data, error } = await supabase.rpc("tiffin_invite_create", { p_sub: sub });
  if (error || typeof data !== "string") fail(error?.code === "55000" ? "linked" : "save");
  done(`&invite=${encodeURIComponent(data)}&sub=${sub}`);
}

/** The seller adds a skip / pause herself (for subscribers who aren't on Aangan). */
export async function addSellerNotice(form: FormData): Promise<void> {
  const sub = str(form, "sub");
  if (!UUID.test(sub)) fail("sub");
  const kind = str(form, "kind") === "pause" ? "pause" : "skip";
  const from = str(form, "from");
  const to = kind === "pause" ? str(form, "to") : from;
  if (!DAY.test(from) || !DAY.test(to)) fail("dates");
  const supabase = await db();
  const { error } = await supabase.rpc("tiffin_notice_add", { p_sub: sub, p_kind: kind, p_from: from, p_to: to });
  if (error) fail(error.code === "22023" ? "dates" : "save");
  done();
}

export async function cancelSellerNotice(form: FormData): Promise<void> {
  const id = str(form, "notice");
  if (!UUID.test(id)) redirect(PATH);
  const supabase = await db();
  await supabase.rpc("tiffin_notice_cancel", { p_id: id });
  done();
}

/** Payments › a tiffin due marked paid (UPI / cash / other): her own record (locked rule 5). */
export async function setDuePaid(form: FormData): Promise<void> {
  const due = str(form, "due");
  const method = str(form, "method");
  if (!UUID.test(due) || !["upi", "cash", "other"].includes(method)) redirect("/host/food/payments");
  const supabase = await db();
  await supabase.rpc("tiffin_due_set", { p_due: due, p_method: method });
  revalidatePath("/host/food/payments");
  revalidatePath("/host/today");
  redirect("/host/food/payments");
}
