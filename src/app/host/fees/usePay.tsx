"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { MarkBox } from "@/components/aangan/MarkBox";
import type { Locale } from "@/i18n/config";
import { track } from "@/lib/adapters/analytics/track";
import type { Payable, PayFrom, PayHow, PayItem } from "@/lib/fees/pay";
import { onTap } from "@/lib/on-tap";
import { formatINR } from "@/lib/rules/format";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { pay, reopen, unpay } from "./actions";

export type Pay = ReturnType<typeof usePay>;
/** Something that can be paid, with the note for afterwards when it has one (a class fee). */
type Paid = Payable & Pick<PayItem, "note">;

/** F4: what stands after "Paid" (the stamp, Undo, the note). Its code comes with the first "Mark paid". */
export const PaidBar = onTap(() => import("./PaidBar").then((m) => m.PaidBar));

/**
 * R2b · "Paid", the same everywhere: Mark paid → UPI or Cash → a line that says who, how much and how, with Undo. Never
 * one tap. One mark at a time: a second tap while the first is on its way does nothing, and the database refuses a
 * second one anyway. F4: that line is `last` (shown by PaidBar), and it stays until the next payment or Undo.
 */
export function usePay(from: PayFrom, /** After anything was saved, an Undo too. */ onSaved?: (p: Payable) => void | Promise<void>) {
  const t = useTranslations("pay");
  const tf = useTranslations("fees");
  const locale = useLocale() as Locale;
  /** The line that shows UPI and Cash right now. */
  const [asking, ask] = useState<string | null>(null);
  const [chosen, setChosen] = useState<{ id: string; how: PayHow } | null>(null);
  const [last, setLast] = useState<{ p: Paid; how: PayHow } | null>(null);
  const [, start] = useTransition();
  const busy = useRef(false);

  const run = (p: Payable, how: PayHow, call: () => ReturnType<typeof pay>, done: () => void) => {
    if (busy.current) return;
    busy.current = true;
    setChosen({ id: p.id, how });
    start(async () => {
      // A lost connection throws: it may or may not be saved. She taps again and the database says which.
      const r = await call().catch(() => ({ ok: false, problem: "failed" }) as const);
      // Settled, changed or gone: what stands now is read again too. The buttons wait for it (at most 4 s), so "Mark
      // paid" never flashes up again on something that has just been paid.
      const fresh = r.ok || r.problem !== "failed" ? onSaved?.(p) : undefined;
      tell(r);
      if (fresh) await Promise.race([fresh, new Promise((go) => window.setTimeout(go, 4000))]);
      busy.current = false;
      start(() => {
        setChosen(null);
        if (r.ok) ask(null);
      });
    });
    const tell = (r: Awaited<ReturnType<typeof pay>>) => {
      if (r.ok) done();
      else if (r.problem === "settled") void notify(t("settled", { name: p.name, how: r.how === "waived" ? tf("chip.waived") : tf(`paidBy.${r.how}`) }));
      else if (r.problem === "amount") void notify(t("amountNow", { name: p.name, amount: formatINR(p.kind === "fee" ? r.amount : r.amount / 100, locale) }));
      else void notify(r.problem === "gone" ? t("gone") : tf("failed"));
    };
  };

  /** Undo right after a mark brings back exactly what was there. Later, "Mark as not paid" starts the month again. */
  const back = (p: Payable, how: PayHow, after?: () => void, later = true) =>
    run(p, how, () => (later ? reopen : unpay)(p.kind, p.id, how), () => {
      setLast(null);
      void notify(t("undone", { name: p.name }));
      after?.();
    });
  const mark = (p: Paid, how: PayHow, after?: () => void) =>
    run(p, how, () => pay(p.kind, p.id, how, p.amount), () => {
      if (p.kind === "fee" && how !== "waived") track("fee_marked", { method: how, from });
      setLast({ p, how });
      after?.();
    });

  return { asking, ask, chosen, mark, back, last };
}

const key = "pressable inline-flex min-h-12 items-center justify-center gap-2 rounded-card px-4 text-body font-bold whitespace-nowrap";

/** "☐ Mark paid", and in its place UPI | Cash. `yes` = the parent says they've paid, so the button answers them. */
export function PayButtons({ item, pay, yes = false, className }: { item: Paid; pay: Pay; yes?: boolean; className?: string }) {
  const t = useTranslations("pay");
  const { name, money } = item;
  if (pay.asking !== item.id)
    return (
      <button
        type="button"
        onPointerDown={PaidBar.warm}
        onClick={() => pay.ask(item.id)}
        aria-label={yes ? t("yesLabel", { name, amount: money }) : t("markLabel", { name })}
        className={cn(key, yes ? "bg-surface text-ink ring-[1.5px] ring-line ring-inset" : "bg-brand-tint px-3 text-lead-ink", className)}
        data-testid="pay-ask"
      >
        {!yes && <MarkBox />}
        {t(yes ? "yes" : "mark")}
      </button>
    );
  return (
    <span role="group" aria-label={t("howLabel", { name })} className={cn("pay-in flex gap-2", className)} data-testid="pay-how">
      {(["upi", "cash"] as const).map((how, i) => (
        <button
          key={how}
          type="button"
          // The finger, or the keyboard, stays where it was.
          autoFocus={i === 0}
          disabled={pay.chosen !== null}
          aria-pressed={pay.chosen?.id === item.id && pay.chosen.how === how}
          onClick={() => pay.mark(item, how)}
          className={cn(key, "min-w-16 flex-1 bg-brand text-white aria-pressed:bg-success disabled:not-aria-pressed:opacity-50")}
          data-testid={`pay-${how}`}
        >
          {t(`how.${how}`)}
        </button>
      ))}
    </span>
  );
}
