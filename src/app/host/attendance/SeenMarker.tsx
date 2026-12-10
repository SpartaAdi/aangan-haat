"use client";

import { useEffect, useRef } from "react";
import { markNoticesSeen } from "./actions";

/**
 * S6b · "Seen ✓" for parents. Put it next to a list of parents' notices: once that spot is actually on screen in a
 * visible tab, the notices are marked seen (once). Never during the server render or a prefetch (Aditya, 10 Dec).
 */
export function SeenMarker({ ids }: { ids: string[] }) {
  const el = useRef<HTMLSpanElement>(null);
  const done = useRef(false);
  const key = ids.join(",");
  useEffect(() => {
    const node = el.current;
    if (!node || !key || done.current) return;
    const send = () => {
      if (done.current || document.visibilityState !== "visible") return;
      done.current = true;
      void markNoticesSeen(key.split(","));
    };
    let onScreen = false;
    const io = new IntersectionObserver((entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      if (onScreen) send();
    });
    io.observe(node);
    const vis = () => onScreen && send();
    document.addEventListener("visibilitychange", vis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
    };
  }, [key]);
  return <span ref={el} aria-hidden className="block h-px w-full" />;
}
