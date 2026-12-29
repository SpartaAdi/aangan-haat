"use client";

import dynamic from "next/dynamic";
import { useState, useSyncExternalStore, type ComponentProps } from "react";
import { PromptSpot } from "@/components/aangan/prompts/PromptSpot";
import { ToolReminder } from "@/components/aangan/tools/ToolReminder";
import type { Reminder } from "@/lib/host/reminder";
import { optional } from "@/lib/optional";
import type { TipWords } from "./TipSpot";

const TipSpot = dynamic(() => optional(import(/* webpackChunkName: "ask" */ "./TipSpot").then((m) => m.TipSpot)), { ssr: false });

/**
 * R1, R4b · the one place where Today may ask something (PLAN.md §12). After the cards every screen knows (alerts, home
 * screen) come the two that only Today has: the reminder of an extra tool, when she is back here after a finished job,
 * else, on a quiet day, one tip. The server says whether there is a reason for either; almost always there is none.
 */
export function TodaySpot({ alerts, reminder, tip }: { alerts: ComponentProps<typeof PromptSpot>["alerts"]; reminder: Reminder | null; tip: TipWords | null }) {
  // False on the page the app opened with (it was drawn on the server), true on a screen reached with a tap.
  const [cameBack] = useState(useSyncExternalStore(still, () => true, () => false));
  return <PromptSpot alerts={alerts}>{reminder ? cameBack && <ToolReminder {...reminder} /> : tip && <TipSpot {...tip} />}</PromptSpot>;
}

const still = () => () => {};
