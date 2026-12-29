"use client";

import { type RefObject, useEffect, useState } from "react";
import type { Reminder } from "@/lib/host/reminder";

/** What she does while the reminder waits for "Undo" to go. */
export const TOUCHES = ["pointerdown", "keydown", "wheel", "visibilitychange"];

/**
 * R4b (PLAN.md §12, style 2) · the regular reminder: one tool with its reason, in a sheet, at most every 15 days. Only when
 * she is back on Today after a finished job (TodaySpot), never offline, and only if nothing else asked in this visit.
 *
 * ★ R4b-b (Aditya, 28 Dec 2026): it waits until "2 marked present · Undo" has gone, so that nobody who reaches for Undo
 * taps "Turn on". If she touches anything before that, or leaves, it stays away and doesn't count as asked: it may come
 * after a later job. TodaySpot watches her from the first moment (`busy`); the waiting itself is in ./ask, with the sheet.
 */
export function ToolReminder({ busy, ...r }: Reminder & { busy: RefObject<AbortController | null> }) {
  const [ask, setAsk] = useState<typeof import("./ask") | null>(null);
  useEffect(() => {
    import(/* webpackChunkName: "ask" */ "./ask").then((m) => m.whenQuiet(busy.current!.signal, () => setAsk(m)), () => {});
  }, [busy]);
  return ask && <ask.ReminderSheet {...r} />;
}
