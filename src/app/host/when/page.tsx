import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToPage } from "../BackToPage";
import { WhenForm } from "./WhenForm";

export const metadata = { title: "When" };

/**
 * "When" (S4, Aditya round 2): tap an example, or pick days (Mon–Sun) + a time, or "By appointment" /
 * "Message me to fix a time", plus an optional note. A live preview shows the line neighbours read.
 * Real batches with seats and fees come in S5.
 */
async function WhenPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/when");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  const t = await getTranslations("when");
  return (
    <>
      <TopBar main title={t("title")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <p className="text-body text-ink-2">{t("intro")}</p>
        <WhenForm type={page.type} initial={page.timings} />
      </main>
    </>
  );
}

export default withWords("app/host/when/page", WhenPage);
