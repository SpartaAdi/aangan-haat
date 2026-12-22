import { getLocale, getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { loadSlots } from "@/lib/attendance/slots";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { timeRange } from "@/lib/host/timings";
import { loadBatch } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToBatches } from "../../BackToBatches";
import { TimeChange } from "./TimeChange";

export const metadata = { title: "Change time or cancel one day" };
export const dynamic = "force-dynamic";

/**
 * S6d: one class at a different time on one date only (today … +60 days). S8: ?cancel=1 → no class that date.
 * Parents see both on their class screen; saving goes to Message step 2 (in the app + per-parent WhatsApp).
 */
export default async function TimeChangePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cancel?: string; from?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const mode = sp.cancel === "1" ? "cancel" : "time";
  // S10c: where ← goes. Only known origins (never a free URL): Message, else the batch as before.
  const back = sp.from === "message" ? "/host/message" : `/host/batches/${encodeURIComponent(id)}`;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/batches/${encodeURIComponent(id)}/time`);
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") redirect("/host");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const batch = await loadBatch(supabase, page.id, id);
  if (!batch || !batch.active) notFound();
  const today = indiaToday();
  const [t, locale, changesRes, cancelsRes, extrasRes, slots, ts] = await Promise.all([
    getTranslations("classTime"),
    getLocale() as Promise<Locale>,
    supabase.from("batch_time_change").select("session_date, start_time, end_time").eq("batch_id", batch.id).gte("session_date", today).order("session_date"),
    supabase.from("batch_cancel").select("session_date").eq("batch_id", batch.id).gte("session_date", today).order("session_date"),
    // S10b: extra classes (one date each) can be cancelled here too; that removes them.
    supabase.from("batch_extra_session").select("id, session_date, start_time, end_time").eq("batch_id", batch.id).gte("session_date", today).order("session_date"),
    // S13c: second classes, removed from the same list.
    loadSlots(supabase, batch.id, today, addDays(today, 60)),
    getTranslations("slot"),
  ]);
  const extras = (extrasRes.data ?? []) as { id: string; session_date: string; start_time: string; end_time: string }[];
  const changes = [
    ...((changesRes.data ?? []) as { session_date: string; start_time: string; end_time: string }[]).map((c) => ({
      date: c.session_date,
      dateText: dayDate(c.session_date, locale),
      time: timeRange(c.start_time, c.end_time),
    })),
    ...((cancelsRes.data ?? []) as { session_date: string }[]).map((c) => ({ date: c.session_date, dateText: dayDate(c.session_date, locale), time: "", cancelled: true })),
    ...extras.map((x) => ({ date: x.session_date, dateText: dayDate(x.session_date, locale), time: `${t("extraWord")} · ${timeRange(x.start_time, x.end_time)}`, extra: x.id })),
    ...slots.map((s) => ({ date: s.session_date, dateText: dayDate(s.session_date, locale), time: `${s.picked_only ? ts("picked") : t("extraWord")} · ${timeRange(s.start_time, s.end_time)}`, slot: s.id })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <>
      <TopBar title={mode === "cancel" ? t("cancelTitle") : t("title")} start={<BackToBatches href={back} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <header>
          <h1 className="break-words font-display text-h2 text-ink">{batch.name}</h1>
          <p className="mt-1 text-small text-ink-3">{mode === "cancel" ? t("cancelIntro") : t("intro")}</p>
        </header>
        <TimeChange
          batch={{ id: batch.id, name: batch.name, days: batch.days, start: batch.start_time, end: batch.end_time, dayTimes: batch.day_times }}
          today={today}
          last={addDays(today, 60)}
          changes={changes}
          extraDates={extras.map((x) => x.session_date)}
          mode={mode}
          locale={locale}
        />
      </main>
    </>
  );
}
