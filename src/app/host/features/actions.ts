"use server";

import { revalidatePath } from "next/cache";
import { isTool, type Tool } from "@/lib/host/tools";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isUuid } from "@/lib/waitlist/rules";

export type ToolAnswer = "shown" | "not_now" | "never" | "hide" | "keep";
const ANSWERS: readonly string[] = ["shown", "not_now", "never", "hide", "keep"] satisfies ToolAnswer[];

/** R4b · one extra tool On or Off (own account only; the database checks who, and Aangan's own switch). Off deletes nothing. */
export async function setTool(tool: Tool, on: boolean): Promise<{ ok: boolean }> {
  if (!isTool(tool) || typeof on !== "boolean") return { ok: false };
  const { error } = await (await createSupabaseServer()).rpc("host_extra_set", { p_tool: tool, p_on: on });
  if (error) return { ok: false };
  revalidatePath("/host", "layout");
  return { ok: true };
}

/** The four offers from before R4b also rest the class, leave or page they were about, in their own tables. */
const OLD: Partial<Record<Tool, readonly [fn: string, offer: string]>> = {
  waitlist: ["host_offer_dismiss", "waitlist"],
  pause_fee: ["host_offer_dismiss", "pause"],
  levels_badges: ["tool_offer_dismiss", "levels"],
  families_campaigns: ["tool_offer_dismiss", "families"],
};

/**
 * The answer to a question about a tool. `regular`: it was the reminder on Today, not the moment of need. The screen isn't
 * read again: the card goes away by itself, and nothing else changed.
 */
export async function answerTool(tool: Tool, answer: ToolAnswer, { regular = false, target }: { regular?: boolean; target?: string } = {}): Promise<{ ok: boolean }> {
  if (!isTool(tool) || !ANSWERS.includes(answer)) return { ok: false };
  const supabase = await createSupabaseServer();
  const old = OLD[tool];
  if (answer === "not_now" && old && isUuid(target)) await supabase.rpc(old[0], { p_offer: old[1], p_target: target });
  const { error } = await supabase.rpc("host_extra_answer", { p_tool: tool, p_answer: answer, p_regular: regular === true });
  if (!error && answer === "hide") revalidatePath("/host", "layout");
  return { ok: !error };
}

/** Opened in a sheet or a card, where no screen of its own could say it: "New" goes. */
export async function openTool(tool: Tool): Promise<void> {
  if (isTool(tool)) await (await createSupabaseServer()).rpc("host_extra_used", { p_tool: tool });
}

/**
 * "Not now" on a leave's card while Pause a fee is On: that leave for good. A plain form, so it works before any code has
 * loaded, and the tool itself doesn't rest: it is On.
 */
export async function closePause(form: FormData): Promise<void> {
  const target = form.get("target");
  if (isUuid(target)) await (await createSupabaseServer()).rpc("host_offer_dismiss", { p_offer: "pause", p_target: target });
  revalidatePath("/host/fees");
}
