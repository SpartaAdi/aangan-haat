"use client";

import { useSyncExternalStore } from "react";
import { dayDate } from "@/lib/attendance/format";
import { timeRange } from "@/lib/host/time-range";
import { goesByItself, onKept, peekTrial } from "@/lib/trials/kept";

/** Day, time and class of the trial that waits on this phone, and whether it goes out by itself. Never the child's name: someone may look over a shoulder. */
export function WaitingTrial({ code, locale, goes }: { code: string; locale: "en" | "hi"; goes: string }) {
  const text = useSyncExternalStore(
    onKept,
    () => {
      const k = peekTrial();
      return k?.code === code ? `${dayDate(k.date, locale)} · ${timeRange(k.start, k.end)} · ${k.batchName}${goesByItself(k) ? "\n" : ""}` : "";
    },
    () => null,
  );
  // Until the phone has answered, the lines keep their place, so nothing jumps under a finger.
  if (text === "") return null;
  return (
    <>
      <p className="min-h-[1lh] text-body text-ink [overflow-wrap:anywhere]" data-testid="signin-trial">{text?.trimEnd()}</p>
      {(text === null || text.endsWith("\n")) && <p className="mt-1 min-h-[2lh] text-small text-ink-2">{text && goes}</p>}
    </>
  );
}
