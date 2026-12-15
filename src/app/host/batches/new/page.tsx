import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToBatches } from "../BackToBatches";
import { BatchForm } from "../BatchForm";
import { batchStyles } from "../styles";
import { loadFeatures } from "@/lib/host/features";

export const metadata = { title: "New batch" };

export default async function NewBatchPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/batches/new");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") redirect("/host");
  const [t, { styles, fallback }, features] = await Promise.all([getTranslations("roster"), batchStyles(page), loadFeatures()]);
  return (
    <>
      <TopBar title={t("newTitle")} start={<BackToBatches />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="font-display text-h1 text-ink">{t("newTitle")}</h1>
        <p className="text-body text-ink-2">{t("intro")}</p>
        <BatchForm id={null} initial={null} styles={styles} fallbackStyle={fallback} feeTypes={features.fee_types} />
      </main>
    </>
  );
}
