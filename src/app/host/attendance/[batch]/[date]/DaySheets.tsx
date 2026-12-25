import { CalendarDays, ChevronDown } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { TopBar } from "@/components/aangan/TopBar";
import { OpenSheet, QuickSheet } from "@/components/aangan/QuickSheet";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { weekday, windowDates, type IsoDate } from "@/lib/attendance/rules";
import { cn } from "@/lib/utils";
import { BackToToday } from "../../BackToToday";

export type PickerBatch = { id: string; name: string; when: string; days: number[] };

/** The top bar of Mark attendance: the batch is the title, and with more than one batch the title changes it. */
export async function BatchBar({ name, several }: { name: string; several: boolean }) {
  const t = await getTranslations("attendance");
  return (
    <TopBar
      main
      start={<BackToToday />}
      title={
        several ? (
          <OpenSheet sheet="batch-sheet" aria-label={`${name}. ${t("changeBatch")}`} className="pressable flex min-h-11 w-full items-center gap-1 text-left" data-testid="batch-switch">
            <span className="min-w-0 break-words">{name}</span>
            <ChevronDown className="size-5 shrink-0 text-brand" aria-hidden />
          </OpenSheet>
        ) : (
          <span data-testid="batch-switch">{name}</span>
        )
      }
    />
  );
}

export async function OtherDay({ dateText }: { dateText: string }) {
  const t = await getTranslations("attendance");
  return (
    <OpenSheet sheet="day-sheet" aria-label={`${t("otherDay")}. ${dateText}`} className="pressable -my-1 inline-flex min-h-11 shrink-0 items-center gap-1.5 text-body font-semibold text-brand underline underline-offset-4" data-testid="date-switch">
      <CalendarDays className="size-5" aria-hidden />
      {t("otherDay")}
    </OpenSheet>
  );
}

const head = "px-4 pt-5 pr-14";
const body = "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-safe";

/**
 * The two lists behind them, in the page from the start (server-rendered: no code, no wait). Days: today and up to 30
 * days back, never the future; this batch's class days carry a dot. Each choice is a plain link to that screen.
 */
export async function DaySheets({ batches, batchId, days, date, today, locale }: { batches: PickerBatch[]; batchId: string; days: number[]; date: IsoDate; today: IsoDate; locale: Locale }) {
  const [t, tc] = await Promise.all([getTranslations("attendance"), getTranslations("common")]);
  return (
    <>
      <QuickSheet id="day-sheet" close={tc("close")}>
        <div className={head}>
          <h2 id="day-sheet-title" className="break-words font-display text-h1 text-ink">{t("pickDate")}</h2>
          <p className="mt-1 text-body text-ink-2">{t("dateHint")}</p>
        </div>
        <div className={body}>
          <ul className="grid grid-cols-2 gap-2 min-[380px]:grid-cols-3" data-testid="date-list">
            {windowDates(today).map((d) => {
              const on = days.includes(weekday(d));
              return (
                <li key={d}>
                  <a
                    href={`/host/attendance/${batchId}/${d}`}
                    aria-current={d === date ? "date" : undefined}
                    data-date={d}
                    className={cn(
                      "pressable relative flex min-h-12 items-center justify-center rounded-pill border-[1.5px] px-2 text-center text-small font-semibold",
                      d === date ? "border-brand bg-brand text-white" : on ? "border-brand/40 bg-surface text-ink" : "border-ink-3/20 bg-surface text-ink-3",
                    )}
                  >
                    {d === today ? t("today") : dayDate(d, locale)}
                    {on && <span aria-hidden className={cn("absolute top-1.5 right-1.5 size-1.5 rounded-pill", d === date ? "bg-white" : "bg-marigold")} />}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </QuickSheet>
      {batches.length > 1 && (
        <QuickSheet id="batch-sheet" close={tc("close")}>
          <div className={head}>
            <h2 id="batch-sheet-title" className="break-words font-display text-h1 text-ink">{t("pickBatch")}</h2>
            <p className="mt-1 text-body text-ink-2">{t("pickBatchHint")}</p>
          </div>
          <div className={body}>
            <ul className="space-y-2" data-testid="batch-list">
              {batches.map((b) => (
                <li key={b.id}>
                  <a
                    href={`/host/attendance/${b.id}/${date}`}
                    aria-current={b.id === batchId ? "page" : undefined}
                    className={cn("pressable flex min-h-14 flex-col justify-center rounded-card border-[1.5px] px-4 py-2", b.id === batchId ? "border-brand bg-brand-tint" : "border-ink-3/20 bg-surface")}
                  >
                    <span className="break-words text-body-strong text-ink">{b.name}</span>
                    <span className="text-small text-ink-2">{b.when}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </QuickSheet>
      )}
    </>
  );
}
