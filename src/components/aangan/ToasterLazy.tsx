"use client";

import { useEffect, useState, type ComponentType } from "react";
import { TOAST_HOST_EVENT } from "@/lib/toast-event";

/**
 * Sonner (~9 KB gz) downloads only when the first toast is shown, not on every page.
 * `notify()` from "@/lib/toast" asks for the host, waits for it to mount, then shows the toast.
 */
export function ToasterLazy() {
  const [Host, setHost] = useState<ComponentType | null>(null);
  useEffect(() => {
    const load = () => {
      void import("./Toaster").then((m) => {
        setHost(() => m.Toaster);
        window.dispatchEvent(new Event(`${TOAST_HOST_EVENT}:ready`));
      });
    };
    // Answers every request (S9d): Mark attendance asks on the first touch, then notify() asks again for the first toast.
    window.addEventListener(TOAST_HOST_EVENT, load);
    return () => window.removeEventListener(TOAST_HOST_EVENT, load);
  }, []);
  return Host ? <Host /> : null;
}
