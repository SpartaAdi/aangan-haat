"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { getAnalytics } from "@/lib/adapters/analytics";
import { TRACK_EVENT } from "@/lib/adapters/analytics/track";
import { watchVisit } from "@/lib/prompts/queue";
import { screenName } from "@/lib/screen-name";

/**
 * Sends a sanitised page view on every route change. No-op fake when PostHog isn't configured.
 * Also forwards events screens send with track() from "@/lib/adapters/analytics/track" (one copy of the adapter).
 */
export function AnalyticsPageview() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname) getAnalytics().page(pathname);
  }, [pathname]);
  // R1: this day counts, and taps keep the visit open (one prompt per visit).
  useEffect(watchVisit, []);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ event?: unknown; props?: unknown }>).detail;
      if (d && typeof d.event === "string") getAnalytics().track(d.event, (d.props as Record<string, unknown>) ?? undefined);
    };
    // R1: "Need help?" on any screen (a plain link or a button, marked data-help) counts as help_opened + the screen's name.
    const help = (e: Event) => {
      if ((e.target as Element | null)?.closest?.("[data-help]")) getAnalytics().track("help_opened", { screen: screenName(location.pathname) });
    };
    window.addEventListener(TRACK_EVENT, on);
    document.addEventListener("click", help);
    return () => {
      window.removeEventListener(TRACK_EVENT, on);
      document.removeEventListener("click", help);
    };
  }, []);
  return null;
}
