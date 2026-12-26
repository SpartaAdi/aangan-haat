"use client";

import { useEffect } from "react";
import { isOpenSource } from "@/lib/host/rules";
import { opened } from "@/lib/trials/source";
import { countPageOpen } from "../../actions";

/** Today in India, e.g. "2026-12-03" (counts are kept per India day). */
function indiaDay(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

/**
 * ?s=qr (poster) / ?s=wa (shared link): counted once per phone per page per day, then removed from the
 * address bar so a re-shared link doesn't carry it on. Runs in the browser after load, so WhatsApp's
 * link-preview reader (which doesn't run scripts) never adds a count. The "already counted today" note
 * stays on this phone only; the server learns nothing about the visitor.
 */
export function OpenCounter({ code }: { code: string }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    const source = url.searchParams.get("s");
    if (source === null) return;
    opened.s = source;
    url.searchParams.delete("s");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    if (!isOpenSource(source)) return;
    const today = indiaDay();
    const key = `ah-open:${code}:${source}:${today}`;
    try {
      // Forget earlier days' notes (one tiny key per page per day otherwise piles up).
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i);
        if (k?.startsWith("ah-open:") && !k.endsWith(`:${today}`)) window.localStorage.removeItem(k);
      }
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      // Private mode / storage blocked: count anyway (the daily cap on the server still holds).
    }
    void countPageOpen(code, source);
  }, [code]);
  return null;
}
