import { CalendarPlus, Pencil, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { SeeMore } from "@/components/aangan/SeeMore";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { addDays, type IsoDate } from "@/lib/attendance/rules";
import type { YourClass } from "@/lib/host/classes";
import { timeRange } from "@/lib/host/timings";

const FIRST = 5;
const action = "pressable inline-flex min-h-11 items-center gap-1.5 rounded-chip px-2 text-body font-semibold text-brand";

/**
 * S10d Part A · Your classes (under the 3 tiles): every batch of every class page by next class, time first.
 * Each card: Students · Edit · Extra class (through /host/go/…, which switches to that batch's page). First 5, then
 * "See all". Server-rendered: no script on Today for it.
 */
export async function YourClasses({ classes, pages, today, locale }: { classes: YourClass[]; pages: Map<string, string>; today: IsoDate; locale: Locale }) {
  if (!classes.length) return null;
  const t = await getTranslations("today");
  const several = pages.size > 1;
  const when = (c: YourClass) =>
    !c.next ? t("classNothingSoon") : c.next.date === today ? t("classToday") : c.next.date === addDays(today, 1) ? t("classTomorrow") : dayDate(c.next.date, locale);
  const card = (c: YourClass) => (
    <li key={c.id} className="rounded-card bg-surface p-4 shadow-card" data-testid="your-class" data-batch={c.id}>
      <p className="break-words text-body-strong text-ink" data-testid="your-class-title">
        {c.next ? [timeRange(c.next.start, c.next.end), c.name].join(" · ") : c.name}
      </p>
      <p className="mt-0.5 break-words text-small text-ink-2" data-testid="your-class-when">
        {[when(c), several ? pages.get(c.business_id) : null, c.next?.extra ? t("extraChip") : null].filter(Boolean).join(" · ")}
      </p>
      <div className="-mx-2 mt-2 flex flex-wrap gap-x-1">
        <Link href={`/host/go/${c.id}?to=students`} prefetch={false} className={action} data-testid="your-class-students">
          <Users className="size-4" aria-hidden />
          {t("classStudents")}
        </Link>
        <Link href={`/host/go/${c.id}?to=edit`} prefetch={false} className={action} data-testid="your-class-edit">
          <Pencil className="size-4" aria-hidden />
          {t("classEdit")}
        </Link>
        <Link href={`/host/go/${c.id}?to=extra`} prefetch={false} className={action} data-testid="your-class-extra">
          <CalendarPlus className="size-4" aria-hidden />
          {t("classExtra")}
        </Link>
      </div>
    </li>
  );
  const rest = classes.slice(FIRST);
  return (
    <section className="space-y-2" aria-labelledby="your-classes">
      <h2 id="your-classes" className="font-display text-h2 text-ink">{t("yourClasses")}</h2>
      <ul className="lines" data-testid="your-classes">{classes.slice(0, FIRST).map(card)}</ul>
      {rest.length > 0 && (
        <SeeMore label={t("seeAllClasses", { n: classes.length })} less={t("seeFewerClasses")} testId="your-classes-more">
          <ul className="lines border-t border-line">{rest.map(card)}</ul>
        </SeeMore>
      )}
    </section>
  );
}
