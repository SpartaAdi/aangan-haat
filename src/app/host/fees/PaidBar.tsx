"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { noteText, type PayItem } from "@/lib/fees/pay";
import { cn } from "@/lib/utils";
import { AskButtons } from "./AskButtons";
import type { Pay } from "./usePay";

/** F4 (A24) · "Send a note on WhatsApp" for something paid: Copy beside it. Her own message; nothing goes out alone. */
export function PayNote({ note, how, testId = "paid-note" }: { note: NonNullable<PayItem["note"]>; how: string; testId?: string }) {
  const t = useTranslations("pay");
  return <AskButtons ask={{ phone: note.phone, text: noteText(note.text, how === "upi" || how === "cash" ? t(`noteHow.${how}`) : "") }} label={t("note")} testId={testId} />;
}

/**
 * F4 (A14, A24) · after "Paid": the stamp, one sentence (who, how much, how), the one Undo, and the note she can send
 * the parent. It stays until the next payment or until she leaves; Undo takes the note away with it. Pinned above the
 * host bar (the page leaves room for it, globals.css); `inline` on the child's card, which is a sheet.
 */
export function PaidBar({ pay, inline = false }: { pay: Pay; inline?: boolean }) {
  const t = useTranslations("pay");
  if (!pay.last) return null;
  const { p, how } = pay.last;
  return (
    <div className={cn(!inline && "above-host-nav fixed inset-x-0 z-30 border-t border-line bg-surface px-4 pt-3")} role="status" data-testid="paid-bar">
      <div className={cn("space-y-2", !inline && "mx-auto max-w-lg pb-3")}>
        <div className="flex min-h-11 items-center gap-3">
          <span aria-hidden className="stamp">
            <Check strokeWidth={3} />
          </span>
          <p className="min-w-0 flex-1 break-words text-body-strong text-ink" data-testid="paid-said">
            {t(`done.${how}`, { name: p.name, amount: p.money })}
          </p>
          <button type="button" disabled={pay.chosen !== null} onClick={() => pay.back(p, how, undefined, false)} className="pressable min-h-11 shrink-0 px-2 text-body font-semibold text-brand underline underline-offset-4" data-undo data-testid="paid-undo">
            {t("undo")}
          </button>
        </div>
        {how !== "waived" && p.note && <PayNote note={p.note} how={how} />}
      </div>
    </div>
  );
}
