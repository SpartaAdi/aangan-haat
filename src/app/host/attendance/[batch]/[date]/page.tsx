import { withWords } from "@/i18n/words";
import { CalendarDays, CalendarX2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate, weekdayName } from "@/lib/attendance/format";
import { loadSheet } from "@/lib/attendance/load";
import { addDays, dateInWindow, indiaToday, weekday } from "@/lib/attendance/rules";
import { loadSlots, nthKey } from "@/lib/attendance/slots";
import { accountOrGuest } from "@/lib/auth/guard";
import { timeRange } from "@/lib/host/timings";
import { timeOnDate, type DayTimes, type TimesBefore } from "@/lib/roster/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToToday } from "../../BackToToday";
import { saveMarks } from "../../actions";
import { DayClasses } from "../../DayClasses";
import { BatchBar, DaySheets, OtherDay } from "./DaySheets";
import { MarkSheet } from "./MarkSheet";
import { loadHostTrials } from "@/lib/trials/load";

export const metadata = { title: "Mark attendance" };
export const dynamic = "force-dynamic";

/**
 * Mark attendance (S-10), a full screen. One batch, one date (today or up to 30 days back, India time). Lists the
 * students expected that day; every tap saves itself; Undo for 5 s after every change.
 */
async function MarkAttendancePage({ params }: { params: Promise<{ batch: string; date: string }> }) {
  const { batch, date } = await params;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=${encodeURIComponent(`/host/attendance/${batch}/${date}`)}`);
  if (!/^[0-9a-f-]{36}$/i.test(batch)) notFound();
  const today = indiaToday();
  if (!dateInWindow(date, today)) redirect(`/host/attendance/${batch}/${today}`);
  const supabase = await createSupabaseServer();
  // S6c: the batch may belong to any of this login's class pages (Today covers them all), so the batch list for
  // switching comes from the batch's own page. RLS shows only her own batches.
  const own = await supabase.from("batch").select("business_id").eq("id", batch).maybeSingle();
  const businessId = (own.data as { business_id: string } | null)?.business_id;
  if (!businessId) redirect("/host/attendance");
  const [sheet, batchesRes, t, locale, trials, tt, extrasRes, slots, ts] = await Promise.all([
    loadSheet(supabase, batch, date),
    supabase.from("batch").select("id, name, days, start_time, end_time, day_times, times_before").eq("business_id", businessId).eq("active", true).order("start_time").order("name"),
    getTranslations("attendance"),
    getLocale() as Promise<Locale>,
    // S10: accepted free trials for this class on this date: a server-rendered line (no client code added here).
    loadHostTrials(supabase),
    getTranslations("hostTrials"),
    // S10b (Q5): other extra-class dates of this batch that can still be marked (30 days back … today), shown as plain
    // links; the date picker itself is unchanged (no client code added on this screen).
    supabase
      .from("batch_extra_session")
      .select("session_date")
      .eq("batch_id", batch)
      .gte("session_date", addDays(today, -30))
      .lte("session_date", today)
      .neq("session_date", date)
      .order("session_date", { ascending: false }),
    // S13c: second classes of the last 30 days: this date's as links; other dates only when it isn't a class day
    // (a class day is one tap away in the date picker, and its screen shows them).
    loadSlots(supabase, batch, addDays(today, -30), today),
    getTranslations("slot"),
  ]);
  if (!sheet) notFound();
  const otherExtras = ((extrasRes.data ?? []) as { session_date: string }[]).map((r) => r.session_date);
  const normalOn = !sheet.cancelled && (sheet.extra === true || sheet.batch.days.includes(weekday(date)));
  const daySlots = slots
    .filter((s) => s.session_date === date)
    .map((s, i) => ({ href: `/host/attendance/${batch}/${date}/class/${s.id}`, label: ts("line", { nth: ts(nthKey(i + 1 + (normalOn ? 1 : 0))), time: timeRange(s.start_time, s.end_time) }) }));
  const otherSlots = slots.filter((s) => s.session_date !== date && !otherExtras.includes(s.session_date) && !sheet.batch.days.includes(weekday(s.session_date))).reverse();
  const trialNames = trials
    .filter((x) => x.state === "accepted" && !x.off && x.batch_id === batch && x.date === date)
    .map((x) => (x.for_self ? (x.parent ?? tt("trialChip")) : `${x.child ?? ""} (${x.age_band.replace("-", "–")})`));
  const batches = ((batchesRes.data ?? []) as { id: string; name: string; days: number[]; start_time: string; end_time: string; day_times: DayTimes | null; times_before: TimesBefore | null }[]).map((b) => ({
    id: b.id,
    name: b.name,
    // S6d: that weekday's time (a one-date change shows once the batch is opened).
    when: timeRange(...timeOnDate(date, b)),
    days: b.days,
  }));

  // S8: a cancelled date has no list and no All present. Server-rendered only (no client code on this screen).
  if (sheet.cancelled) {
    return (
      <>
        <TopBar title={t("title")} start={<BackToToday />} />
        <DayClasses items={daySlots} />
        <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
          <section className="rounded-card bg-surface p-5 shadow-card" data-testid="att-cancelled">
            <CalendarX2 className="size-8 text-danger" aria-hidden />
            <h1 className="mt-2 break-words font-display text-h2 text-ink">{date === today ? t("cancelledToday") : t("cancelledOn", { date: dayDate(date, locale) })}</h1>
            <p className="mt-1 break-words text-body text-ink-2">{sheet.batch.name} · {dayDate(date, locale)}</p>
            <p className="mt-2 text-body text-ink-2">{t("cancelledBody")}</p>
          </section>
          <Link href={`/host/batches/${sheet.batch.id}/time?undo=on&date=${date}`} prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="att-cancelled-undo">
            {t("cancelledUndo")}
          </Link>
        </main>
      </>
    );
  }

  return (
    <>
      <BatchBar name={sheet.batch.name} several={batches.length > 1} />
      {sheet.extra && (
        <p className="mx-auto max-w-lg px-4 pt-2" data-testid="att-extra">
          <span className="inline-flex rounded-chip bg-brand-tint px-2.5 py-1 text-small font-semibold text-brand">{t("extraLine")}</span>
        </p>
      )}
      <DayClasses items={daySlots} />
      {otherExtras.length + otherSlots.length > 0 && (
        <ul className="mx-auto flex max-w-lg flex-wrap gap-x-4 px-4 pt-1" data-testid="att-other-extras">
          {otherExtras.map((d) => (
            <li key={d}>
              <Link href={`/host/attendance/${batch}/${d}`} prefetch={false} className="pressable inline-flex min-h-11 items-center text-small font-semibold text-brand underline underline-offset-4" data-testid="att-other-extra">
                {t("extraOther", { date: dayDate(d, locale) })}
              </Link>
            </li>
          ))}
          {otherSlots.map((s) => (
            <li key={s.id}>
              <Link href={`/host/attendance/${batch}/${s.session_date}/class/${s.id}`} prefetch={false} className="pressable inline-flex min-h-11 items-center text-small font-semibold text-brand underline underline-offset-4" data-testid="att-other-slot">
                {ts("on", { nth: ts("n1"), date: dayDate(s.session_date, locale), time: timeRange(s.start_time, s.end_time) })}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {trialNames.length > 0 && (
        <p className="mx-auto max-w-lg px-4 pt-2" data-testid="att-trials">
          <span className="flex items-start gap-2 rounded-card bg-brand-tint p-3 text-body text-ink">
            <span className="shrink-0 rounded-chip bg-brand px-2 py-0.5 text-small font-semibold text-white">{tt("trialChip")}</span>
            <span className="min-w-0 break-words">{tt("trialToday", { names: trialNames.join(", ") })}</span>
          </span>
        </p>
      )}
      <MarkSheet
        key={`${batch}/${date}`}
        batch={{ id: sheet.batch.id, name: sheet.batch.name, when: sheet.batch.changed ? `${timeRange(sheet.batch.start, sheet.batch.end)} · ${t("timeChanged")}` : timeRange(sheet.batch.start, sheet.batch.end) }}
        date={date}
        today={today}
        dateText={date === today ? `${t("today")} · ${dayDate(date, locale)}` : dayDate(date, locale)}
        dayName={weekdayName(date, locale)}
        onBatchDay={sheet.batch.days.includes(weekday(date)) || sheet.extra === true}
        dayShort={dayDate(date, locale)}
        rows={sheet.rows}
        others={sheet.others}
        capacity={sheet.batch.capacity}
        otherDay={<OtherDay dateText={dayDate(date, locale)} />}
        save={saveMarks.bind(null, batch, date)}
        base={`/host/attendance/${batch}/${date}`}
        emptyIcon={<CalendarDays />}
        makeupText={[
          t("addFromOther"),
          <>
            <p className="text-small text-ink-3 [:disabled~&]:hidden" data-testid="makeup-hint">
              {t("addFromOtherHint")}
            </p>
            <p className="hidden text-small text-ink-3 [:disabled~&]:block" data-testid="makeup-none">
              {t("makeupNone")}
            </p>
          </>,
        ]}
      />
      <DaySheets batches={batches} batchId={batch} days={sheet.batch.days} date={date} today={today} locale={locale} />
    </>
  );
}

export default withWords("app/host/attendance/[batch]/[date]/page", MarkAttendancePage);
