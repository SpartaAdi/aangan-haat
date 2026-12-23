import "server-only";
import { cache } from "react";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S10d Part E · "Advanced features" (Aditya, 14 Dec, Q3): three expert host tools a basic host doesn't need to see.
 * Read on the server (features_mine), so a hidden tool's screen parts are never sent. Off never deletes data.
 * New tool groups (S-IA build) live in host_tool: see TOOL_GROUPS below.
 */
export const ADVANCED_TOOLS = ["discounts", "fee_types", "poster"] as const;
export type AdvancedTool = (typeof ADVANCED_TOOLS)[number];

/**
 * S-IA build · the 4 new tool groups on More tools (plan B.3), stored in host_tool. A group's switch (and every row
 * it shows) appears only once its segment ships: add it to TOOL_GROUPS_LIVE then, never before (Q1: no switch that
 * does nothing).
 */
export const TOOL_GROUPS = ["levels_badges", "families_campaigns", "scheduling", "events"] as const;
export type ToolGroup = (typeof TOOL_GROUPS)[number];
export const TOOL_GROUPS_LIVE: readonly ToolGroup[] = ["scheduling", "levels_badges", "families_campaigns", "events"];
/** Groups only a class page can use (S13c: a food or service host never sees Scheduling). */
const CLASS_GROUPS: readonly ToolGroup[] = ["scheduling", "levels_badges", "families_campaigns", "events"];

export type Features = Record<AdvancedTool, boolean> & { nudge: boolean; tools: Record<ToolGroup, boolean>; levelsAvailable: boolean; familiesAvailable: boolean; eventsAvailable: boolean; competitionsAvailable: boolean };

const NO_TOOLS: Record<ToolGroup, boolean> = { levels_badges: false, families_campaigns: false, scheduling: false, events: false };

/** If the database can't answer, show every tool (no one loses a tool they use) and no nudge. New groups: Off. */
const FALLBACK: Features = { discounts: true, fee_types: true, poster: true, nudge: false, tools: NO_TOOLS, levelsAvailable: false, familiesAvailable: false, eventsAvailable: false, competitionsAvailable: false };

export function parseFeatures(data: unknown): Features {
  if (!data || typeof data !== "object") return FALLBACK;
  const d = data as Record<string, unknown>;
  const on = (k: string) => d[k] === true;
  const t = (d.tools && typeof d.tools === "object" ? d.tools : {}) as Record<string, unknown>;
  const tools = Object.fromEntries(TOOL_GROUPS.map((k) => [k, t[k] === true])) as Record<ToolGroup, boolean>;
  // S13b: a group with its own admin switch shows on More tools only while that switch is On (the database says so).
  const available = (d.available ?? {}) as Record<string, unknown>;
  const levelsAvailable = available.levels_badges === true;
  const familiesAvailable = available.families_campaigns === true;
  const eventsAvailable = available.events === true; // S13d1: enough on its own for an event page
  const competitionsAvailable = available.competitions === true; // S13d2: a tick on the event form, not a tool of its own
  return { discounts: on("discounts"), fee_types: on("fee_types"), poster: on("poster"), nudge: on("nudge"), tools, levelsAvailable, familiesAvailable, eventsAvailable, competitionsAvailable };
}

/** How many switches on More tools are On (today's 3, for class hosts, + the live new groups). */
export function toolsOn(f: Features, classHost: boolean): number {
  const old = classHost ? ADVANCED_TOOLS.filter((k) => f[k]).length : 0;
  return old + TOOL_GROUPS_LIVE.filter((k) => f.tools[k] && (classHost || !CLASS_GROUPS.includes(k))).length;
}

/** The signed-in person's switches (profile_feature + host_tool), once per request, one round trip. */
export const loadFeatures = cache(async (): Promise<Features> => {
  try {
    const { data, error } = await (await createSupabaseServer()).rpc("features_all_mine");
    return error ? FALLBACK : parseFeatures(data);
  } catch {
    return FALLBACK;
  }
});
