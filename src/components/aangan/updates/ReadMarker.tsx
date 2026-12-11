"use client";

import { useEffect } from "react";
import { markUpdatesRead } from "@/app/(resident)/updates/actions";

/** Marks the updates corner read once it has been shown on this phone (never on server render or prefetch). */
export function ReadMarker() {
  useEffect(() => {
    if (document.visibilityState === "visible") void markUpdatesRead();
    else {
      const on = () => {
        if (document.visibilityState === "visible") {
          void markUpdatesRead();
          document.removeEventListener("visibilitychange", on);
        }
      };
      document.addEventListener("visibilitychange", on);
      return () => document.removeEventListener("visibilitychange", on);
    }
  }, []);
  return null;
}
