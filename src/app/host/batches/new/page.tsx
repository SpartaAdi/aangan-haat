import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPageOf } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToBatches } from "../BackToBatches";
import { BatchForm } from "../BatchForm";
import { batchStyles } from "../styles";
import { loadFeatures, usedTool } from "@/lib/host/features";

export const metadata = { title: "New batch" };

async function NewBatchPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/batches/new");
  const supabase = await createSupabaseServer();
  const page = await loadMyPageOf(supabase, ["class"]);
  if (!page) redirect("/host");
  const [t, { styles, fallback }, features] = await Promise.all([getTranslations("roster"), batchStyles(page), loadFeatures()]);
  // Shown now: "New" stands beside it this once.
  if (features.tools.fee_types?.fresh) await usedTool("fee_types");
  return (
    <>
      <TopBar main title={t("newTitle")} start={<BackToBatches />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <p className="text-body text-ink-2">{t("intro")}</p>
        <BatchForm id={null} initial={null} styles={styles} fallbackStyle={fallback} feeTypes={features.on.fee_types} feeOffer={features.tools.fee_types?.ask} feeNew={features.tools.fee_types?.fresh} />
      </main>
    </>
  );
}

export default withWords("app/host/batches/new/page", NewBatchPage);
