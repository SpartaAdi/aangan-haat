import { Check, Copy, IndianRupee } from "lucide-react";
import { useTranslations } from "next-intl";
import type { FeeItem } from "@/lib/fees/parent";
import { useSlowWords } from "@/lib/slow-words";
import { cn } from "@/lib/utils";
import { CopyUpi } from "./CopyUpi";
import type { SaidWords } from "./fee-said";
import { SaidButton } from "./SaidButton";

const btn = "pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card px-4 py-3 text-body font-semibold";

/** The words of "I've paid" for one host. Works on the server and in the Pay sheet. */
export function useSaidWords(name: string): SaidWords {
  const t = useTranslations("fees");
  return { told: t("toldHost", { name }), untold: t("untold"), failed: t("failed"), undo: useTranslations("common")("undo"), slow: useSlowWords() };
}

/**
 * How to pay one month (S7, S7c). "Pay ₹1,350 to Priya by UPI" opens the parent's UPI app with the host's own UPI ID,
 * amount and note filled in; the ID stands under it with Copy, because an iPhone opens whichever single app claimed
 * upi://. "I've paid" is the parent's word; the host confirms. The money never touches Aangan.
 * R3b: drawn on the server on the class page, and in the browser inside the Pay sheet. Same words, same order.
 */
export function PayWays({ item: i, name, onDone }: { item: FeeItem; name: string; onDone?: () => void }) {
  const t = useTranslations("fees");
  const words = useSaidWords(name);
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
                <CopyUpi upi={i.upi} copied={t("upiCopied")}>
                  <Copy className="size-4" aria-hidden />
                  {t("copyUpi")}
                </CopyUpi>
              </div>
              <p className="text-small text-ink-2">{t("payFallback", { amount: i.amount })}</p>
            </div>
          )}
        </>
      ) : (
        <p className="text-body text-ink-2" data-testid="parent-no-upi">{t("noUpi", { name })}</p>
      )}
      <SaidButton due={i.id} said words={words} onDone={onDone} className={cn(btn, "border-[1.5px] border-line bg-surface text-ink disabled:opacity-60")} testId="parent-said">
        <Check className="size-5 shrink-0" aria-hidden />
        {t("iPaid")}
      </SaidButton>
      <p className="text-small text-ink-2">{t("direct", { name })}</p>
    </div>
  );
}
