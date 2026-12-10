"use client";

import { ChevronRight, IndianRupee } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DueStatus, PaidMethod } from "@/lib/fees/format";
import { cn } from "@/lib/utils";

// The sheet loads on the first tap only.
const FeeSheet = dynamic(() => import("./FeeSheet").then((m) => m.FeeSheet), { ssr: false });

export type FeeItem = {
  id: string;
  title: string;
  sub: string;
  line: string;
  amount: string;
  status: DueStatus;
  method: PaidMethod | null;
  said: boolean;
  left: boolean;
  remind: string | null;
};

const GROUPS = ["said", "due", "paid", "waived"] as const;
const groupOf = (r: FeeItem) => (r.status === "due" ? (r.said ? "said" : "due") : r.status);

export function FeesList({ rows }: { rows: FeeItem[] }) {
  const t = useTranslations("fees");
  const [open, setOpen] = useState<{ id: string; open: boolean } | null>(null);
  const current = rows.find((r) => r.id === open?.id) ?? null;

  if (rows.length === 0) {
    return (
      <section className="rounded-card bg-surface p-5 text-center shadow-card" data-testid="fees-empty">
        <IndianRupee className="mx-auto size-8 text-ink-3" aria-hidden />
        <h2 className="mt-2 font-display text-h2 text-ink">{t("emptyTitle")}</h2>
        <p className="mt-1 text-body text-ink-2">{t("emptyTip")}</p>
      </section>
    );
  }
  return (
    <>
      {GROUPS.map((g) => {
        const list = rows.filter((r) => groupOf(r) === g);
        if (!list.length) return null;
        return (
          <section key={g} aria-labelledby={`fees-${g}`} className="space-y-2">
            <h2 id={`fees-${g}`} className="text-body font-semibold text-ink-2">
              {t(`group.${g}`)} · {list.length}
            </h2>
            <ul className="space-y-2" data-testid={`fees-${g}`}>
              {list.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => setOpen({ id: r.id, open: true })}
                    className="pressable flex min-h-16 w-full items-center gap-3 rounded-card bg-surface p-4 text-left shadow-card"
                    data-testid="fee-row"
                    data-status={groupOf(r)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-body-strong text-ink">{r.title}</span>
                      <span className="block break-words text-small text-ink-2">{r.sub}</span>
                      <span className="block break-words text-small text-ink-3">{r.line}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-display text-h3 tabular-nums text-ink">{r.amount}</span>
                      <span
                        className={cn(
                          "mt-1 inline-block rounded-chip px-2 py-0.5 text-small font-semibold",
                          g === "paid" ? "bg-success/10 text-success" : g === "said" ? "bg-brand-tint text-brand" : g === "waived" ? "bg-chip-neutral text-ink-3" : "bg-warn/10 text-warn",
                        )}
                        data-testid="fee-status"
                      >
                        {g === "paid" && r.method ? t(`paidBy.${r.method}`) : t(`chip.${g}`)}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {open !== null && current && <FeeSheet row={current} open={open.open} onOpenChange={(o) => setOpen({ ...open, open: o })} />}
    </>
  );
}
