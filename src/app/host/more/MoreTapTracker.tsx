"use client";

import { useEffect } from "react";
import { track } from "@/lib/adapters/analytics/track";

/**
 * S-IA build (Q4): one listener for the whole More screen. A tap on a row sends `more_row_tap` with the row's id only
 * (data-more-row, a fixed word like "tips"): no names, no page, nothing personal. The plan's measure for rows nobody taps.
 */
export default function MoreTapTracker() {
  useEffect(() => {
    const on = (e: Event) => {
      const row = (e.target as Element | null)?.closest?.("[data-more-row]")?.getAttribute("data-more-row");
      if (row) track("more_row_tap", { row });
    };
    document.addEventListener("click", on, true);
    return () => document.removeEventListener("click", on, true);
  }, []);
  return null;
}
