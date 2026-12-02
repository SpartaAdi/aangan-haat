import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { WHEN_MAX } from "@/lib/host/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToPage } from "../BackToPage";
import { TextForm } from "../TextForm";

export const metadata = { title: "When" };

/** "When" line (S4): one line, examples to tap. Batches with real times arrive in S5. */
export default async function WhenPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/when");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  const t = await getTranslations("when");
  return (
    <>
      <TopBar title={t("title")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="font-display text-h1 text-ink">{t("title")}</h1>
        <p className="text-body text-ink-2">{t("intro")}</p>
        <TextForm kind="when" initial={page.timings_note ?? ""} suggestions={(["s1", "s2", "s3", "s4"] as const).map((k) => t(`examples.${k}`))} min={1} max={WHEN_MAX} />
      </main>
    </>
  );
}
