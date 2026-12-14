import "server-only";
import { cache } from "react";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S10d Part E · "Advanced features" (Aditya, 14 Dec, Q3): three expert host tools a basic host doesn't need to see.
 * Read on the server (features_mine), so a hidden tool's screen parts are never sent. Off never deletes data.
 * Later segments add their tools here and to the database check (profile_feature.feature).
 */
export const ADVANCED_TOOLS = ["discounts", "fee_types", "poster"] as const;
export type AdvancedTool = (typeof ADVANCED_TOOLS)[number];
export type Features = Record<AdvancedTool, boolean> & { nudge: boolean };

/** If the database can't answer, show every tool (no one loses a tool they use) and no nudge. */
const FALLBACK: Features = { discounts: true, fee_types: true, poster: true, nudge: false };

export function parseFeatures(data: unknown): Features {
  if (!data || typeof data !== "object") return FALLBACK;
  const d = data as Record<string, unknown>;
  const on = (k: string) => d[k] === true;
  return { discounts: on("discounts"), fee_types: on("fee_types"), poster: on("poster"), nudge: on("nudge") };
}

/** The signed-in person's switches, once per request. */
export const loadFeatures = cache(async (): Promise<Features> => {
  try {
    const { data, error } = await (await createSupabaseServer()).rpc("features_mine");
    return error ? FALLBACK : parseFeatures(data);
  } catch {
    return FALLBACK;
  }
});
