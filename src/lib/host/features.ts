import "server-only";
import { cache } from "react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { CLASS_TOOLS, FOOD_TOOLS, TOOLS, type Tool, type ToolStates } from "./tools";

/**
 * R4b · which extra tools this host has On (host_extra, read by host_extras). Read on the server, so a hidden tool's screen
 * parts are never sent. Off never deletes data. A tool whose admin switch is Off isn't in `tools` at all.
 */
export type Features = {
  tools: ToolStates;
  on: Record<Tool, boolean>;
  /** Named by the database: true for every tool this host could have, false while Aangan's own switch is Off. */
  has: Record<Tool, boolean>;
  /** S13d2: a tick on the event form, not a tool of its own. */
  competitions: boolean;
};

const all = (f: (k: Tool) => boolean) => Object.fromEntries(TOOLS.map((k) => [k, f(k)])) as Record<Tool, boolean>;
const build = (tools: ToolStates, competitions: boolean): Features => ({ tools, on: all((k) => !!tools[k]?.on), has: all((k) => !!tools[k]), competitions });

/** If the database can't answer: every tool that has no admin switch is there (nobody loses one), nothing is suggested. */
export const FALLBACK: Features = build(Object.fromEntries([...CLASS_TOOLS, ...FOOD_TOOLS, "poster" as const].map((k) => [k, { on: true, fresh: false, ask: false }])), false);

export function parseFeatures(data: unknown): Features {
  if (!data || typeof data !== "object") return FALLBACK;
  const d = data as Record<string, { on?: unknown; new?: unknown; ask?: unknown } | undefined>;
  const tools: ToolStates = {};
  for (const k of TOOLS) if (d[k] && typeof d[k] === "object") tools[k] = { on: d[k].on === true, fresh: d[k].on === true && d[k].new === true, ask: d[k].on !== true && d[k].ask === true };
  return build(tools, d.competitions?.on === true);
}

/** The signed-in person's tools, once per request, one round trip. */
export const loadFeatures = cache(async (): Promise<Features> => {
  try {
    const { data, error } = await (await createSupabaseServer()).rpc("host_extras");
    return error ? FALLBACK : parseFeatures(data);
  } catch {
    return FALLBACK;
  }
});

/** The tool was opened: "New" goes. Never in the way of the screen: a failure changes nothing. */
export async function usedTool(tool: Tool): Promise<void> {
  try {
    await (await createSupabaseServer()).rpc("host_extra_used", { p_tool: tool });
  } catch {
    /* the next opening counts */
  }
}

export type ToolReason = { target: string; [k: string]: unknown };
/** The moment of need, from the host's own records; null = nothing to say, or it rests. Asked only when it may be. */
export async function toolReason(f: Features, tool: Tool, target?: string): Promise<ToolReason | null> {
  if (!f.tools[tool]?.ask) return null;
  try {
    const { data, error } = await (await createSupabaseServer()).rpc("host_extra_offer", { p_tool: tool, p_target: target ?? null });
    return error || !data ? null : (data as ToolReason);
  } catch {
    return null;
  }
}
