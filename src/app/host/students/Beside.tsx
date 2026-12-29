"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import type { BottomSheetProps } from "@/components/aangan/BottomSheet";

/**
 * R4b · the open student next to the list, on a wide screen only (PLAN.md §7, Desktop): what BottomSheet is on a phone.
 * The address names the student while the card is open (?s=), so the same address opens the same card on a phone.
 */
export function Beside({ id, title, onOpenChange, children }: Pick<BottomSheetProps, "title" | "onOpenChange" | "children"> & { id: string }) {
  const t = useTranslations("common");
  // After every change of the list (another batch chip writes the address anew), so without a list of what to watch.
  useEffect(() => at(id));
  useEffect(() => () => at(null), []);
  // The keyboard goes to the card, and back to the name once the card is closed.
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    const here = box.current!;
    here.focus({ preventScroll: true });
    return () => {
      if (here.contains(document.activeElement) || document.activeElement === document.body) from?.focus({ preventScroll: true });
    };
  }, []);
  // Escape closes it, as it closes a sheet; one that is open above it comes first.
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("[role=dialog]") && onOpenChange(false);
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onOpenChange]);
  return (
    <section ref={box} tabIndex={-1} aria-labelledby="beside-h" className="beside outline-none" data-testid="beside">
      <header className="flex items-start gap-2">
        <h2 id="beside-h" className="min-w-0 flex-1 break-words font-display text-h1 text-ink">{title}</h2>
        <button type="button" aria-label={t("close")} onClick={() => onOpenChange(false)} className="pressable -mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink-2" data-testid="beside-close">
          <X className="size-5" aria-hidden />
        </button>
      </header>
      {children}
    </section>
  );
}

function at(id: string | null) {
  const u = new URL(window.location.href);
  if (u.searchParams.get("s") === id) return;
  if (id) u.searchParams.set("s", id);
  else u.searchParams.delete("s");
  window.history.replaceState(null, "", u);
}
