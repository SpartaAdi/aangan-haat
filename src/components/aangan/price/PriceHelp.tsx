"use client";

import { Calculator } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useState } from "react";

// S9d pattern: the sheet is its own chunk (on-tap budget ≤ 30 KB), fetched on press, then mounted.
const PriceSheet = dynamic(() => import("./PriceSheet").then((m) => m.PriceSheet), { ssr: false });
const loadSheet = () => import("./PriceSheet");

/** Put a price into a plain (uncontrolled) input by id, the way typing would, so forms and React both see it. */
function fill(id: string, rupees: number) {
  const el = document.getElementById(id);
  if (!(el instanceof HTMLInputElement)) return;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  set?.call(el, String(rupees));
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.focus({ preventScroll: true });
}

/**
 * S13a Part 4 · "Help me set a price" next to a price field (batch fee, menu item, catalogue item). Opens a sheet
 * of pure arithmetic on her own numbers; "Use ₹Y" fills the field and she still taps Save. Nothing is stored.
 * `target` = the id of a plain input; `onUse` for a controlled field (BatchForm). `times` adds "classes a month".
 */
export function PriceHelp({ per, target, onUse, times = false }: { per: "class" | "item"; target?: string; onUse?: (rupees: number) => void; times?: boolean }) {
  const t = useTranslations("price");
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const warm = () => void loadSheet().then(() => setMounted(true), () => {});
  return (
    <>
      <button
        type="button"
        onPointerDown={warm}
        onClick={() => {
          setMounted(true);
          setOpen(true);
        }}
        className="pressable inline-flex min-h-11 items-center gap-1.5 text-small font-semibold text-brand underline underline-offset-4"
        data-testid="price-help"
      >
        <Calculator className="size-4 shrink-0" aria-hidden />
        {t("link")}
      </button>
      {mounted && (
        <PriceSheet
          open={open}
          onOpenChange={setOpen}
          per={per}
          times={times}
          onUse={(n) => {
            setOpen(false);
            if (onUse) onUse(n);
            else if (target) fill(target, n);
          }}
        />
      )}
    </>
  );
}
