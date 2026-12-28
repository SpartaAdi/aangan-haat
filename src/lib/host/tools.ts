import type { BusinessType } from "@/lib/onboarding/catalog";

/**
 * R4b · Extra tools (PLAN.md §12): the app's own list. The database keeps a short name per host (host_extra) and no list.
 * Never a tool: attendance, students, fees, message, trials, share, Excel, language, help, privacy, consent, report,
 * delete account, or anything that keeps money right.
 */
export const CLASS_TOOLS = ["waitlist", "second_class", "pause_fee", "discounts", "fee_types"] as const;
export const FOOD_TOOLS = ["tiffin_list", "special_menu"] as const;
/** Behind Aditya's own admin switch too. Off there: the database doesn't even name them. */
export const GATED_TOOLS = ["levels_badges", "families_campaigns", "events"] as const;
export const TOOLS = [...CLASS_TOOLS, ...GATED_TOOLS, ...FOOD_TOOLS, "poster"] as const;
export type Tool = (typeof TOOLS)[number];
/** The ones the usage count `tool_turned_on` may name: never a tool behind an admin switch. */
export const COUNTED_TOOLS: readonly Tool[] = [...CLASS_TOOLS, ...FOOD_TOOLS, "poster"];
export const isTool = (v: unknown): v is Tool => (TOOLS as readonly unknown[]).includes(v);

/** `fresh`: turned on and not opened yet ("New"). `ask`: it may be suggested now. */
export type ToolState = { on: boolean; fresh: boolean; ask: boolean };
export type ToolStates = Partial<Record<Tool, ToolState>>;

/** The tools of a host with these pages, in the order of the list. One this host can't have isn't in it. */
export function toolsFor(types: BusinessType[], states: ToolStates): Tool[] {
  const has = (t: BusinessType) => types.includes(t);
  return [...(has("class") ? [...CLASS_TOOLS, ...GATED_TOOLS] : []), ...(has("food") ? FOOD_TOOLS : []), ...(types.length ? (["poster"] as const) : [])].filter((k) => states[k]);
}

/** Where "Turn on" was tapped: the fixed words of tool_turned_on (posthog-config.ts lets nothing else through). */
export const TOOL_FROM = ["tools", "batch", "trials", "message", "fees", "card", "extra", "batch-form", "orders", "page", "today"] as const;
export type ToolFrom = (typeof TOOL_FROM)[number];
