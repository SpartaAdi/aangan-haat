"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { PayItem } from "@/lib/fees/pay";
import { onTap } from "@/lib/on-tap";
import { cn } from "@/lib/utils";
import { PaidBar, PayButtons, usePay } from "../fees/usePay";

const StudentCard = onTap(() => import("../students/StudentCard").then((m) => m.StudentCard));

export type SaidItem = PayItem & { title: string };

/**
 * R2b · "Neha says paid" on Today: Yes, received → UPI or Cash, in the line (PLAN.md §18, row 2: the parent doesn't say
 * which, so it is never one tap). A tap on the name opens the child's card.
 */
export function SaidRows({ items }: { items: SaidItem[] }) {
  const t = useTranslations("pay");
  const pay = usePay("today");
  const [openId, setOpenId] = useState<string | null>(null);
  const open = items.find((i) => i.id === openId);
  // The last line was answered: the card is gone, what was just done stays (F4).
  if (items.length === 0) return pay.last ? <PaidBar pay={pay} /> : null;
  return (
    <div className="rounded-card bg-wait px-4 py-3" data-testid="today-said-card">
      <ul className="lines">
        {items.map((i) => (
          <li key={i.id} className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2 first:pt-0", pay.chosen?.id === i.id && "opacity-60 transition-opacity duration-200")} data-testid="today-said">
            <button type="button" onPointerDown={StudentCard.warm} onClick={() => setOpenId(i.id)} disabled={!i.student} className="pressable min-h-12 w-min min-w-30 max-w-full flex-auto text-left" data-testid="today-said-open">
              <span className="block break-words text-body-strong text-ink">{i.title}</span>
              <span className="block break-words text-small text-ink-2">{i.facts}</span>
            </button>
            <PayButtons item={i} pay={pay} yes className="min-w-37 flex-none" />
          </li>
        ))}
      </ul>
      <p className="pt-1 text-small text-ink-2">{t("check")}</p>
      {pay.last && <PaidBar pay={pay} />}
      {open?.student && <StudentCard key={open.id} enrollment={open.student} name={open.name} fee={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}
