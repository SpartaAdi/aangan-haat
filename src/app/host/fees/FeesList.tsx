"use client";

import { ChevronRight, IndianRupee } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DueStatus, PaidMethod } from "@/lib/fees/format";
import { cn } from "@/lib/utils";

import { FeeActions } from "./FeeActions";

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
  pause: { href: string; label: string } | null;
};

const GROUPS = ["said", "due", "paid", "waived"] as const;
const groupOf = (r: FeeItem) => (r.status === "due" ? (r.said ? "said" : "due") : r.status);

/** `scope` keeps heading ids unique when Fees shows several class pages (S7c). */
export function FeesList({ rows, scope = "" }: { rows: FeeItem[]; scope?: string }) {
  const t = useTranslations("fees");
  const [open, setOpen] = useState<string | null>(null);
  // V2b: the row she just acted on. Its "Paid" chip springs in once (.tick-in), never on a page load.
  const [just, setJust] = useState<string | null>(null);
  // Under a page heading (several pages) the groups are one level down.
  const H = scope ? "h3" : "h2";

  if (rows.length === 0) {
    return (
      <section className="rounded-card bg-surface p-5 text-center shadow-card" data-testid="fees-empty">
        <IndianRupee className="mx-auto size-8 text-ink-3" aria-hidden />
        <H className="mt-2 font-display text-h2 text-ink">{t("emptyTitle")}</H>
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
          <section key={g} aria-labelledby={`fees-${scope}${g}`} className="space-y-2">
            <H id={`fees-${scope}${g}`} className="text-body font-semibold text-ink-2">
              {t(`group.${g}`)} · {list.length}
            </H>
            <ul className="space-y-2" data-testid={`fees-${g}`}>
              {list.map((r) => (
                <li key={r.id} className="overflow-hidden rounded-card bg-surface shadow-card">
                  <button
                    type="button"
                    aria-expanded={open === r.id}
                    onClick={() => setOpen((o) => (o === r.id ? null : r.id))}
                    className="pressable flex min-h-16 w-full items-start gap-3 p-4 text-left"
                    data-testid="fee-row"
                    data-status={groupOf(r)}
                  >
                    {/* Text gets the full width; amount + chip sit under it. Beside it, Hindi at Bigger text
                        left an ~85 px column that broke words mid-way (S7b audit). */}
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-body-strong text-ink">{r.title}</span>
                      <span className="block truncate text-small text-ink-2" title={r.sub}>{r.sub}</span>
                      {r.line && <span className="block break-words text-small text-ink-3">{r.line}</span>}
                      <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="whitespace-nowrap num-value text-h2 text-ink">{r.amount}</span>
                        <span
                          className={cn(
                            "inline-block whitespace-nowrap rounded-chip px-2 py-0.5 text-small font-semibold",
                            g === "paid" && just === r.id && "tick-in",
                            g === "paid" ? "bg-success/10 text-success-ink" : g === "said" ? "bg-brand-tint text-brand" : g === "waived" ? "bg-chip-neutral text-ink-3" : "bg-warn/10 text-warn-ink",
                          )}
                          data-testid="fee-status"
                        >
                          {g === "paid" && r.method ? t(`paidBy.${r.method}`) : t(`chip.${g}`)}
                        </span>
                      </span>
                    </span>
                    <ChevronRight className={cn("mt-0.5 size-5 shrink-0 text-ink-3 transition-transform duration-200 ease-out", open === r.id && "rotate-90")} aria-hidden />
                  </button>
                  {open === r.id && <FeeActions
                      row={r}
                      onDone={() => {
                        setOpen(null);
                        setJust(r.id);
                      }}
                    />}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
