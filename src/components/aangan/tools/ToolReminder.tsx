"use client";

import type { Reminder } from "@/lib/host/reminder";
import { useAsk } from "./ToolOffer";

/**
 * R4b (PLAN.md §12, style 2) · the regular reminder: one tool with its reason, in a sheet, at most every 15 days. Only when
 * she is back on Today after a finished job (PromptSpot), never offline, and only if nothing else asked in this visit.
 */
export function ToolReminder(r: Reminder) {
  const ask = useAsk("reminder");
  return ask && navigator.onLine && <ask.ReminderSheet {...r} />;
}
