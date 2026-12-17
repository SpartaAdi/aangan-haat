import { Lightbulb } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TipCard } from "@/components/aangan/TipCard";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadTips } from "@/lib/insights/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToPage } from "../BackToPage";

export const metadata = { title: "Tips for your page" };
export const dynamic = "force-dynamic";

/** S13a Part 5 · every published growth tip (Q5: drafted by Aangan, published by an admin). */
export default async function TipsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/tips");
  const supabase = await createSupabaseServer();
  const locale = (await getLocale()) as Locale;
  const [t, tips] = await Promise.all([getTranslations("insights"), loadTips(supabase, locale)]);
  return (
    <>
      <TopBar title={t("tipsTitle")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="break-words font-display text-h1 text-ink">{t("tipsTitle")}</h1>
        <p className="text-body text-ink-2">{t("tipsIntro")}</p>
        {tips.length === 0 ? (
          <EmptyState icon={<Lightbulb />} title={t("tipsEmpty")} />
        ) : (
          <ul className="space-y-3" data-testid="tips-list">
            {tips.map((x) => (
              <li key={x.slug}>
                <TipCard title={x.title} body={x.body} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
