"use client";

import { useCallback, useRef, useState } from "react";
import type { payInfo, PayInfo } from "@/app/(resident)/activities/pay";
import { onTap } from "@/lib/on-tap";
import type { PayOf } from "./PaySheet";

const Sheet = onTap(() => import("./PaySheet").then((m) => m.PaySheet));

/**
 * "Pay" beside a fee that is due. What it needs to pay (UPI ID, the due itself) is asked for when the finger comes down,
 * together with the sheet's code: one wait on a slow phone, not two. `info` comes from the server with the row, so no
 * screen carries it in its own code.
 */
export function PayButton({ label, aria, info, ...of }: PayOf & { label: string; aria: string; info: typeof payInfo }) {
  const [open, setOpen] = useState([false, 0] as [on: boolean, times: number]);
  // The same function for as long as the row stands: a refreshed screen brings a new one, and the sheet would ask again.
  const [get] = useState(() => info);
  const first = useRef<Promise<PayInfo> | null>(null);
  const ask = () => {
    first.current = get(of.enrollment, of.period).catch(() => ({ state: "failed" as const }));
  };
  const take = useCallback(() => {
    const asked = first.current;
    first.current = null;
    return asked;
  }, []);
  const change = useCallback((on: boolean) => setOpen((o) => [on, o[1]]), []);
  return (
    <>
      <button
        type="button"
        aria-label={aria}
        aria-haspopup="dialog"
        onPointerDown={() => {
          Sheet.warm();
          ask();
        }}
        onClick={() => {
          if (!first.current) ask(); // opened with a key
          setOpen([true, open[1] + 1]);
        }}
        className="pressable inline-flex min-h-11 shrink-0 items-center justify-center rounded-card bg-brand px-4 text-body font-bold text-white"
        data-testid="day-pay"
      >
        {label}
      </button>
      {open[1] > 0 && <Sheet key={open[1]} {...of} take={take} ask={get} open={open[0]} onOpenChange={change} />}
    </>
  );
}
