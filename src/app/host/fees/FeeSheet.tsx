"use client";

import { Banknote, MessageCircle, RotateCcw, Smartphone, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import type { PaidMethod } from "@/lib/fees/format";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { markDue } from "./actions";
import type { FeeItem } from "./FeesList";

const big = "pressable inline-flex min-h-[52px] w-full items-center justify-start gap-3 rounded-card px-4 py-3 text-left text-body font-semibold";
const outline = cn(big, "border-[1.5px] border-brand bg-surface text-brand");

/** One due: Mark paid (UPI · Cash · Other), Send reminder on WhatsApp, Waive — or Mark as not paid. */
export function FeeSheet({ row, open, onOpenChange }: { row: FeeItem; open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useTranslations("fees");
  const router = useRouter();
  const [pending, start] = useTransition();

  const mark = (status: "paid" | "waived" | "due", method: PaidMethod | null = null) =>
    start(async () => {
      const ok = await markDue(row.id, status, method);
      if (!ok) return void notify(t("failed"));
      void notify(status === "paid" ? t("markedPaid", { amount: row.amount }) : status === "waived" ? t("markedWaived") : t("markedDue"));
      onOpenChange(false);
      router.refresh();
    });

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={row.title} description={`${row.sub} · ${row.line}`}>
      <div className="space-y-2 pb-4" data-testid="fee-sheet">
        {row.status === "due" ? (
          <>
            {row.said && (
              <p className="rounded-card bg-brand-tint p-3 text-body text-ink" data-testid="fee-said">
                {t("saidNote")}
              </p>
            )}
            <button type="button" disabled={pending} onClick={() => mark("paid", "upi")} className={cn(big, "bg-success text-white")} data-testid="fee-paid-upi">
              <Smartphone className="size-5" aria-hidden />
              {row.said ? t("confirmUpi", { amount: row.amount }) : t("paidUpi", { amount: row.amount })}
            </button>
            <button type="button" disabled={pending} onClick={() => mark("paid", "cash")} className={outline} data-testid="fee-paid-cash">
              <Banknote className="size-5" aria-hidden />
              {t("paidCash")}
            </button>
            <button type="button" disabled={pending} onClick={() => mark("paid", "other")} className={outline} data-testid="fee-paid-other">
              <Wallet className="size-5" aria-hidden />
              {t("paidOther")}
            </button>
            {row.remind && (
              <a href={row.remind} target="_blank" rel="noopener noreferrer" className={cn(big, "bg-whatsapp text-white")} data-testid="fee-remind">
                <MessageCircle className="size-5" aria-hidden />
                {t("remind")}
              </a>
            )}
            <button type="button" disabled={pending} onClick={() => mark("waived")} className="pressable min-h-11 w-full text-body font-semibold text-ink-2 underline underline-offset-4" data-testid="fee-waive">
              {t("waive")}
            </button>
          </>
        ) : (
          <button type="button" disabled={pending} onClick={() => mark("due")} className={outline} data-testid="fee-undo">
            <RotateCcw className="size-5" aria-hidden />
            {t("undo")}
          </button>
        )}
      </div>
    </BottomSheet>
  );
}
