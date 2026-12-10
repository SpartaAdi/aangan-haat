import { getLocale, getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { timeRange } from "@/lib/host/timings";
import { loadBatch } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToBatches } from "../../BackToBatches";
import { TimeChange } from "./TimeChange";

export const metadata = { title: "Change time for one day" };
export const dynamic = "force-dynamic";

/**
 * S6d: one class at a different time on one date only (today … +60 days). Parents see it on their class screen;
 * the host gets a ready "Tell parents" message (Copy + WhatsApp) for the class group — no names, no numbers.
 */
export default async function TimeChangePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/batches/${encodeURIComponent(id)}/time`);
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") redirect("/host");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const batch = await loadBatch(supabase, page.id, id);
  if (!batch || !batch.active) notFound();
  const today = indiaToday();
  const [t, locale, changesRes] = await Promise.all([
    getTranslations("classTime"),
    getLocale() as Promise<Locale>,
    supabase.from("batch_time_change").select("session_date, start_time, end_time").eq("batch_id", batch.id).gte("session_date", today).order("session_date"),
  ]);
  const changes = ((changesRes.data ?? []) as { session_date: string; start_time: string; end_time: string }[]).map((c) => ({
    date: c.session_date,
    dateText: dayDate(c.session_date, locale),
    time: timeRange(c.start_time, c.end_time),
  }));

  return (
    <>
      <TopBar title={t("title")} start={<BackToBatches href={`/host/batches/${batch.id}`} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <header>
          <h1 className="break-words font-display text-h2 text-ink">{batch.name}</h1>
          <p className="mt-1 text-small text-ink-3">{t("intro")}</p>
        </header>
        <TimeChange
          batch={{ id: batch.id, name: batch.name, days: batch.days, start: batch.start_time, end: batch.end_time, dayTimes: batch.day_times }}
          page={page.name}
          today={today}
          last={addDays(today, 60)}
          changes={changes}
          locale={locale}
        />
      </main>
    </>
  );
}
