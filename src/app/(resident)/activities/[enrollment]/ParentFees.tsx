"use client";

import { Check, Copy, IndianRupee } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { copyText } from "@/lib/clipboard";
import type { DueStatus, PaidMethod } from "@/lib/fees/format";
import { slowGuard, useSlowWords } from "@/lib/slow";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saidPaid } from "../actions";

type Item = { id: string; month: string; line: string; amount: string; status: DueStatus; method: PaidMethod | null; said: boolean; pay: string | null; upi: string | null };

const btn = "pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card px-4 py-3 text-body font-semibold";

/**
 * Fees on the parent's class screen (S7). "Pay ₹1,350 to Priya by UPI" opens the parent's UPI app with the host's
 * own UPI ID, amount and note filled in; then "I've paid" tells the host, who confirms. Cash works the same way.
 * S7c: an iPhone opens whichever single app claimed upi:// (often not the one she uses), so under Pay the host's
 * UPI ID is shown with "Copy UPI ID" on every phone — only where the Pay button already shows.
 */
export function ParentFees({ host, items }: { host: string | null; items: Item[] }) {
  const t = useTranslations("fees");
  const slow = useSlowWords();
  const router = useRouter();
  const [said, setSaid] = useState<Record<string, boolean>>(() => Object.fromEntries(items.map((i) => [i.id, i.said])));
  const [pending, start] = useTransition();
  const name = host ?? t("theHost");

  const tell = (id: string, next: boolean) =>
    start(async () => {
      setSaid((s) => ({ ...s, [id]: next }));
      const ok = await slowGuard(saidPaid(id, next), slow);
      if (!ok) {
        setSaid((s) => ({ ...s, [id]: !next }));
        return void notify(t("failed"));
      }
      void notify(next ? t("toldHost", { name }) : t("untold"));
      router.refresh();
    });

  return (
    <section className="space-y-2" aria-labelledby="fees-title">
      <h2 id="fees-title" className="font-display text-h2 text-ink">{t("parentTitle")}</h2>
      <ul className="space-y-2">
        {items.map((i) => (
          <li key={i.id} className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="parent-due" data-status={i.status}>
            {/* Month + amount on one row; the discount line gets the full width under them (beside the
                amount it ran to five lines in Hindi at Bigger text, S7b audit). */}
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 text-body font-semibold text-ink">{i.month}</p>
                <p className="shrink-0 whitespace-nowrap font-display text-h2 tabular-nums text-ink">{i.amount}</p>
              </div>
              {i.line !== i.amount && <p className="break-words text-small text-ink-2" data-testid="parent-due-line">{i.line}</p>}
            </div>
            {i.status === "paid" ? (
              <p className="inline-flex items-center gap-1.5 rounded-chip bg-success/10 px-2 py-1 text-small font-semibold text-success-ink" data-testid="parent-due-paid">
                <Check className="size-4" aria-hidden />
                {i.method ? t(`paidBy.${i.method}`) : t("chip.paid")}
              </p>
            ) : i.status === "waived" ? (
              <p className="text-small text-ink-2" data-testid="parent-due-waived">{t("waivedParent")}</p>
            ) : said[i.id] ? (
              <div className="space-y-1">
                <p className="rounded-card bg-brand-tint p-3 text-body text-ink" data-testid="parent-due-said">{t("waiting", { name })}</p>
                <button type="button" disabled={pending} onClick={() => tell(i.id, false)} className="pressable min-h-11 text-body font-semibold text-brand underline underline-offset-4" data-testid="parent-due-undo">
                  {t("notYet")}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {i.pay ? (
                  <>
                    <a href={i.pay} className={cn(btn, "bg-brand text-white shadow-card")} data-testid="parent-pay">
                      <IndianRupee className="size-5" aria-hidden />
                      {t("payUpi", { amount: i.amount, name })}
                    </a>
                    {i.upi && (
                      <div className="space-y-1 rounded-card bg-bg p-3" data-testid="parent-upi">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                          <p className="min-w-0">
                            <span className="block text-small text-ink-3">{t("payToId")}</span>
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
                  <p className="text-small text-ink-2" data-testid="parent-no-upi">{t("noUpi", { name })}</p>
                )}
                <button type="button" disabled={pending} onClick={() => tell(i.id, true)} className={cn(btn, "border-[1.5px] border-brand bg-surface text-brand")} data-testid="parent-said">
                  <Check className="size-5" aria-hidden />
                  {t("iPaid")}
                </button>
                <p className="text-small text-ink-3">{t("direct", { name })}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
