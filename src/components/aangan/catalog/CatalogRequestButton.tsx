"use client";

import { MessageCircle } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { CatalogRequestSheetProps } from "./CatalogRequestSheet";

// S9d pattern: the sheet is its own chunk, fetched on press, then mounted.
const CatalogRequestSheet = dynamic(() => import("./CatalogRequestSheet").then((m) => m.CatalogRequestSheet), { ssr: false });
const loadSheet = () => import("./CatalogRequestSheet");

const big = "pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-whatsapp px-5 py-3 text-center text-body font-semibold text-white shadow-card";

/** S11b · "Request on WhatsApp" (services) / "Order on WhatsApp" (made). The request itself happens on WhatsApp; nothing is stored. */
export function CatalogRequestButton({ label, sheet }: { label: string; sheet: Omit<CatalogRequestSheetProps, "open" | "onOpenChange"> }) {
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
        className={big}
        data-testid="catalog-request"
      >
        <MessageCircle className="size-5 shrink-0" aria-hidden />
        <span className="break-words">{label}</span>
      </button>
      {mounted && <CatalogRequestSheet {...sheet} open={open} onOpenChange={setOpen} />}
    </>
  );
}
