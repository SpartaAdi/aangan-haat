"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isUuid } from "@/lib/waitlist/rules";

/** Only the offers' own screens (never a free-form address from the form). */
const WAY = /^\/host\/(message|families|trials|fees|fees\/pause\?e=[0-9a-f-]{36}&m=\d{4}-\d{2}|batches\/[0-9a-f-]{36}(\/waitlist|\/levels)?)$/;
const way = (v: FormDataEntryValue | null) => (typeof v === "string" && WAY.test(v) ? v : "/host/today");

/** The tools an offer may turn on. Anything else in the form is refused, never swapped for another tool. */
const TOOLS = ["scheduling", "levels_badges", "families_campaigns"];
/** S13b: offers after the first two live in their own table (tool_offer). */
const TOOL_OFFERS = ["levels", "families"];

/** An offer's "Turn on": switches on that one tool, nothing else, then opens it. */
export async function turnOnTool(form: FormData): Promise<void> {
  const tool = String(form.get("tool"));
  if (!TOOLS.includes(tool)) redirect(way(form.get("back")));
  const { error } = await (await createSupabaseServer()).rpc("host_tool_set", { p_tool: tool, p_on: true });
  if (!error) revalidatePath("/host", "layout");
  redirect(way(form.get(error ? "back" : "next")));
}

/** "Not now": the only write an offer makes. A class: quiet 30 days, then for good. A leave: that leave for good. */
export async function dismissOffer(form: FormData): Promise<void> {
  const target = form.get("target");
  const offer = String(form.get("offer"));
  if (isUuid(target)) await (await createSupabaseServer()).rpc(TOOL_OFFERS.includes(offer) ? "tool_offer_dismiss" : "host_offer_dismiss", { p_offer: offer, p_target: target });
  const back = way(form.get("back"));
  revalidatePath(back);
  redirect(back);
}
