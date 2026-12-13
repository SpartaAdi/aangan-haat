"use client";

import { ArrowLeft } from "lucide-react";

/**
 * S10c: ← for a signed-in person on a public page. Came from inside the app (same-site referrer + history) → back;
 * otherwise (a WhatsApp link, a QR) → the fallback (Today for a host, Home for a resident). A plain link without script.
 */
export function HistoryBack({ fallback, label }: { fallback: string; label: string }) {
  return (
    <a
      href={fallback}
      aria-label={label}
      data-testid="back"
      className="pressable -ml-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink"
      onClick={(e) => {
        let sameSite = false;
        try {
          sameSite = !!document.referrer && new URL(document.referrer).origin === window.location.origin;
        } catch {
          sameSite = false;
        }
        if (sameSite && window.history.length > 1) {
          e.preventDefault();
          window.history.back();
        }
      }}
    >
      <ArrowLeft className="size-6" aria-hidden />
    </a>
  );
}
