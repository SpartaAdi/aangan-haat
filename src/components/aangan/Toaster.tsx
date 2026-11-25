"use client";

import { Toaster as Sonner } from "sonner";

/**
 * Toast host — Sonner. Top-centre so toasts never cover the sticky action bar or bottom nav.
 * Call `toast()` from "sonner" anywhere; undo toasts use `action` with a 5s duration.
 */
export function Toaster() {
  return (
    <Sonner
      position="top-center"
      offset={{ top: "max(12px, env(safe-area-inset-top))" }}
      mobileOffset={{ top: "max(12px, env(safe-area-inset-top))" }}
      duration={4000}
      visibleToasts={2}
      toastOptions={{
        classNames: {
          toast:
            "!rounded-card !border-0 !bg-ink !text-white !shadow-card !font-sans !text-body !gap-3 !px-4 !py-3",
          actionButton: "!bg-marigold !text-ink !font-semibold !rounded-chip !min-h-9 !px-3 !text-small",
          title: "!font-semibold",
        },
      }}
    />
  );
}
