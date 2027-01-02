import { CalendarCheck, CalendarPlus, CalendarX2, ChevronDown, ChevronRight, Clock, ListChecks, ListOrdered, MessageCircle, Pencil } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { classOn, type ComingChange, type NextClass } from "@/lib/host/classes";
import { labelsFrom, timeRange } from "@/lib/host/timings";
import { levelsPath } from "@/lib/levels/rules";
import { batchWhen, newTimesFrom } from "@/lib/roster/format";
import type { BatchRow } from "@/lib/roster/load";
import { rangeText } from "@/lib/rules/age-range";
import { formatINR } from "@/lib/rules/format";
import { NewTag } from "@/components/aangan/NewTag";
import type { ToolStates } from "@/lib/host/tools";
import { cn } from "@/lib/utils";

/** How many coming changes the card spells out; the Change time screen has them all, each with Remove. */
const COMING = 3;

type Props = {
  batch: BatchRow;
  next: NextClass | null;
  coming: ComingChange[];
  today: string;
  locale: Locale;
  /** The page's name, for a host with several class pages. */
  page?: string | null;
  /** The batch's own screen: its name is the heading and every action is here. Else: the strip on Students. */
  full?: boolean;
  /** Waiting names; null = no waitlist row. */
  waiting?: number | null;
  levels?: boolean;
  /** R4b: which of the two rows is "New". */
  fresh?: ToolStates;
};

/**
 * R2a · one batch in a few lines: name, days and time, fee, ages, seats, the next class and what is coming up, then one
 * row of actions. The strip above the names on Students, and the head of the batch's own screen. No script.
 */
