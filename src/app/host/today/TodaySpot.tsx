"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentProps } from "react";
import { PromptSpot } from "@/components/aangan/prompts/PromptSpot";
import { ToolReminder, TOUCHES } from "@/components/aangan/tools/ToolReminder";
import type { Reminder } from "@/lib/host/reminder";
import { optional } from "@/lib/optional";
import type { TipWords } from "./TipSpot";

const TipSpot = dynamic(() => optional(import(/* webpackChunkName: "ask" */ "./TipSpot").then((m) => m.TipSpot)), { ssr: false });

/**
 * R1, R4b · the one place where Today may ask something (PLAN.md §12). After the cards every screen knows (alerts, home
 * screen) come the two that only Today has: the reminder of an extra tool, when she is back here after a finished job,
 * else, on a quiet day, one tip. The server says whether there is a reason for either; almost always there is none.
 */
export function TodaySpot({ alerts, reminder, tip, drawn }: { /** This drawing of Today, its own number. */ drawn: string; alerts: ComponentProps<typeof PromptSpot>["alerts"]; reminder: Reminder | null; tip: TipWords | null }) {
  // False on the page the app opened with (it was drawn on the server), true on a screen reached with a tap.
  const [cameBack] = useState(useSyncExternalStore(still, () => true, () => false));
  // R5a: Back shows the phone's kept copy, from before she marked the class: "Not marked". Seen before = ask again. And
  // coming back to the app asks again: a parent's note may have come, a class may be over (a new day: src/lib/visit.ts).
  const router = useRouter();
  useEffect(() => {
    if (seen === drawn) router.refresh();
    seen = drawn;
    const again = () => document.visibilityState === "visible" && navigator.onLine && router.refresh();
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [drawn, router]);
  // ★ R4b-b: a touch counts from the first moment, also while the other cards still make up their minds.
  const busy = useRef<AbortController>(null);
  useEffect(() => {
    const c = (busy.current = new AbortController());
    const stop = () => c.abort();
    for (const e of TOUCHES) document.addEventListener(e, stop, { capture: true, passive: true, signal: c.signal });
    return stop;
  }, []);
  return <PromptSpot alerts={alerts}>{reminder ? cameBack && <ToolReminder {...reminder} busy={busy} /> : tip && <TipSpot {...tip} />}</PromptSpot>;
}

const still = () => () => {};
let seen = "";
