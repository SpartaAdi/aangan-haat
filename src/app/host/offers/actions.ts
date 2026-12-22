"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isUuid } from "@/lib/waitlist/rules";

/** Only the offers' own screens (never a free-form address from the form). */
const WAY = /^\/host\/(trials|fees|fees\/pause\?e=[0-9a-f-]{36}&m=\d{4}-\d{2}|batches\/[0-9a-f-]{36}(\/waitlist|\/levels)?)$/;
const way = (v: FormDataEntryValue | null) => (typeof v === "string" && WAY.test(v) ? v : "/host/today");

/** An offer's "Turn on": switches on that one tool, nothing else, then opens it. */
export async function turnOnTool(form: FormData): Promise<void> {
  const { error } = await (await createSupabaseServer()).rpc("host_tool_set", { p_tool: form.get("tool") === "levels_badges" ? "levels_badges" : "scheduling", p_on: true });
  if (!error) revalidatePath("/host", "layout");
  redirect(way(form.get(error ? "back" : "next")));
}

/** "Not now": the only write an offer makes. A class: quiet 30 days, then for good. A leave: that leave for good. */
export async function dismissOffer(form: FormData): Promise<void> {
  const target = form.get("target");
  const offer = String(form.get("offer"));
  // S13b: offers after the first two live in their own table (tool_offer).
  if (isUuid(target)) await (await createSupabaseServer()).rpc(offer === "levels" ? "tool_offer_dismiss" : "host_offer_dismiss", { p_offer: offer, p_target: target });
  const back = way(form.get("back"));
  revalidatePath(back);
  redirect(back);
}
