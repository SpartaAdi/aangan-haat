import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadFeatures } from "@/lib/host/features";
import { loadMyPagesOnce } from "@/lib/host/load";
import { AdvancedCard } from "./AdvancedCard";

export const metadata = { title: "Extra tools" };
export const dynamic = "force-dynamic";

/**
 * S-IA build · More › More tools (plan B.3): one switch per tool group, each one line + one example. Today's 3 class
 * tools (profile_feature), unchanged in behaviour and storage. The 4 new groups appear here only once their segment
 * ships (TOOL_GROUPS_LIVE, Q1). No class page: nothing to switch on, so back to More (Q6).
 */
export default async function MoreToolsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/more/tools");
  const [pages, features, t, tc] = await Promise.all([loadMyPagesOnce(), loadFeatures(), getTranslations("hostMore"), getTranslations("common")]);
  if (!pages.some((p) => p.type === "class")) redirect("/host/more");
  return (
    <>
      <TopBar title={t("toolsTitle")} start={<BackLink href="/host/more" label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-3 px-4 pt-2 pb-12">
        <h1 className="break-words font-display text-h1 text-ink">{t("toolsTitle")}</h1>
        <p className="text-body text-ink-2">{t("toolsIntro")}</p>
        <AdvancedCard initial={{ discounts: features.discounts, fee_types: features.fee_types, poster: features.poster, scheduling: features.tools.scheduling, levels_badges: features.tools.levels_badges, families_campaigns: features.tools.families_campaigns, events: features.tools.events }} levels={features.levelsAvailable} families={features.familiesAvailable} events={features.eventsAvailable} />
      </main>
    </>
  );
}
