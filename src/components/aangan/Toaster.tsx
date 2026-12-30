"use client";

import { useTranslations } from "next-intl";
import { Toaster as Sonner } from "sonner";

const TOP = "max(12px, env(safe-area-inset-top))";
// Bottom toasts (Mark attendance only): above the screen's button bar (--toast-above, its height incl. the safe
// area), else above the host bar (--host-nav-h, S7d), else above the iPhone home bar.
const BOTTOM = "calc(var(--toast-above, var(--host-nav-h, env(safe-area-inset-bottom))) + 8px)";

/**
 * Toast host — Sonner. Top-centre so toasts never cover the sticky action bar or bottom nav; a toast may ask for
 * bottom-centre (Mark attendance's Undo, S6b), which then sits above that screen's buttons.
 * Call `notify()` from "@/lib/toast"; undo toasts use `action` with a 5s duration and get a ✕ (Aditya, 11 Dec).
 * The ✕ sits last in the row, after Undo, as a 44 px target (Sonner's own is a 20 px dot on the top-left corner).
 */
export function Toaster() {
  const t = useTranslations("common");
  return (
    <Sonner
      position="top-center"
      offset={{ top: TOP, bottom: BOTTOM }}
      mobileOffset={{ top: TOP, bottom: BOTTOM }}
      duration={4000}
      visibleToasts={2}
      toastOptions={{
        closeButtonAriaLabel: t("dismissMessage"),
        classNames: {
          // pointer-events: an open sheet switches taps off for the whole page behind it; Undo must still work (R2b).
          toast:
            "!pointer-events-auto !rounded-card !border-0 !bg-ink !text-white !shadow-lead !font-sans !text-body max-[17rem]:!flex-wrap !gap-3 !px-4 !py-3",
          // With the browser's text at 200% Undo goes under the words: beside them they broke letter by letter (R5a).
          // 17rem in a media query counts the browser's text size, so a 320 px phone with our Bigger text stays one row.
          content: "max-[17rem]:!min-w-0 max-[17rem]:!flex-[1_1_6rem]",
          actionButton: "!bg-white/20 !text-white !font-bold !rounded-chip !min-h-11 !px-3.5 !text-body",
          title: "!font-semibold",
          closeButton:
            "!static !order-last !-my-2 !-mr-2 !size-11 !shrink-0 !transform-none !rounded-pill !border-0 !bg-transparent !text-white hover:!bg-transparent [&>svg]:!size-4 [&>svg]:pointer-events-none",
        },
      }}
    />
  );
}
