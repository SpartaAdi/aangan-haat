"use client";

import { MessageCircle } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { FoodOrderSheetProps } from "./FoodOrderSheet";

// S9d pattern: the sheet is its own chunk, fetched on press, then mounted.
const FoodOrderSheet = dynamic(() => import("./FoodOrderSheet").then((m) => m.FoodOrderSheet), { ssr: false });
const loadSheet = () => import("./FoodOrderSheet");

const big = "pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-whatsapp px-5 py-3 text-center text-body font-semibold text-white shadow-card";

/** S11a · "Order on WhatsApp" on a live food page (signed-in residents). The order itself happens on WhatsApp. */
export function FoodOrderButton({ label, sheet, testId = "food-order" }: { label: string; sheet: Omit<FoodOrderSheetProps, "open" | "onOpenChange" | "mode">; testId?: string }) {
  const [open, setOpen] = useState<null | "order" | "custom">(null);
  const [mounted, setMounted] = useState(false);
  const warm = () => void loadSheet().then(() => setMounted(true), () => {});
  const show = (m: "order" | "custom") => {
    setMounted(true);
    setOpen(m);
  };
  return (
    <>
      <button type="button" onPointerDown={warm} onClick={() => show("order")} className={big} data-testid={testId}>
        <MessageCircle className="size-5 shrink-0" aria-hidden />
        <span className="break-words">{label}</span>
      </button>
      {sheet.customLabel && (
        <button
          type="button"
          onPointerDown={warm}
          onClick={() => show("custom")}
          className="pressable inline-flex min-h-11 w-full items-center justify-center px-2 text-body font-semibold text-brand underline underline-offset-4"
          data-testid="food-custom"
        >
          {sheet.customLabel}
        </button>
      )}
      {mounted && <FoodOrderSheet {...sheet} mode={open ?? "order"} open={open !== null} onOpenChange={(o) => !o && setOpen(null)} />}
    </>
  );
}
