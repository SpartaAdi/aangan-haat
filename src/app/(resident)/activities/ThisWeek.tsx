import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { nthKey } from "@/lib/attendance/slots";
import { timeRange } from "@/lib/host/timings";
import { cn } from "@/lib/utils";
import { dayWord, lineHref, splitWeek, type WeekDay, type WeekLine } from "@/lib/week/rules";

const Chip = ({ warn, children }: { warn?: boolean; children: string }) => (
  <span className={cn("inline-block rounded-chip px-2 py-0.5 text-small font-semibold", warn ? "bg-warn/10 text-warn-ink" : "bg-brand-tint text-brand")} data-testid="week-chip">{children}</span>
);

/**
 * S13f · My activities › This week: today and the next 6 days, one fact per line, each opening where it comes from.
 * Cancelled is shown, not hidden: a missing line looks like a mistake. No browser code.
 */
export async function ThisWeek({ lines, today, locale }: { lines: WeekLine[]; today: string; locale: Locale }) {
  const [t, ts] = await Promise.all([getTranslations("week"), getTranslations("slot")]);
  const { first, rest } = splitWeek(lines);

  const who = (l: WeekLine) => l.child ?? (l.age_band === "adults" ? t("forYou") : l.age_band ? t("ages", { band: l.age_band.replace("-", "–") }) : null);
  const text = (l: WeekLine) => [l.kind === "trial" ? t("trial") : null, l.title, l.kind === "event" ? (l.off ? null : t("going")) : who(l)].filter(Boolean).join(" · ");

  const days = (groups: WeekDay[]) =>
    groups.map((g) => {
      const word = dayWord(g.day, today);
      return (
        <div key={g.day} data-testid="week-day" data-day={g.day}>
          <h3 className="text-small font-semibold text-ink-2">{word ? t(word) : dayDate(g.day, locale)}</h3>
          <ul className="divide-y divide-line">
            {g.lines.map((l) => (
              <li key={`${l.thing} ${l.kind} ${l.start}`} data-testid="week-line" data-kind={l.kind}>
                <Link href={lineHref(l)} prefetch={false} className="pressable flex min-h-11 items-baseline gap-2 py-2">
                  <span className={cn("min-w-[4.75em] shrink-0 whitespace-nowrap text-small font-semibold tabular-nums text-ink", l.off && "text-ink-3 line-through")}>{timeRange(l.start)}</span>
                  <span className="min-w-0 flex-1 break-words text-body text-ink">
                    <span className={cn(l.off && "text-ink-3 line-through")}>{text(l)}</span>
                    {" "}
                    {l.kind === "extra" && <Chip>{t("extra")}</Chip>}
                    {l.kind === "slot" && <Chip>{(l.n ?? 1) <= 1 ? t("extra") : ts(nthKey(l.n ?? 1))}</Chip>}
                    {" "}
                    {l.off ? <Chip warn>{t(l.off)}</Chip> : l.away && <Chip warn>{t(l.away)}</Chip>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      );
    });

  return (
    <section aria-labelledby="week-h" className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="this-week">
      <h2 id="week-h" className="font-display text-h2 text-ink">{t("title")}</h2>
      {days(first)}
      {rest.length > 0 && (
        <details data-testid="week-more">
          <summary className="pressable inline-flex min-h-11 cursor-pointer items-center text-body font-semibold text-brand underline underline-offset-4">{t("seeAll", { n: lines.length })}</summary>
          <div className="mt-1 space-y-3">{days(rest)}</div>
        </details>
      )}
    </section>
  );
}
