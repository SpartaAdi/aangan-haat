"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { Tool, ToolFrom } from "@/lib/host/tools";
import { optional } from "@/lib/optional";
import { claim } from "@/lib/prompts/queue";

const Card = dynamic(() => optional(import("./ToolCard").then((m) => m.ToolCard)), { ssr: false });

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
 * server decides whether there is a reason; here it takes the visit's one place, or stays away. The card itself loads
 * only when it may show, so a screen without an offer pays almost nothing.
 */
export function ToolOffer(p: Offer & { className?: string; /** She stays on this screen: what to open once it is on. */ onOn?: () => void }) {
  const [mine, setMine] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMine(claim("tools", p.tool)));
    return () => cancelAnimationFrame(id);
  }, [p.tool]);
  return mine ? <Card {...p} /> : null;
}
