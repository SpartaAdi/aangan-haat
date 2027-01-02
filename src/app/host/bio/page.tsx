import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { BIO_MAX, BIO_MIN } from "@/lib/host/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToPage } from "../BackToPage";
import { TextForm } from "../TextForm";

export const metadata = { title: "About you" };

/** About you (S4): templates to tap, then her own words. 20–500 characters. */
async function BioPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/bio");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  const [t, tc] = await Promise.all([getTranslations("bio"), getTranslations("hostCategories")]);
  const category = page.category === "other" ? (page.category_other ?? "") : tc(page.category as never);
  const templates = (["s1", "s2", "s3", "s4"] as const).map((k) => t(`templates.${page.type}.${k}`, { category: category.toLowerCase() }));
  return (
    <>
      <TopBar main title={t("title")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <p className="text-body text-ink-2">{t("intro")}</p>
        {/* Before the box, not after Save: she reads it before she types (S7b audit). */}
        <p className="text-small text-ink-3">{t("privacy")}</p>
        <TextForm initial={page.bio ?? ""} suggestions={templates} min={BIO_MIN} max={BIO_MAX} />
      </main>
    </>
  );
}

export default withWords("app/host/bio/page", BioPage);
