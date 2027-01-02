import { withWords } from "@/i18n/words";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadPageOfBatch } from "@/lib/host/load";
import { newTimesFrom } from "@/lib/roster/format";
import { loadBatch } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToBatches } from "../../BackToBatches";
import { BatchForm } from "../../BatchForm";
import { loadFeatures, usedTool } from "@/lib/host/features";
import { batchStyles } from "../../styles";

export const metadata = { title: "Edit batch" };

async function EditBatchPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ day?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  // S9c V-9: from Today's "Add a class today": tick this weekday (1 = Mon … 7 = Sun). The host still taps Save.
  const addDay = /^[1-7]$/.test(sp.day ?? "") ? Number(sp.day) : null;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/batches/${encodeURIComponent(id)}/edit`);
  const supabase = await createSupabaseServer();
  const page = await loadPageOfBatch(supabase, id);
  if (!page) redirect("/host");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const batch = await loadBatch(supabase, page.id, id);
  if (!batch || !batch.active) notFound();
  const [t, tw, tc, { styles, fallback }, features] = await Promise.all([getTranslations("roster"), getTranslations("when"), getTranslations("classTime"), batchStyles(page), loadFeatures()]);
  // Shown now: "New" stands beside it this once.
  if (features.tools.fee_types?.fresh) await usedTool("fee_types");
  // R2b: a new weekly time that waits for its Monday.
  const from = newTimesFrom(batch, indiaToday());
  const adding = addDay !== null && !batch.days.includes(addDay);
  return (
    <>
      <TopBar main title={t("editTitle")} start={<BackToBatches href={`/host/batches/${batch.id}`} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        {adding && (
          <p className="rounded-card bg-brand-tint px-4 py-3 text-body text-ink" data-testid="day-added">
            {t("dayAdded", { day: tw(`d${addDay}` as "d1") })}
          </p>
        )}
        <BatchForm
          feeTypes={features.on.fee_types}
          feeOffer={features.tools.fee_types?.ask}
          feeNew={features.tools.fee_types?.fresh}
          addDay={adding ? addDay : null}
          id={batch.id}
          initial={{ name: batch.name, days: batch.days, start: batch.start_time, end: batch.end_time, age_band: batch.age_band, age_band_to: batch.age_band_to, capacity: batch.capacity, fee: batch.fee_amount, cycle: batch.fee_cycle }}
          initialDayTimes={batch.day_times}
          initialFeeByDays={batch.fee_by_days}
          styles={styles}
          fallbackStyle={fallback}
          timeNote={
            <p className="text-small text-ink-2" data-testid="time-now-note">
              {from && <b className="block font-semibold text-ink" data-testid="time-from">{tw("fromDay", { date: dayDate(from, (await getLocale()) as Locale) })}</b>}
              <b className="font-semibold text-ink">{tc("editNow")}</b>{" "}
              <Link href={`/host/batches/${batch.id}/time`} prefetch={false} className="font-semibold text-brand underline underline-offset-4">{tc("editWeek")}</Link>
            </p>
          }
        />
      </main>
    </>
  );
}

export default withWords("app/host/batches/[id]/edit/page", EditBatchPage);
