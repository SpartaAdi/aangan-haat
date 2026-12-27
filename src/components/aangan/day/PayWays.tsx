"use client";

import { Check, Copy, IndianRupee } from "lucide-react";
import { useTranslations } from "next-intl";
import { copyText } from "@/lib/clipboard";
import type { FeeItem } from "@/lib/fees/parent";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";

const btn = "pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card px-4 py-3 text-body font-semibold";

/**
 * How to pay one month (S7, S7c). "Pay ₹1,350 to Priya by UPI" opens the parent's UPI app with the host's own UPI ID,
 * amount and note filled in; the ID stands under it with Copy, because an iPhone opens whichever single app claimed
 * upi://. "I've paid" is the parent's word; the host confirms. The money never touches Aangan.
 */
export function PayWays({ item: i, name, busy, onPaid }: { item: FeeItem; name: string; busy: boolean; onPaid: () => void }) {
  const t = useTranslations("fees");
  return (
    <div className="space-y-2">
      {i.pay ? (
        <>
          <a href={i.pay} className={cn(btn, "bg-brand text-white")} data-testid="parent-pay">
            <IndianRupee className="size-5 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">{t("payUpi", { amount: i.amount, name })}</span>
          </a>
          {i.upi && (
            <div className="space-y-1 rounded-card bg-brand-tint p-3" data-testid="parent-upi">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="min-w-0">
                  <span className="block text-small text-ink-2">{t("payToId")}</span>
                  <span className="block select-all break-all text-body font-semibold text-ink" data-testid="parent-upi-id">{i.upi}</span>
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    if (i.upi && (await copyText(i.upi))) void notify(t("upiCopied"));
                  }}
                  className="pressable inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 text-body font-semibold text-brand underline underline-offset-4"
                  data-testid="parent-copy-upi"
                >
                  <Copy className="size-4" aria-hidden />
                  {t("copyUpi")}
                </button>
              </div>
              <p className="text-small text-ink-2">{t("payFallback", { amount: i.amount })}</p>
            </div>
          )}
        </>
      ) : (
        <p className="text-body text-ink-2" data-testid="parent-no-upi">{t("noUpi", { name })}</p>
      )}
      <button type="button" disabled={busy} aria-busy={busy} onClick={onPaid} className={cn(btn, "border-[1.5px] border-line bg-surface text-ink disabled:opacity-60")} data-testid="parent-said">
        <Check className="size-5 shrink-0" aria-hidden />
        {t("iPaid")}
      </button>
      <p className="text-small text-ink-2">{t("direct", { name })}</p>
    </div>
  );
}
