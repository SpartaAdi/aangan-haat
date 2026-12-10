"use client";

import { Toaster as Sonner } from "sonner";

const TOP = "max(12px, env(safe-area-inset-top))";
// Bottom toasts (Mark attendance only): above the screen's button bar (--toast-above, its height incl. the safe
// area), else above the iPhone home bar.
const BOTTOM = "calc(var(--toast-above, env(safe-area-inset-bottom)) + 8px)";

/**
 * Toast host — Sonner. Top-centre so toasts never cover the sticky action bar or bottom nav; a toast may ask for
 * bottom-centre (Mark attendance's Undo, S6b), which then sits above that screen's buttons.
 * Call `toast()` from "sonner" anywhere; undo toasts use `action` with a 5s duration.
 */
export function Toaster() {
  return (
    <Sonner
      position="top-center"
      offset={{ top: TOP, bottom: BOTTOM }}
      mobileOffset={{ top: TOP, bottom: BOTTOM }}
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
