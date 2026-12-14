"use server";

import { revalidatePath } from "next/cache";
import { ADVANCED_TOOLS, type AdvancedTool } from "@/lib/host/features";
import { createSupabaseServer } from "@/lib/supabase/server";

/** S10d · one Advanced features switch (own row only; the database checks who). */
export async function setFeature(tool: AdvancedTool, on: boolean): Promise<{ ok: boolean }> {
  if (!(ADVANCED_TOOLS as readonly string[]).includes(tool) || typeof on !== "boolean") return { ok: false };
  const { error } = await (await createSupabaseServer()).rpc("feature_set", { p_feature: tool, p_on: on });
  if (error) return { ok: false };
  revalidatePath("/host", "layout");
  return { ok: true };
}

/** S10d · the one-time "Want more tools?" card on Today: gone for good once dismissed. */
export async function dismissNudge(): Promise<void> {
  await (await createSupabaseServer()).rpc("feature_set", { p_feature: "nudge", p_on: true });
  revalidatePath("/host/today");
}
