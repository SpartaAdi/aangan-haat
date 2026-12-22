"use server";

import { revalidatePath } from "next/cache";
import { ADVANCED_TOOLS, TOOL_GROUPS_LIVE, type AdvancedTool, type ToolGroup } from "@/lib/host/features";
import { createSupabaseServer } from "@/lib/supabase/server";

/** S10d · one More tools switch (own row only; the database checks who). S13c: the live new groups too (host_tool). */
export async function setFeature(tool: AdvancedTool | ToolGroup, on: boolean): Promise<{ ok: boolean }> {
  const group = (TOOL_GROUPS_LIVE as readonly string[]).includes(tool);
  if ((!group && !(ADVANCED_TOOLS as readonly string[]).includes(tool)) || typeof on !== "boolean") return { ok: false };
  const supabase = await createSupabaseServer();
  const { error } = group ? await supabase.rpc("host_tool_set", { p_tool: tool, p_on: on }) : await supabase.rpc("feature_set", { p_feature: tool, p_on: on });
  if (error) return { ok: false };
  revalidatePath("/host", "layout");
  return { ok: true };
}

/** S10d · the one-time "Want more tools?" card on Today: gone for good once dismissed. */
export async function dismissNudge(): Promise<void> {
  await (await createSupabaseServer()).rpc("feature_set", { p_feature: "nudge", p_on: true });
  revalidatePath("/host/today");
}
