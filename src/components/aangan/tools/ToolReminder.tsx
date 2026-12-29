"use client";

import { useEffect, useState } from "react";
import type { Reminder } from "@/lib/host/reminder";

/**
 * R4b (PLAN.md §12, style 2) · the regular reminder: one tool with its reason, in a sheet, at most every 15 days. Only when
 * she is back on Today after a finished job (TodaySpot), never offline, and only if nothing else asked in this visit.
 *
 * ★ R4b-b (Aditya, 28 Dec 2026): it waits until "2 marked present · Undo" has gone, so that nobody who reaches for Undo
 * taps "Turn on". If she touches anything before that, or leaves, it stays away and doesn't count as asked: it may come
 * after a later job. She is watched from the first moment; the waiting itself is in ./ask, with the sheet.
 */
export function ToolReminder(r: Reminder) {
  const [ask, setAsk] = useState<typeof import("./ask") | null>(null);
  useEffect(() => {
    const busy = new AbortController();
    const stop = () => busy.abort();
    for (const e of ["pointerdown", "keydown", "wheel", "visibilitychange"]) document.addEventListener(e, stop, { capture: true, passive: true, signal: busy.signal });
    import(/* webpackChunkName: "ask" */ "./ask").then((m) => m.whenQuiet(busy.signal, () => setAsk(m)), () => {});
    return stop;
  }, []);
  return ask && <ask.ReminderSheet {...r} />;
}
