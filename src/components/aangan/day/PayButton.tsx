"use client";

import { useCallback, useState } from "react";
import { onTap } from "@/lib/on-tap";
import type { PayOf } from "./PaySheet";

const Sheet = onTap(() => import("./PaySheet").then((m) => m.PaySheet));

/** "Pay" beside a fee that is due. What it needs to pay (UPI ID, the due itself) is asked for on the tap. */
export function PayButton({ label, aria, ...of }: PayOf & { label: string; aria: string }) {
  const [open, setOpen] = useState([false, 0] as [on: boolean, times: number]);
  const change = useCallback((on: boolean) => setOpen((o) => [on, o[1]]), []);
  return (
    <>
      <button
        type="button"
        aria-label={aria}
        aria-haspopup="dialog"
        onPointerDown={Sheet.warm}
        onClick={() => setOpen([true, open[1] + 1])}
        className="pressable inline-flex min-h-11 shrink-0 items-center justify-center rounded-card bg-brand px-4 text-body font-bold text-white"
        data-testid="day-pay"
      >
        {label}
      </button>
      {open[1] > 0 && <Sheet key={open[1]} {...of} open={open[0]} onOpenChange={change} />}
    </>
  );
}
