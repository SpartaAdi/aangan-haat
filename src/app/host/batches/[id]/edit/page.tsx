import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { loadBatch } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToBatches } from "../../BackToBatches";
import { BatchForm } from "../../BatchForm";
import { loadFeatures } from "@/lib/host/features";
import { batchStyles } from "../../styles";

export const metadata = { title: "Edit batch" };

export default async function EditBatchPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ day?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  // S9c V-9: from Today's "Add a class today": tick this weekday (1 = Mon … 7 = Sun). The host still taps Save.
  const addDay = /^[1-7]$/.test(sp.day ?? "") ? Number(sp.day) : null;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/batches/${encodeURIComponent(id)}/edit`);
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") redirect("/host");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const batch = await loadBatch(supabase, page.id, id);
  if (!batch || !batch.active) notFound();
  const [t, tw, { styles, fallback }, features] = await Promise.all([getTranslations("roster"), getTranslations("when"), batchStyles(page), loadFeatures()]);
  const adding = addDay !== null && !batch.days.includes(addDay);
  return (
    <>
      <TopBar title={t("editTitle")} start={<BackToBatches href={`/host/batches/${batch.id}`} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="font-display text-h1 text-ink">{t("editTitle")}</h1>
        {adding && (
          <p className="rounded-card bg-brand-tint px-4 py-3 text-body text-ink" data-testid="day-added">
            {t("dayAdded", { day: tw(`d${addDay}` as "d1") })}
          </p>
        )}
        <BatchForm
          feeTypes={features.fee_types}
          addDay={adding ? addDay : null}
          id={batch.id}
          initial={{ name: batch.name, days: batch.days, start: batch.start_time, end: batch.end_time, age_band: batch.age_band, age_band_to: batch.age_band_to, capacity: batch.capacity, fee: batch.fee_amount, cycle: batch.fee_cycle }}
          initialDayTimes={batch.day_times}
          initialFeeByDays={batch.fee_by_days}
          styles={styles}
          fallbackStyle={fallback}
        />
      </main>
    </>
  );
}
