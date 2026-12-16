"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S11a Part F · a tiffin subscriber's side: open the seller's invite link (works once), then send a skip (one date) or
 * a pause (from–to). A notice to the seller, never an order (locked rule 9); after it, "Also tell on WhatsApp".
 */

const UUID = /^[0-9a-f-]{36}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TOKEN = /^[A-Za-z0-9_-]{32}$/;
const str = (f: FormData, k: string) => (typeof f.get(k) === "string" ? String(f.get(k)).trim() : "");

export async function acceptTiffin(form: FormData): Promise<void> {
  const token = str(form, "token");
  const back = TOKEN.test(token) ? `/tiffin/${token}` : "/";
  if (!(await accountOrGuest())) redirect(`/signin?next=${encodeURIComponent(back)}`);
  if (!TOKEN.test(token)) redirect("/tiffin/x?r=invalid");
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("tiffin_invite_accept", { p_token: token });
  const r = error ? "invalid" : String(data);
  if (r !== "linked") redirect(`${back}?r=${["invalid", "expired", "own", "busy"].includes(r) ? r : "invalid"}`);
  revalidatePath("/activities");
  redirect("/activities#tiffin");
}

export async function sendTiffinNotice(form: FormData): Promise<void> {
  if (!(await accountOrGuest())) redirect("/signin?next=/activities");
  const sub = str(form, "sub");
  const kind = str(form, "kind") === "pause" ? "pause" : "skip";
  const from = str(form, "from");
  const to = kind === "pause" ? str(form, "to") : from;
  if (!UUID.test(sub)) redirect("/activities");
  if (!DAY.test(from) || !DAY.test(to)) redirect(`/activities?te=dates#tiffin`);
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("tiffin_notice_add", { p_sub: sub, p_kind: kind, p_from: from, p_to: to });
  if (error) redirect(`/activities?te=${error.code === "22023" ? "dates" : "save"}#tiffin`);
  revalidatePath("/activities");
  redirect(`/activities?${new URLSearchParams({ ts: sub, tk: kind, tf: from, tt: to }).toString()}#tiffin`);
}

export async function cancelTiffinNotice(form: FormData): Promise<void> {
  if (!(await accountOrGuest())) redirect("/signin?next=/activities");
  const id = str(form, "notice");
  if (UUID.test(id)) await (await createSupabaseServer()).rpc("tiffin_notice_cancel", { p_id: id });
  revalidatePath("/activities");
  redirect("/activities#tiffin");
}
