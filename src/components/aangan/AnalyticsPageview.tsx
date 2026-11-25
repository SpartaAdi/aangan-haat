"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { getAnalytics } from "@/lib/adapters/analytics";

/** Sends a sanitised page view on every route change. No-op fake when PostHog isn't configured. */
export function AnalyticsPageview() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname) getAnalytics().page(pathname);
  }, [pathname]);
  return null;
}
