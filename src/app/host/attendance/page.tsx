import { withWords } from "@/i18n/words";
import { CalendarCheck, ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate, lastClassDay } from "@/lib/attendance/format";
import { loadDayBatches } from "@/lib/attendance/load";
import { indiaMinutes, indiaToday, pickBatch } from "@/lib/attendance/rules";
import { nthKey } from "@/lib/attendance/slots";
import { accountOrGuest } from "@/lib/auth/guard";
import { labelsFrom, timeRange } from "@/lib/host/timings";
import { loadMyPages } from "@/lib/host/load";
import { batchWhen } from "@/lib/roster/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToToday } from "./BackToToday";

export const metadata = { title: "Mark attendance" };
export const dynamic = "force-dynamic";

/**
 * Mark attendance, entry (S-10). Opens the batch running now (30 min before start → 60 min after end, India time),
 * else the next one today, else the last one today. No batch today (or ?pick=1, "Mark another day") → a picker;
 * each batch opens on its most recent class day.
 */
async function AttendanceEntry({ searchParams }: { searchParams: Promise<{ pick?: string }> }) {
  const { pick } = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/attendance");
  const supabase = await createSupabaseServer();
  // S6c: every class page of this login.
  const pages = await loadMyPages(supabase);
  if (!pages.length) redirect("/onboarding/host");
  const classPages = pages.filter((p) => p.type === "class");
  if (!classPages.length) redirect("/host");
  const several = classPages.length > 1;
  const today = indiaToday();
  const batches = (await Promise.all(classPages.map((p) => loadDayBatches(supabase, p.id, today).then((bs) => bs.map((b) => ({ ...b, page: p.name }))))))
    .flat()
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
  // S13c: a second class today is a class of its own here: it opens when it is the one running.
  const slots = batches.flatMap((b) => (b.slots ?? []).map((s) => ({ ...s, name: b.name, page: b.page, on_day: true, href: `/host/attendance/${b.id}/${today}/class/${s.id}` })));
  const now = pick === "1" ? null : pickBatch([...batches.map((b) => ({ ...b, href: `/host/attendance/${b.id}/${today}` })), ...slots], indiaMinutes());
  if (now) redirect(now.href);

  const [t, tt, tw, ts, locale] = await Promise.all([
    getTranslations("attendance"),
    getTranslations("today"),
    getTranslations("when"),
    getTranslations("slot"),
    getLocale() as Promise<Locale>,
  ]);
  const L = labelsFrom((k, v) => tw(k as never, v as never));

  return (
    <>
      <TopBar title={t("title")} start={<BackToToday />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        {batches.length === 0 ? (
          <EmptyState icon={<CalendarCheck />} title={tt("noBatchesTitle")} tips={[tt("noBatchesTip1"), tt("noBatchesTip2")]} cta={{ label: tt("addBatch"), href: "/host/batches/new" }} />
        ) : (
          <>
            <header>
              <h1 className="font-display text-h1 text-ink">{pick === "1" ? t("pickBatch") : t("noBatchTitle")}</h1>
              <p className="mt-1 text-body text-ink-2">{pick === "1" ? t("pickBatchHint") : t("noBatchBody")}</p>
            </header>
            <ul className="lines" data-testid="batch-picker">
              {batches.map((b) => {
                const day = b.on_day ? today : lastClassDay(b.days, today);
                return (
                  <li key={b.id}>
                    <Link href={`/host/attendance/${b.id}/${day}`} prefetch={false} className="pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="pick-batch">
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-body-strong text-ink">{b.name}</span>
                        <span className="block break-words text-small text-ink-2">{[several ? b.page : null, batchWhen(b.days, b.base_start ?? b.start, b.base_end ?? b.end, L, b.day_times), b.new_from ? tw("fromDay", { date: dayDate(b.new_from, locale) }) : null].filter(Boolean).join(" · ")}</span>
                        <span className="mt-0.5 block text-small font-semibold text-brand">{day === today ? t("today") : dayDate(day, locale)}</span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                    </Link>
                  </li>
                );
              })}
              {slots.map((s) => (
                <li key={s.id}>
                  <Link href={s.href} prefetch={false} className="pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="pick-slot">
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-body-strong text-ink">{s.name}</span>
                      <span className="block break-words text-small text-ink-2">{[several ? s.page : null, ts("line", { nth: ts(nthKey(s.n)), time: timeRange(s.start, s.end) }), s.picked ? ts("picked") : null].filter(Boolean).join(" · ")}</span>
                      <span className="mt-0.5 block text-small font-semibold text-brand">{t("today")}</span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/attendance/page", AttendanceEntry);
