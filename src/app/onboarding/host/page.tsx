import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { LangToggle } from "@/components/aangan/LangToggle";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadFeatures } from "@/lib/host/features";
import { loadIdea } from "@/lib/ideas/load";
import { isCategory } from "@/lib/onboarding/catalog";
import { flatAsked } from "@/lib/onboarding/road";
import { firstOf } from "@/lib/onboarding/save";
import { HostJourney, type HostPrefill } from "./HostJourney";

export const metadata = { title: "I run something from home" };

/** R4a · Becoming a host, screens 1 to 5: build first, sign in to save (PLAN.md part 8). The rest is at /onboarding/setup. */
async function HostJourneyPage({ searchParams }: { searchParams: Promise<{ new?: string; idea?: string; s?: string }> }) {
  const { new: fresh, idea: ideaSlug, s } = await searchParams;
  const account = await accountOrGuest().catch(() => null);
  // S9 Part B "Host this": a new draft with the idea's type, category and title filled in (nothing is published).
  const [idea, features, flat, t] = await Promise.all([
    fresh === "1" && ideaSlug ? loadIdea(ideaSlug) : null,
    account ? loadFeatures() : null,
    account ? flatAsked(account) : true,
    getTranslations("common"),
  ]);
  const prefill: HostPrefill | undefined =
    idea && isCategory(idea.type, idea.category)
      ? // S13g2: "Other" asks for its own words on screen 2, so the idea's title goes there too (the host can change it).
        { type: idea.type, category: idea.category, categoryOther: idea.category === "other" ? idea.title.slice(0, 40).trim() : "", name: idea.title.slice(0, 60) }
      : undefined;
  // S10c: a signed-in host with a confirmed flat puts an "at home" page in their own tower only.
  const homeTower = account?.profile.flat_status === "verified" ? (account.profile.tower?.code ?? undefined) : undefined;
  return (
    <HostJourney road={{ guest: !account, flat }} start={Number(s) || 0} events={!!features?.has.events} fresh={fresh === "1"} prefill={prefill} homeTower={homeTower} accountTower={account?.profile.tower?.code ?? null} first={firstOf(account)}>
      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        <Link href="/" className="pressable inline-flex min-h-11 items-center rounded-pill px-3 text-body font-semibold text-brand">
          {t("skip")}
        </Link>
        <LangToggle />
      </div>
    </HostJourney>
  );
}

export default withWords("app/onboarding/host/page", HostJourneyPage);
