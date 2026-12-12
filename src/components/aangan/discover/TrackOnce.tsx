"use client";

import { useEffect } from "react";
import { track } from "@/lib/adapters/analytics/track";

/**
 * Sends one analytics event when shown, then drops its one-off marker from the address bar (?asked, ?sv, ?fu, ?v)
 * so a reload doesn't count it twice. Props are coarse facts only (the scrubber drops anything personal).
 */
export default function TrackOnce({ event, props, drop = [] }: { event: string; props?: Record<string, string | boolean>; drop?: string[] }) {
  useEffect(() => {
    track(event, props);
    if (!drop.length) return;
    const u = new URL(window.location.href);
    let changed = false;
    for (const k of drop) {
      if (!u.searchParams.has(k)) continue;
      u.searchParams.delete(k);
      changed = true;
    }
    if (changed) window.history.replaceState(window.history.state, "", u.pathname + (u.search || "") + u.hash);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per mount
  }, []);
  return null;
}
