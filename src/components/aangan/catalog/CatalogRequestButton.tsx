"use client";

import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { onTap } from "@/lib/on-tap";
import type { CatalogRequestSheetProps } from "./CatalogRequestSheet";

// The sheet is its own chunk, fetched on press, on the screen the moment it is here (R3a: onTap, as on the student card).
const CatalogRequestSheet = onTap<CatalogRequestSheetProps>(() => import("./CatalogRequestSheet").then((m) => m.CatalogRequestSheet));

const big = "pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-whatsapp px-5 py-3 text-center text-body font-semibold text-white";

/** S11b · "Request on WhatsApp" (services) / "Order on WhatsApp" (made). The request itself happens on WhatsApp; nothing is stored. */
export function CatalogRequestButton({ label, sheet }: { label: string; sheet: Omit<CatalogRequestSheetProps, "open" | "onOpenChange"> }) {
  const [open, setOpen] = useState<boolean | null>(null); // null = never opened, nothing loaded
  return (
    <>
      <button
        type="button"
        onPointerDown={CatalogRequestSheet.warm}
        onClick={() => setOpen(true)}
        className={big}
        data-testid="catalog-request"
      >
        <MessageCircle className="size-5 shrink-0" aria-hidden />
        <span className="break-words">{label}</span>
      </button>
      {open !== null && <CatalogRequestSheet {...sheet} open={open} onOpenChange={setOpen} />}
    </>
  );
}