export async function BatchCard({ batch: b, next, coming, today, locale, page, full = false, waiting = null, levels = false, fresh }: Props) {
  const [t, ts, tw, td, tl, twl, tx] = await Promise.all([
    getTranslations("roster"),
    getTranslations("students"),
    getTranslations("when"),
    getTranslations("today"),
    getTranslations("levels"),
    getTranslations("hostWaitlist"),
    getTranslations("extraTools"),
  ]);
  const L = labelsFrom((k, v) => tw(k as never, v as never));
  const isFull = b.live >= b.capacity;
  const isToday = next?.date === today;
  const change = (c: ComingChange) => {
    const v = { date: dayDate(c.date, locale), time: c.start ? timeRange(c.start, c.end) : "" };
    return c.kind === "off" ? ts("offDay", v) : c.kind === "time" ? ts("newTime", v) : c.kind === "extra" ? ts("extraDay", v) : ts(c.picked ? "secondPicked" : "secondDay", v);
  };
  const edit = `/host/batches/${b.id}`;
  // F4 (A18) · three actions on the card, the rest under "More", in the order a host needs them: attendance every class
  // day, a message most weeks, "No class" whenever someone is ill or it rains; a new time or an extra class a few times a
  // term; the batch's own details hardly ever.
  const actions = [
    ...(full && classOn(b.days, coming, today) ? [{ href: `/host/attendance/${b.id}/${today}`, icon: CalendarCheck, label: ts("attendance"), testId: "attendance-link" }] : []),
    { href: `/host/message?batch=${b.id}`, icon: MessageCircle, label: ts("message"), testId: "message-link" },
    ...(full ? [{ href: `/host/message?kind=cancel&batch=${b.id}`, icon: CalendarX2, label: ts("noClass"), testId: "cancel-day-link" }] : []),
    { href: `${edit}/time`, icon: Clock, label: ts("changeTime"), testId: "change-time-link" },
    { href: `/host/today/extra?batch=${b.id}&from=${full ? "batch" : "students"}`, icon: CalendarPlus, label: ts("extra"), testId: "extra-class-link" },
    { href: `${edit}/edit`, icon: Pencil, label: ts("editBatch"), testId: "edit-batch-link" },
  ];
  const chipCls = "pressable inline-flex min-h-11 items-center gap-1.5 rounded-pill border-[1.5px] border-line bg-surface px-3 py-1 text-small font-semibold text-ink";
  const chip = ({ href, icon: I, label, testId }: (typeof actions)[number]) => (
    <Link key={testId} href={href} prefetch={false} className={chipCls} data-testid={testId}>
      <I className="size-4.5 shrink-0 text-brand" aria-hidden />
      {label}
    </Link>
  );
  const rows = [
    ...(waiting !== null ? [{ href: `${edit}/waitlist`, icon: ListOrdered, label: twl("row", { n: waiting }), testId: "waitlist-link", isNew: fresh?.waitlist?.fresh }] : []),
    ...(levels ? [{ href: levelsPath(b.id), icon: ListChecks, label: tl("row"), testId: "levels-link", isNew: fresh?.levels_badges?.fresh }] : []),
  ];
  const from = newTimesFrom(b, today);
  const when = (
    <>
      <span className="block break-words text-body text-ink-2">
        {batchWhen(b.days, b.start_time, b.end_time, L, b.day_times)}
        {from && <b className="font-semibold text-ink" data-testid="batch-from"> · {tw("fromDay", { date: dayDate(from, locale) })}</b>}
      </span>
      {page && <span className="block break-words text-small text-ink-3">{page}</span>}
    </>
  );
  return (
    <section className="rounded-card bg-surface p-4 shadow-card" data-testid="batch-card" data-batch={b.id}>
      {full ? (
        <header>
          <h1 className="break-words font-display text-h1 text-ink">{b.name}</h1>
          {when}
        </header>
      ) : (
        <Link href={edit} prefetch={false} className="pressable flex items-start gap-2" data-testid="batch-open">
          <span className="min-w-0 flex-1">
            <span className="block break-words text-body-strong text-ink">{b.name}</span>
            {when}
          </span>
          <ChevronRight className="mt-0.5 size-5 shrink-0 text-ink-3" aria-hidden />
        </Link>
      )}
      <p className="mt-2 break-words text-body text-ink-2">
        <span className={cn("num-value font-bold", b.fee_amount === 0 ? "text-success-ink" : "text-ink")}>{b.fee_amount === 0 ? t("free") : formatINR(b.fee_amount, locale)}</span>
        {b.fee_amount > 0 && <> {t(`perCycle.${b.fee_cycle}`)}</>} · {b.age_band === "adults" ? t("adults") : t("ages", { band: rangeText(b.age_band, b.age_band_to) })}
      </p>
      {b.fee_cycle === "monthly" && b.fee_by_days && (
        <p className="break-words text-small text-ink-2" data-testid="fee-plans-line">
          {Object.entries(b.fee_by_days)
            .sort((x, y) => Number(x[0]) - Number(y[0]))
            .map(([n, f]) => t("planLine", { n: Number(n), fee: formatINR(f, locale) }))
            .join(" · ")}
        </p>
      )}
      <p className={cn("break-words text-body", isFull ? "font-semibold text-warn-ink" : "text-ink-2")} data-testid={full ? "roster-seats" : "batch-seats"}>
        {isFull ? t("full", { live: b.live, capacity: b.capacity }) : t("rosterSeats", { live: b.live, capacity: b.capacity })}
      </p>
      <p className="mt-2 break-words text-body text-ink" data-testid="batch-next">
        {next ? ts("next", { when: [isToday ? td("classToday") : dayDate(next.date, locale), timeRange(next.start, next.end), next.extra ? td("extraChip") : null].filter(Boolean).join(" · ") }) : td("classNothingSoon")}
      </p>
      {coming.length > 0 && (
        <div className="mt-2 rounded-chip bg-wait px-3 py-2 text-small text-warn-ink" data-testid="batch-coming">
          {coming.slice(0, COMING).map((c) => (
            <p key={c.kind + c.date + c.start} className="break-words">{change(c)}</p>
          ))}
          {coming.length > COMING && <p>{ts("more", { n: coming.length - COMING })}</p>}
          <Link href={`${edit}/time`} prefetch={false} className="pressable inline-flex min-h-11 items-center font-semibold underline underline-offset-4" data-testid="batch-coming-link">
            {ts("changeIt")}
          </Link>
        </div>
      )}
      {/* Plain <details>: "More" opens before any script has loaded, and costs none. */}
      <div className="mt-3 flex flex-wrap gap-2" data-testid="batch-actions">
        {actions.slice(0, 3).map(chip)}
        <details className="group/more peer/more">
          <summary className={cn(chipCls, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")} data-testid="batch-more">
            {ts("moreActions")}
            <ChevronDown className="size-4.5 shrink-0 text-ink-3 transition-transform duration-150 ease-out group-open/more:rotate-180 motion-reduce:transition-none" aria-hidden />
          </summary>
        </details>
        <div className="hidden basis-full flex-wrap gap-2 peer-open/more:flex" data-testid="batch-more-actions">
          {actions.slice(3).map(chip)}
        </div>
      </div>
      {rows.length > 0 && (
        <ul className="lines mt-2">
          {rows.map(({ href, icon: I, label, testId, isNew }) => (
            <li key={testId}>
              <Link href={href} prefetch={false} className="pressable flex min-h-12 items-center gap-3 py-2 text-body font-semibold text-ink" data-testid={testId}>
                <I className="size-5 shrink-0 text-brand" aria-hidden />
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
                  <span className="min-w-0 break-words">{label}</span>
                  {isNew && <NewTag>{tx("new")}</NewTag>}
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
