import { getLocale, getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate, weekdayName } from "@/lib/attendance/format";
import { loadSheet } from "@/lib/attendance/load";
import { dateInWindow, indiaToday, weekday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { timeRange } from "@/lib/host/timings";
import { timeOnDay, type DayTimes } from "@/lib/roster/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToToday } from "../../BackToToday";
import { MarkSheet } from "./MarkSheet";

export const metadata = { title: "Mark attendance" };
export const dynamic = "force-dynamic";

/**
 * Mark attendance (S-10), a full screen. One batch, one date (today or up to 30 days back, India time). Lists the
 * students expected that day; every tap saves itself; Undo for 5 s after every change.
 */
export default async function MarkAttendancePage({ params }: { params: Promise<{ batch: string; date: string }> }) {
  const { batch, date } = await params;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/attendance`);
  if (!/^[0-9a-f-]{36}$/i.test(batch)) notFound();
  const today = indiaToday();
  if (!dateInWindow(date, today)) redirect(`/host/attendance/${batch}/${today}`);
  const supabase = await createSupabaseServer();
  // S6c: the batch may belong to any of this login's class pages (Today covers them all), so the batch list for
  // switching comes from the batch's own page. RLS shows only her own batches.
  const own = await supabase.from("batch").select("business_id").eq("id", batch).maybeSingle();
  const businessId = (own.data as { business_id: string } | null)?.business_id;
  if (!businessId) redirect("/host/attendance");
  const [sheet, batchesRes, t, locale] = await Promise.all([
    loadSheet(supabase, batch, date),
    supabase.from("batch").select("id, name, days, start_time, end_time, day_times").eq("business_id", businessId).eq("active", true).order("start_time").order("name"),
    getTranslations("attendance"),
    getLocale() as Promise<Locale>,
  ]);
  if (!sheet) notFound();
  const batches = ((batchesRes.data ?? []) as { id: string; name: string; days: number[]; start_time: string; end_time: string; day_times: DayTimes | null }[]).map((b) => ({
    id: b.id,
    name: b.name,
    // S6d: that weekday's time (a one-date change shows once the batch is opened).
    when: timeRange(...timeOnDay(weekday(date), b.start_time, b.end_time, b.day_times)),
    days: b.days,
  }));

  return (
    <>
      <TopBar title={t("title")} start={<BackToToday />} />
      <MarkSheet
        key={`${batch}/${date}`}
        batch={{ id: sheet.batch.id, name: sheet.batch.name, days: sheet.batch.days, when: sheet.batch.changed ? `${timeRange(sheet.batch.start, sheet.batch.end)} · ${t("timeChanged")}` : timeRange(sheet.batch.start, sheet.batch.end) }}
        date={date}
        today={today}
        dateText={date === today ? `${t("today")} · ${dayDate(date, locale)}` : dayDate(date, locale)}
        dayName={weekdayName(date, locale)}
        onBatchDay={sheet.batch.days.includes(weekday(date))}
        dayShort={dayDate(date, locale)}
        rows={sheet.rows}
        others={sheet.others}
        capacity={sheet.batch.capacity}
        batches={batches}
        locale={locale}
      />
    </>
  );
}
