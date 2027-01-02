import { withWords } from "@/i18n/words";
import { CalendarDays } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { dayDate, weekdayName } from "@/lib/attendance/format";
import { loadSheet } from "@/lib/attendance/load";
import { indiaToday, weekday } from "@/lib/attendance/rules";
import { loadSlots, loadSlotSheet, nthKey } from "@/lib/attendance/slots";
import { accountOrGuest } from "@/lib/auth/guard";
import { timeRange } from "@/lib/host/timings";
import { timeOnDate, type DayTimes, type TimesBefore } from "@/lib/roster/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { saveSlotMarks } from "../../../../actions";
import { DayClasses, type DayClass } from "../../../../DayClasses";
import { BatchBar, DaySheets, OtherDay } from "../../DaySheets";
import { MarkSheet } from "../../MarkSheet";

export const metadata = { title: "Mark attendance" };
export const dynamic = "force-dynamic";

/**
 * S13c · Mark attendance for a second class (or a class for chosen students): the same screen with its own address and
 * its own save (bound to this class here, on the server), so nothing done here can reach the normal class's marks.
 * The date and batch pickers go to the normal class of the day picked, as before.
 */
async function MarkSlotPage({ params }: { params: Promise<{ batch: string; date: string; slot: string }> }) {
  const { batch, date, slot } = await params;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/attendance`);
  if (![batch, slot].every((x) => /^[0-9a-f-]{36}$/i.test(x))) notFound();
  const today = indiaToday();
  const supabase = await createSupabaseServer();
  const sheet = await loadSlotSheet(supabase, slot);
  if (!sheet || sheet.batch.id !== batch || sheet.date !== date) notFound();
  const own = await supabase.from("batch").select("business_id").eq("id", batch).maybeSingle();
  const businessId = (own.data as { business_id: string } | null)?.business_id;
  if (!businessId) notFound();
  const [normal, slots, batchesRes, t, ts, locale] = await Promise.all([
    loadSheet(supabase, batch, date),
    loadSlots(supabase, batch, date, date),
    supabase.from("batch").select("id, name, days, start_time, end_time, day_times, times_before").eq("business_id", businessId).eq("active", true).order("start_time").order("name"),
    getTranslations("attendance"),
    getTranslations("slot"),
    getLocale() as Promise<Locale>,
  ]);
  const batches = ((batchesRes.data ?? []) as { id: string; name: string; days: number[]; start_time: string; end_time: string; day_times: DayTimes | null; times_before: TimesBefore | null }[]).map((b) => ({
    id: b.id,
    name: b.name,
    when: timeRange(...timeOnDate(date, b)),
    days: b.days,
  }));
  const normalOn = !!normal && !normal.cancelled && (normal.extra === true || normal.batch.days.includes(weekday(date)));
  const day: DayClass[] = [
    ...(normalOn ? [{ href: `/host/attendance/${batch}/${date}`, label: ts("line", { nth: ts("usual"), time: timeRange(normal.batch.start, normal.batch.end) }) }] : []),
    ...slots
      .map((s, i) => ({ id: s.id, href: `/host/attendance/${batch}/${date}/class/${s.id}`, label: ts("line", { nth: ts(nthKey(i + 1 + (normalOn ? 1 : 0))), time: timeRange(s.start_time, s.end_time) }) }))
      .filter((s) => s.id !== slot),
  ];
  const base = `/host/attendance/${batch}/${date}/class/${slot}`;

  return (
    <>
      <BatchBar name={sheet.batch.name} several={batches.length > 1} />
      <p className="mx-auto flex max-w-lg flex-wrap gap-2 px-4 pt-2" data-testid="att-slot">
        <span className="inline-flex rounded-chip bg-brand-tint px-2.5 py-1 text-small font-semibold text-brand">{ts(nthKey(sheet.n))}</span>
        {sheet.picked && <span className="inline-flex rounded-chip bg-chip-neutral px-2.5 py-1 text-small font-semibold text-ink-2">{ts("picked")}</span>}
      </p>
      <DayClasses items={day} />
      <MarkSheet
        key={slot}
        batch={{ id: sheet.batch.id, name: sheet.batch.name, when: timeRange(sheet.batch.start, sheet.batch.end) }}
        date={date}
        today={today}
        dateText={date === today ? `${t("today")} · ${dayDate(date, locale)}` : dayDate(date, locale)}
        dayName={weekdayName(date, locale)}
        onBatchDay
        dayShort={dayDate(date, locale)}
        rows={sheet.rows}
        others={[]}
        capacity={sheet.batch.capacity}
        otherDay={<OtherDay dateText={dayDate(date, locale)} />}
        save={saveSlotMarks.bind(null, slot)}
        base={base}
        emptyIcon={<CalendarDays />}
      />
      <DaySheets batches={batches} batchId={batch} days={sheet.batch.days} date={date} today={today} locale={locale} />
    </>
  );
}

export default withWords("app/host/attendance/[batch]/[date]/class/[slot]/page", MarkSlotPage);
