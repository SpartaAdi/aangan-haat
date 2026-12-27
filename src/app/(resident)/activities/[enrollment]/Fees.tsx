import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { PayWays, useSaidWords } from "@/components/aangan/day/PayWays";
import { SaidButton } from "@/components/aangan/day/SaidButton";
import { SeeMore } from "@/components/aangan/SeeMore";
import type { FeeItem } from "@/lib/fees/parent";

/**
 * Fees on the parent's class screen (S7). R3b: this month stands open; earlier unpaid months sit behind one line, each
 * with its own Pay, "I've paid" and way back (PLAN.md part 18, row 21). Drawn on the server; the small buttons load
 * what they need on the tap.
 */
export function Fees({ host, items, month }: { host: string | null; items: FeeItem[]; /** The first of the running month. */ month: string }) {
  const t = useTranslations("fees");
  const td = useTranslations("day");
  const name = host ?? t("theHost");
  const now = items.filter((i) => i.period >= month);
  const before = items.filter((i) => i.period < month);
  const list = (of: FeeItem[]) => (
    <ul className="space-y-2">
      {of.map((i) => (
        <FeeCard key={i.id} i={i} name={name} />
      ))}
    </ul>
  );
  return (
    <section className="space-y-2" aria-labelledby="fees-title">
      <h2 id="fees-title" className="font-display text-h2 text-ink">{t("parentTitle")}</h2>
      {now.length > 0 && list(now)}
      {before.length > 0 && (
        <SeeMore label={td("earlier", { n: before.length })} testId="fees-earlier">
          {list(before)}
        </SeeMore>
      )}
    </section>
  );
}

function FeeCard({ i, name }: { i: FeeItem; name: string }) {
  const t = useTranslations("fees");
  const words = useSaidWords(name);
  return (
    <li className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="parent-due" data-status={i.status} data-period={i.period}>
      {/* Month + amount on one row; the discount line gets the full width under them (S7b audit). */}
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 text-body font-semibold text-ink">{i.month}</p>
          <p className="shrink-0 whitespace-nowrap font-display text-h2 tabular-nums text-ink">{i.amount}</p>
        </div>
        {i.line !== i.amount && <p className="break-words text-small text-ink-2" data-testid="parent-due-line">{i.line}</p>}
      </div>
      {i.status === "paid" ? (
        <p className="inline-flex items-center gap-1.5 rounded-chip bg-success-tint px-2 py-1 text-small font-semibold text-success-ink" data-testid="parent-due-paid">
          <Check className="size-4" aria-hidden />
          {i.method ? t(`paidBy.${i.method}`) : t("chip.paid")}
        </p>
      ) : i.status === "waived" ? (
        <p className="text-small text-ink-2" data-testid="parent-due-waived">{t("waivedParent")}</p>
      ) : i.said ? (
        <div className="space-y-1">
          <p className="rounded-card bg-brand-tint p-3 text-body text-ink" data-testid="parent-due-said">{t("waiting", { name })}</p>
          <SaidButton due={i.id} said={false} words={words} className="pressable min-h-11 text-left text-body font-semibold text-brand underline underline-offset-4 disabled:opacity-60" testId="parent-due-undo">
            {t("notYet")}
          </SaidButton>
        </div>
      ) : (
        <PayWays item={i} name={name} />
      )}
    </li>
  );
}
