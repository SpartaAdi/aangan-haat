"use client";

import { Banknote, MessageCircle, RotateCcw, Smartphone, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { PaidMethod } from "@/lib/fees/format";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { markDue } from "./actions";
import type { FeeItem } from "./FeesList";

const big = "pressable inline-flex min-h-[52px] w-full items-center justify-start gap-3 rounded-card px-4 py-3 text-left text-body font-semibold";
const outline = cn(big, "border-[1.5px] border-brand bg-surface text-brand");

/**
 * One due's actions, opened under its row (no sheet library: keeps Fees under the JS budget): Mark paid (UPI · Cash ·
 * Other), Send reminder on WhatsApp, No fee this month — or Mark as not paid.
 */
export function FeeActions({ row, onDone }: { row: FeeItem; onDone: () => void }) {
  const t = useTranslations("fees");
  const router = useRouter();
  const [pending, start] = useTransition();

  const mark = (status: "paid" | "waived" | "due", method: PaidMethod | null = null) =>
    start(async () => {
      const ok = await markDue(row.id, status, method);
      if (!ok) return void notify(t("failed"));
      void notify(status === "paid" ? t("markedPaid", { amount: row.amount }) : status === "waived" ? t("markedWaived") : t("markedDue"));
      onDone();
      router.refresh();
    });

  return (
    <div className="space-y-2 px-4 pb-4" data-testid="fee-sheet">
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
            {row.pause && (
              <a href={row.pause.href} className="pressable flex min-h-11 items-center justify-center text-body font-semibold text-ink-2 underline underline-offset-4" data-testid="fee-pause">
                {row.pause.label}
              </a>
            )}
          </>
        ) : (
          <button type="button" disabled={pending} onClick={() => mark("due")} className={outline} data-testid="fee-undo">
            <RotateCcw className="size-5" aria-hidden />
            {t("undo")}
          </button>
        )}
    </div>
  );
}
