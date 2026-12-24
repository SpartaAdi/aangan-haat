"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { getAnalytics } from "@/lib/adapters/analytics";
import { TRACK_EVENT } from "@/lib/adapters/analytics/track";

/**
 * Sends a sanitised page view on every route change. No-op fake when PostHog isn't configured.
 * Also forwards events screens send with track() from "@/lib/adapters/analytics/track" (one copy of the adapter).
 */
export function AnalyticsPageview() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname) return;
    getAnalytics().page(pathname);
    // R1: what no screen has to wait for (src/lib/visit.ts). No connection: this visit simply isn't counted.
    import("@/lib/visit").then((v) => v.arrived(pathname)).catch(() => {});
  }, [pathname]);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ event?: unknown; props?: unknown }>).detail;
      if (d && typeof d.event === "string") getAnalytics().track(d.event, (d.props as Record<string, unknown>) ?? undefined);
    };
    window.addEventListener(TRACK_EVENT, on);
    return () => window.removeEventListener(TRACK_EVENT, on);
  }, []);
  return null;
}
