"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { Reminder } from "@/lib/host/reminder";
import { optional } from "@/lib/optional";
import { claim } from "@/lib/prompts/queue";

const Sheet = dynamic(() => optional(import("./ReminderSheet").then((m) => m.ReminderSheet)), { ssr: false });

/**
 * R4b (PLAN.md §12, style 2) · the regular reminder: one tool with its reason, in a sheet, at most every 15 days. Only when
 * she is back on Today after a finished job (PromptSpot), never offline, and only if nothing else asked in this visit.
 */
export function ToolReminder(r: Reminder) {
  const [mine, setMine] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMine(navigator.onLine && claim("tools", "reminder")));
    return () => cancelAnimationFrame(id);
  }, []);
  return mine ? <Sheet {...r} /> : null;
}
