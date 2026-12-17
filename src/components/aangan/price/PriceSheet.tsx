"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { notify } from "@/lib/toast";
import { priceSum, readAmount } from "@/lib/price/sum";

const field = "block min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

type Key = "materials" | "minutes" | "hourly" | "other" | "expected" | "times";

/**
 * S13a Part 4 · the price sheet. Every field starts empty: no preset hourly value, no market rate, nothing from
 * anyone else (principle 6). The sum is shown, so she can see where the number comes from.
 */
export function PriceSheet({ open, onOpenChange, per, times, onUse }: { open: boolean; onOpenChange: (o: boolean) => void; per: "class" | "item"; times: boolean; onUse: (rupees: number) => void }) {
  const t = useTranslations("price");
  const id = useId();
  const [v, setV] = useState<Record<Key, string>>({ materials: "", minutes: "", hourly: "", other: "", expected: "", times: "" });
  const num = (k: Key, digits = 6) => readAmount(v[k], digits);
  const r = priceSum({ materials: num("materials"), minutes: num("minutes", 4), hourly: num("hourly"), other: num("other"), expected: num("expected", 4), times: times ? num("times", 2) : null });

  const input = (k: Key, label: string, hint?: string, digits = 6) => (
    <div className="space-y-1">
      <label htmlFor={`${id}-${k}`} className="block text-body font-semibold text-ink">{label}</label>
      {hint && <p className="text-small text-ink-3">{hint}</p>}
      <input
        id={`${id}-${k}`}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        value={v[k]}
        onChange={(e) => setV((o) => ({ ...o, [k]: e.target.value.replace(/\D/g, "").slice(0, digits) }))}
        className={field}
        data-testid={`price-${k}`}
      />
    </div>
  );

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("title")}
      description={t("intro")}
      footer={
        r && r.total > 0 ? (
          <button
            type="button"
            onClick={() => {
              onUse(r.total);
              void notify(t("used"));
            }}
            className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-4 text-body font-semibold text-white"
            data-testid="price-use"
          >
            {t("use", { total: inr(r.total) })}
          </button>
        ) : undefined
      }
    >
      <div className="space-y-4 pb-2" data-testid="price-sheet">
        {input("materials", t("materials", { per }))}
        {input("minutes", t("minutes", { per }), undefined, 4)}
        {input("hourly", t("hourly"), t("hourlyHint"))}
        {input("other", t("other"), t("otherHint"))}
        {input("expected", t("expected", { per }), t("expectedHint"), 4)}
        {times && input("times", t("times"), t("timesHint"), 2)}
        <section aria-live="polite" className="rounded-card bg-brand-tint p-3" data-testid="price-result">
          {r ? (
            <>
              <p className="text-body-strong text-ink" data-testid="price-cost">{t("cost", { cost: inr(r.cost) })}</p>
              <p className="text-body-strong text-ink" data-testid="price-total">{t("withTime", { total: inr(r.total) })}</p>
              <p className="mt-1 break-words text-small text-ink-2" data-testid="price-sum">
                {t("sum", { materials: inr(r.materials), other: inr(r.other), time: inr(r.time), minutes: num("minutes", 4) ?? 0, hourly: inr(num("hourly") ?? 0) })}
                {r.times > 1 && ` ${t("sumTimes", { n: r.times })}`}
              </p>
            </>
          ) : (
            <p className="text-small text-ink-2">{t("needNumbers")}</p>
          )}
        </section>
      </div>
    </BottomSheet>
  );
}
