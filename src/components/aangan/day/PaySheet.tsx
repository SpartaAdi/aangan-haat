"use client";

import { RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { payInfo, PayInfo } from "@/app/(resident)/activities/pay";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { PayWays } from "./PayWays";

export type PayOf = { enrollment: string; period: string; title: string; note: string };

/** R3b · Pay, from Home, My classes and Updates: one month of one child's fee, to one host. */
export function PaySheet({ open, onOpenChange, enrollment, period, title, note, take, ask }: PayOf & { open: boolean; onOpenChange: (o: boolean) => void; /** What was asked for with the finger-down. Given once, so an old answer is never shown again. */ take: () => Promise<PayInfo> | null; ask: typeof payInfo }) {
  const t = useTranslations("fees");
  const tc = useTranslations("common");
  const router = useRouter();
  const [info, setInfo] = useState<PayInfo | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Asked for once per opening, and again on "Try again". `onOpenChange` stays the same function (PayButton).
  useEffect(() => {
    let here = true;
    (take() ?? ask(enrollment, period)).then(
      (r) => {
        if (!here) return;
        if (r.state !== "done") return setInfo(r);
        // Paid or told meanwhile: the card behind is old. Show the true one.
        onOpenChange(false);
        router.refresh();
      },
      () => here && setInfo({ state: "failed" }),
    );
    return () => {
      here = false;
    };
  }, [enrollment, period, attempt, onOpenChange, router, take, ask]);

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={title} description={note}>
      <div className="pb-safe min-h-56" data-testid="pay-sheet" aria-busy={!info}>
        {!info && (
          <div className="space-y-2" aria-hidden>
            <div className="h-[52px] rounded-card bg-ink/5" />
            <div className="h-28 rounded-card bg-ink/5" />
          </div>
        )}
        {info?.state === "failed" && (
          <button
            type="button"
            onClick={() => {
              setInfo(null);
              setAttempt((n) => n + 1);
            }}
            className="pressable flex min-h-12 w-full items-center gap-2 rounded-card bg-danger-tint px-4 text-left text-body font-semibold text-danger"
            role="alert"
            data-testid="pay-retry"
          >
            <RotateCw className="size-5 shrink-0" aria-hidden />
            {tc("tryAgain")}
          </button>
        )}
        {info?.state === "due" && (
          <div className="space-y-3">
            {info.item.line !== info.item.amount && <p className="break-words text-body text-ink-2" data-testid="parent-due-line">{info.item.line}</p>}
            <PayWays item={info.item} name={info.host ?? t("theHost")} onDone={() => onOpenChange(false)} />
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
