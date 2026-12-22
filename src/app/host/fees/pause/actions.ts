"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isUuid } from "@/lib/waitlist/rules";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Save or remove a pause (plain form post). The database checks the owner, the dates and the frozen months. */
export async function savePause(form: FormData): Promise<void> {
  const e = form.get("e");
  const m = String(form.get("m") ?? "");
  const from = String(form.get("from") ?? "");
  const to = String(form.get("to") ?? "");
  if (!isUuid(e) || !MONTH.test(m)) redirect("/host/fees");
  const s = await createSupabaseServer();
  const remove = form.get("act") === "remove";
  const args = { p_enrollment: e, p_month: `${m}-01` };
  const { data, error } = remove
    ? await s.rpc("fee_pause_remove", args)
    : await s.rpc("fee_pause_set", { ...args, p_from: DAY.test(from) ? from : null, p_to: DAY.test(to) ? to : null });
  const r = data as { ok: boolean; problem?: string } | null;
  if (!error && r?.ok) {
    revalidatePath("/host/fees");
    redirect(`/host/fees?m=${m}`);
  }
  const back = new URLSearchParams({ e, m, err: error || !r ? "failed" : (r.problem ?? "failed") });
  if (DAY.test(from) && DAY.test(to)) {
    back.set("from", from);
    back.set("to", to);
  }
  redirect(`/host/fees/pause?${back.toString()}`);
}
