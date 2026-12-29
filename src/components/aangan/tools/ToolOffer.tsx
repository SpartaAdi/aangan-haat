"use client";

import { useEffect, useState } from "react";
import type { Tool, ToolFrom } from "@/lib/host/tools";

export type Offer = {
  tool: Tool;
  /** The reason, from the host's own records. */
  title: string;
  /** What the tool does for it. */
  body: string;
  from: ToolFrom;
  /** Where "Turn on" leads. Without it she stays: the tool opens on this screen. */
  first?: string;
  /** The class, leave or page it is about: "Not now" also rests this one (the four offers from before R4b). */
  target?: string;
};

/**
 * R4b · the moment of need (PLAN.md §12): a tool is offered on the screen where the host's own work asks for it. The
 * server decides whether there is a reason; here it takes the visit's one place, or stays away. The card and the queue
 * load only when there is a reason, so a screen without an offer pays almost nothing.
 */
export function ToolOffer(p: Offer & { className?: string; /** She stays on this screen: what to open once it is on. */ onOn?: () => void }) {
  const ask = useAsk(p.tool);
  return ask && <ask.ToolCard {...p} />;
}

/** The part that asks, once it has the visit's place. Not loaded (no signal): no question, and nothing breaks. */
export function useAsk(who: string): typeof import("./ask") | null {
  const [ask, setAsk] = useState<typeof import("./ask") | null>(null);
  useEffect(() => {
    let here = true;
    import(/* webpackChunkName: "ask" */ "./ask").then((m) => here && m.claim("tools", who) && setAsk(m), () => {});
    return () => {
      here = false;
    };
  }, [who]);
  return ask;
}
