"use client";

import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { onTap } from "@/lib/on-tap";
import type { FoodOrderSheetProps } from "./FoodOrderSheet";

// The sheet is its own chunk, fetched on press, on the screen the moment it is here (R3a: onTap, as on the student card).
const FoodOrderSheet = onTap<FoodOrderSheetProps>(() => import("./FoodOrderSheet").then((m) => m.FoodOrderSheet));

const big = "pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-whatsapp px-5 py-3 text-center text-body font-semibold text-white";

/** S11a · "Order on WhatsApp" on a live food page (signed-in residents). The order itself happens on WhatsApp. */
export function FoodOrderButton({ label, sheet, testId = "food-order" }: { label: string; sheet: Omit<FoodOrderSheetProps, "open" | "onOpenChange" | "mode">; testId?: string }) {
  const [mode, setMode] = useState<null | "order" | "custom">(null); // null = never opened, nothing loaded
  const [open, setOpen] = useState(false);
  const show = (m: "order" | "custom") => {
    setMode(m);
    setOpen(true);
  };
  return (
    <>
      <button type="button" onPointerDown={FoodOrderSheet.warm} onClick={() => show("order")} className={big} data-testid={testId}>
        <MessageCircle className="size-5 shrink-0" aria-hidden />
        <span className="break-words">{label}</span>
      </button>
      {sheet.customLabel && (
        <button
          type="button"
          onPointerDown={FoodOrderSheet.warm}
          onClick={() => show("custom")}
          className="pressable inline-flex min-h-11 w-full items-center justify-center px-2 text-body font-semibold text-brand underline underline-offset-4"
          data-testid="food-custom"
        >
          {sheet.customLabel}
        </button>
      )}
      {mode && <FoodOrderSheet {...sheet} mode={mode} open={open} onOpenChange={setOpen} />}
    </>
  );
}
