"use client";

import { Check, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import type { PayHow, PayItem } from "@/lib/fees/pay";
import { cn } from "@/lib/utils";
import { AskButtons } from "./AskButtons";
import type { Pay } from "./usePay";

const quiet = "pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-ink-2 underline underline-offset-4";

/**
 * One order, tiffin month or job behind its line: how they paid, or a ready message that asks for it (Copy beside
 * WhatsApp), or "Mark as not paid". Also a fee whose parent took the child's details back: there is no card to open.
 */
export function PaySheet({ item, pay, onClose }: { item: PayItem; pay: Pay; onClose: () => void }) {
  const t = useTranslations("pay");
  const tf = useTranslations("fees");
  const paid = item.state === "paid";
  const settled = paid || item.state === "waived";
  const how: PayHow = item.how ?? "waived";
  return (
    <BottomSheet open onOpenChange={(o) => !o && onClose()} title={`${item.name} · ${item.money}`} description={item.facts.replace(`${item.money}\u00a0· `, "")}>
      <div className="space-y-4 pb-4" data-testid="pay-sheet">
        {settled ? (
          <>
            <p className={cn("inline-flex items-center gap-1.5 rounded-chip px-2.5 py-1 text-body font-semibold", paid ? "bg-success-tint text-success-ink" : "bg-chip-neutral text-ink-2")} data-testid="pay-state">
              {paid && <Check className="size-4" strokeWidth={3} aria-hidden />}
              {item.how ? tf(`paidBy.${item.how}`) : tf("chip.waived")}
            </p>
            <button type="button" disabled={pay.chosen !== null} onClick={() => pay.back(item, how, onClose)} className={cn(quiet, "flex")} data-testid="pay-back">
              <RotateCcw className="size-5" aria-hidden />
              {tf("undo")}
            </button>
          </>
        ) : (
          <>
            <div role="group" aria-label={t("howLabel", { name: item.name })} className="space-y-2">
              <p className="text-body font-semibold text-ink">{t("howLabel", { name: item.name })}</p>
              <div className="grid grid-cols-2 gap-2">
                {(["upi", "cash", "other"] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    disabled={pay.chosen !== null}
                    aria-pressed={pay.chosen?.id === item.id && pay.chosen.how === h}
                    onClick={() => pay.mark(item, h, onClose)}
                    className={cn("pressable min-h-13 rounded-card px-3 text-body font-bold", h === "other" ? "col-span-2 border-[1.5px] border-line bg-surface text-ink" : "bg-brand text-white aria-pressed:bg-success")}
                    data-testid={`pay-${h}`}
                  >
                    {t(`how.${h}`)}
                  </button>
                ))}
              </div>
            </div>
            {item.ask && <AskButtons ask={item.ask} />}
            {item.kind === "fee" && (
              <button type="button" disabled={pay.chosen !== null} onClick={() => pay.mark(item, "waived", onClose)} className={quiet} data-testid="pay-waive">
                {tf("waive")}
              </button>
            )}
          </>
        )}
      </div>
    </BottomSheet>
  );
}
