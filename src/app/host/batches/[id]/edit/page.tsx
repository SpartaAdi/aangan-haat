import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { loadBatch } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToBatches } from "../../BackToBatches";
import { BatchForm } from "../../BatchForm";
import { batchStyles } from "../../styles";

export const metadata = { title: "Edit batch" };

export default async function EditBatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/batches/${encodeURIComponent(id)}/edit`);
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") redirect("/host");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const batch = await loadBatch(supabase, page.id, id);
  if (!batch || !batch.active) notFound();
  const [t, { styles, fallback }] = await Promise.all([getTranslations("roster"), batchStyles(page)]);
  return (
    <>
      <TopBar title={t("editTitle")} start={<BackToBatches href={`/host/batches/${batch.id}`} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="font-display text-h1 text-ink">{t("editTitle")}</h1>
        <BatchForm
          id={batch.id}
          initial={{ name: batch.name, days: batch.days, start: batch.start_time, end: batch.end_time, age_band: batch.age_band, capacity: batch.capacity, fee: batch.fee_amount, cycle: batch.fee_cycle }}
          initialDayTimes={batch.day_times}
          initialFeeByDays={batch.fee_by_days}
          styles={styles}
          fallbackStyle={fallback}
        />
      </main>
    </>
  );
}
