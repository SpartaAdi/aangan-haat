import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { SeeMore } from "@/components/aangan/SeeMore";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import type { PublicBatch } from "@/lib/host/public";
import { labelsFrom } from "@/lib/host/timings";
import { batchWhen } from "@/lib/roster/format";
import { rangeText } from "@/lib/rules/age-range";
import { formatINR } from "@/lib/rules/format";
import { openKey, waitlistPath } from "@/lib/waitlist/rules";

/** More than this many: three show, the rest is one tap away. */
const ALL_FIT = 4;
const FIRST = 3;

/**
 * R3a · a class page's batches as rows on hairlines, so that age, days, price and seats stand on the first screen of a
 * small phone. No student data comes back from public_page: seats left is the only number that comes from the class list.
 */
export async function Batches({ batches, waitlists }: { batches: PublicBatch[]; /** S13c: full classes whose host keeps a waitlist. */ waitlists: Map<string, string> }) {
  const [t, tr, tt, tp, tw, locale] = await Promise.all([getTranslations("pubBatches"), getTranslations("roster"), getTranslations("trial"), getTranslations("pub"), getTranslations("when"), getLocale() as Promise<Locale>]);
  const join = waitlists.size > 0 ? (await getTranslations("waitlist"))("join") : "";
  const labels = labelsFrom((k, v) => tw(k as never, v as never));
  const shown = batches.length > ALL_FIT ? FIRST : batches.length;

  const row = (b: PublicBatch) => {
    const full = b.full || b.seats_left === 0;
    return (
      <li key={`${b.name}-${b.start}`} className="py-3" data-testid="public-batch">
        <div className="flex items-start justify-between gap-x-4">
          <div className="min-w-0 flex-1">
            <p className="text-body-strong text-ink [overflow-wrap:anywhere]">
              {b.name} · <span className="whitespace-nowrap">{b.age_band === "adults" ? tp("adults") : tt("band", { band: rangeText(b.age_band, b.age_band_to) })}</span>
            </p>
            <p className="break-words text-small text-ink-2">{batchWhen(b.days, b.start, b.end, labels, b.day_times)}</p>
            {b.new_from && <p className="text-small font-semibold text-ink" data-testid="public-from">{tw("fromDay", { date: dayDate(b.new_from, locale) })}</p>}
          </div>
          <div className="max-w-[45%] shrink-0 text-right">
            <p className="text-small text-ink-2">
              {b.fee === 0 ? (
                <span className="num-value text-h2 text-success-ink">{tr("free")}</span>
              ) : (
                <>
                  <span className="num-value text-h2 text-ink">{formatINR(b.fee, locale)}</span> <span className="whitespace-nowrap">{tr(`perCycle.${b.cycle}`)}</span>
                </>
              )}
            </p>
            <p className={full ? "text-small font-semibold text-warn-ink" : "text-small font-semibold text-success-ink"} data-testid="public-seats">
              {full ? t("full") : t("seatsLeft", { n: Math.max(b.seats_left, 0) })}
            </p>
          </div>
        </div>
        {full && waitlists.has(openKey(b)) && (
          <Link
            href={waitlistPath(waitlists.get(openKey(b))!)}
            prefetch={false}
            className="pressable mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-card border-[1.5px] border-line bg-surface px-4 text-body font-semibold text-ink"
            data-testid="join-waitlist"
          >
            {join}
          </Link>
        )}
      </li>
    );
  };

  return (
    <section data-testid="public-batches">
      <h2 className="sr-only">{t("title")}</h2>
      <ul className="lines">{batches.slice(0, shown).map(row)}</ul>
      {batches.length > shown && (
        <SeeMore label={t("more", { n: batches.length - shown })} className="border-t border-line" testId="more-batches">
          <ul className="lines -mt-2">{batches.slice(shown).map(row)}</ul>
        </SeeMore>
      )}
    </section>
  );
}
