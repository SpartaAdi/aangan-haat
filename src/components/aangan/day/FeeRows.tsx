import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { feeLines, type FeeLine, type MyDay } from "@/lib/day/rules";
import { monthWord } from "@/lib/fees/format";
import { payInfo } from "@/app/(resident)/activities/pay";
import { SeeMore } from "@/components/aangan/SeeMore";
import { formatINR } from "@/lib/rules/format";
import { cn } from "@/lib/utils";
import { DOT, nameOf } from "./name";
import { PayButton } from "./PayButton";

/**
 * R3b · fees that are due, one line per child, class and month, the oldest first: Home (`most`), My classes (`open`),
 * Updates (all: a fee is never folded away there).
 */
export async function FeeRows({ day, locale, most, open }: { day: MyDay; locale: Locale; /** Home: this many, then the way to My classes. */ most?: number; /** My classes: this many, the rest opens in place (a host who never marks fees leaves a line a month). */ open?: number }) {
  const fees = feeLines(day);
  if (!fees.length) return null;
  const t = await getTranslations("day");
  const who = nameOf(t);
  const shown = fees.slice(0, most ?? open);
  const rest = fees.slice(shown.length);
  const row = (f: FeeLine) => {
    const amount = formatINR(f.amount, locale);
    const month = monthWord(f.period, day.today, locale);
    const of = [who(f.kid), f.kid.batch, f.kid.page].join(DOT);
    return (
      <li key={`${f.kid.id} ${f.period}`} className="flex items-center gap-3 rounded-card bg-wait py-2.5 pr-2.5 pl-4" data-testid="day-fee" data-period={f.period}>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-body-strong text-ink">{t("fee", { month, amount })}</span>
          <span className={cn("break-words text-small text-ink-2", most ? "line-clamp-2" : "block")}>{of}</span>
        </span>
        <PayButton
          info={payInfo}
          enrollment={f.kid.id}
          period={f.period}
          title={f.kid.host ? t("payTitle", { amount, host: f.kid.host }) : t("fee", { month, amount })}
          note={`${month} · ${of}`}
          label={t("pay")}
          aria={t("payLabel", { amount, child: who(f.kid), month })}
        />
      </li>
    );
  };
  return (
    <ul className="space-y-2" data-testid="day-fees">
      {shown.map(row)}
      {rest.length > 0 && (
        <li>
          {most ? (
            <Link href="/activities" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="day-more-fees">
              {t("moreFees", { n: rest.length })}
            </Link>
          ) : (
            <SeeMore label={t("moreFees", { n: rest.length })} testId="day-more-fees">
              <ul className="space-y-2">{rest.map(row)}</ul>
            </SeeMore>
          )}
        </li>
      )}
    </ul>
  );
}
