import { withWords } from "@/i18n/words";
import { ChevronRight, Lightbulb } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { BackLink } from "@/components/aangan/BackLink";
import { CategoryIcon, categoryClasses } from "@/components/aangan/CategoryIcon";
import { AskingTerms } from "@/components/aangan/discover/AskingTerms";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { loadDemandTerms } from "@/lib/discovery/load";
import { loadIdeas, type IdeaListItem } from "@/lib/ideas/load";
import { TYPE_TO_CARD_CATEGORY } from "@/lib/onboarding/catalog";
import { cn } from "@/lib/utils";

export const metadata = { title: "Ideas and kits" };

/**
 * S9 Part B · "Start something": business ideas and playdate/event kits. Published items only (an admin publishes
 * them in /admin/ideas). Server-rendered, no client JS of its own. No earnings, prices or promises, ever. Demand (S13f):
 * real counts only, from 2 or more people; a tower only from 3 people in it, and only for signed-in people.
 */
async function IdeasPage() {
  const [t, tc, td, items, asking] = await Promise.all([getTranslations("ideas"), getTranslations("common"), getTranslations("discover"), loadIdeas(), loadDemandTerms()]);
  const ideas = items.filter((x) => x.kind === "idea");
  const kits = items.filter((x) => x.kind === "kit");
  const asked = asking.length > 0 && (
    <section aria-labelledby="asked-h" className="space-y-3" data-testid="ideas-asking">
      <h2 id="asked-h" className="font-display text-h2 text-ink">{td("askingTitle")}</h2>
      <AskingTerms asking={asking} />
    </section>
  );
  const list = (rows: IdeaListItem[], testId: string) => (
    <ul className="divide-y divide-line rounded-card border border-line bg-surface px-4" data-testid={testId}>
      {rows.map((x) => (
        <li key={x.slug}>
          <Link href={`/ideas/${x.slug}`} className="pressable flex min-h-14 items-center gap-3 py-3" data-testid="idea-item">
            {/* V2a: the idea's type as its category icon on that category's tint (no new words). */}
            <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-pill", categoryClasses[TYPE_TO_CARD_CATEGORY[x.type]].tint, categoryClasses[TYPE_TO_CARD_CATEGORY[x.type]].ink)}>
              <CategoryIcon category={TYPE_TO_CARD_CATEGORY[x.type]} className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block break-words text-body font-semibold text-ink">{x.title}</span>
              <span className="mt-0.5 block break-words text-small text-ink-2">{x.summary}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <TopBar title={t("title")} start={<BackLink href="/profile" label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-6 px-4 pt-2 pb-32">
        <p className="text-body text-ink-2">{t("intro")}</p>
        {items.length === 0 ? (
          <>
            <EmptyState icon={<Lightbulb />} title={t("emptyTitle")} tips={[t("emptyTip1"), t("emptyTip2")]} cta={{ label: t("emptyCta"), href: "/onboarding/host?new=1" }} />
            {asked}
          </>
        ) : (
          <>
            {ideas.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-h2 text-ink">{t("ideasTitle")}</h2>
                {list(ideas, "ideas-list")}
              </section>
            )}
            {asked}
            {kits.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-h2 text-ink">{t("kitsTitle")}</h2>
                {list(kits, "kits-list")}
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}

export default withWords("app/(resident)/ideas/page", IdeasPage);
