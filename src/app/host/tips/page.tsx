import { withWords } from "@/i18n/words";
import { Lightbulb } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { EmptyState } from "@/components/aangan/EmptyState";
import { IdeasCard } from "@/components/aangan/IdeasCard";
import { TipCard } from "@/components/aangan/TipCard";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadTips } from "@/lib/insights/load";
import { createSupabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Learn for hosts" };
export const dynamic = "force-dynamic";

/** S13a Part 5 · every published growth tip (Q5: drafted by Aangan, published by an admin). */
async function TipsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/tips");
  const supabase = await createSupabaseServer();
  const locale = (await getLocale()) as Locale;
  const [t, tm, tc, tips] = await Promise.all([getTranslations("insights"), getTranslations("hostMore"), getTranslations("common"), loadTips(supabase, locale)]);
  return (
    <>
      <TopBar main title={tm("learnRow")} start={<BackLink href="/host/more" label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <p className="text-body text-ink-2">{t("tipsIntro")}</p>
        {tips.length === 0 ? (
          <EmptyState icon={<Lightbulb />} title={t("tipsEmpty")} cta={{ label: t("tipsEmptyCta"), href: "/host" }} />
        ) : (
          <ul className="space-y-3" data-testid="tips-list">
            {tips.map((x) => (
              <li key={x.slug}>
                <TipCard title={x.title} body={x.body} />
              </li>
            ))}
          </ul>
        )}
        <IdeasCard host />
      </main>
    </>
  );
}

export default withWords("app/host/tips/page", TipsPage);
