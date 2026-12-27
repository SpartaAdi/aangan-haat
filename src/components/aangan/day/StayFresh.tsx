"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * The child's day is about now: coming back to the app, or a class ending while the screen is open, asks for it again.
 * `inMin` = minutes until what stands here stops being true, counted by the server.
 */
export function StayFresh({ inMin }: { inMin: number | null }) {
  const router = useRouter();
  useEffect(() => {
    const again = () => document.visibilityState === "visible" && router.refresh();
    const kept = (e: PageTransitionEvent) => e.persisted && router.refresh();
    document.addEventListener("visibilitychange", again);
    window.addEventListener("pageshow", kept);
    const id = inMin === null ? 0 : window.setTimeout(again, inMin * 60_000 + 5_000);
    return () => {
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("pageshow", kept);
      window.clearTimeout(id);
    };
  }, [router, inMin]);
  return null;
}
