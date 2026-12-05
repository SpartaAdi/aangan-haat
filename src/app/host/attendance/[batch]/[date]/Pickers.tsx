"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { weekday, windowDates, type IsoDate } from "@/lib/attendance/rules";
import { cn } from "@/lib/utils";
import type { PickerBatch } from "./MarkSheet";

/**
 * Batch and date pickers for Mark attendance (loaded on first open). Dates: today and up to 30 days back, never
 * the future; this batch's class days carry a dot. Each choice is a plain link to that screen.
 */
export function Pickers({
  kind,
  open,
  onOpenChange,
  batches,
  batchId,
  date,
  today,
}: {
  kind: "date" | "batch";
  open: boolean;
  onOpenChange: (o: boolean) => void;
  batches: PickerBatch[];
  batchId: string;
  date: IsoDate;
  today: IsoDate;
}) {
  const t = useTranslations("attendance");
  const locale = useLocale() as Locale;
  const current = batches.find((b) => b.id === batchId);

  if (kind === "batch") {
    return (
      <BottomSheet open={open} onOpenChange={onOpenChange} title={t("pickBatch")} description={t("pickBatchHint")}>
        <ul className="space-y-2 pb-4" data-testid="batch-list">
          {batches.map((b) => (
            <li key={b.id}>
              <Link
                href={`/host/attendance/${b.id}/${date}`}
                prefetch={false}
                onClick={() => onOpenChange(false)}
                aria-current={b.id === batchId ? "page" : undefined}
                className={cn(
                  "pressable flex min-h-14 flex-col justify-center rounded-card border-[1.5px] px-4 py-2",
                  b.id === batchId ? "border-brand bg-brand-tint" : "border-ink-3/20 bg-surface",
                )}
              >
                <span className="break-words text-body-strong text-ink">{b.name}</span>
                <span className="text-small text-ink-2">{b.when}</span>
              </Link>
            </li>
          ))}
        </ul>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={t("pickDate")} description={t("dateHint")}>
      <ul className="grid grid-cols-2 gap-2 pb-4 min-[380px]:grid-cols-3" data-testid="date-list">
        {windowDates(today).map((d) => {
          const classDay = current?.days.includes(weekday(d)) ?? false;
          return (
            <li key={d}>
              <Link
                href={`/host/attendance/${batchId}/${d}`}
                prefetch={false}
                onClick={() => onOpenChange(false)}
                aria-current={d === date ? "date" : undefined}
                data-date={d}
                className={cn(
                  "pressable relative flex min-h-12 items-center justify-center rounded-chip border-[1.5px] px-2 text-center text-small font-semibold",
                  d === date ? "border-brand bg-brand text-white" : classDay ? "border-brand/40 bg-surface text-ink" : "border-ink-3/20 bg-surface text-ink-3",
                )}
              >
                {d === today ? t("today") : dayDate(d, locale)}
                {classDay && <span aria-hidden className={cn("absolute top-1.5 right-1.5 size-1.5 rounded-pill", d === date ? "bg-white" : "bg-marigold")} />}
              </Link>
            </li>
          );
        })}
      </ul>
    </BottomSheet>
  );
}
