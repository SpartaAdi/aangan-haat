import { OnboardingBar } from "@/components/aangan/onboarding/OnboardingBar";
import { HostJourney, type HostPrefill } from "./HostJourney";
import { loadIdea } from "@/lib/ideas/load";
import { isCategory } from "@/lib/onboarding/catalog";
import { accountOrGuest } from "@/lib/auth/guard";

export const metadata = { title: "I run something from home" };

/** Host journey (S-04 → S-05): build first, sign in to save (DESIGN.md §5.4). */
export default async function HostJourneyPage({ searchParams }: { searchParams: Promise<{ s?: string; both?: string; new?: string; idea?: string }> }) {
  const { s, both, new: fresh, idea: ideaSlug } = await searchParams;
  // S9 Part B "Host this": a new draft with the idea's type, category and title filled in (nothing is published).
  const idea = fresh === "1" && ideaSlug ? await loadIdea(ideaSlug) : null;
  const prefill: HostPrefill | undefined =
    idea && isCategory(idea.type, idea.category)
      ? // S13g2: "Other" asks for its own words on step 2, so the idea's title goes there too (she can change it).
        { type: idea.type, category: idea.category, categoryOther: idea.category === "other" ? idea.title.slice(0, 40).trim() : "", name: idea.title.slice(0, 60) }
      : undefined;
  // S10c: a signed-in host with a confirmed flat puts an "at home" page in her own tower only.
  const account = await accountOrGuest().catch(() => null);
  const homeTower = account?.profile.flat_status === "verified" ? (account.profile.tower?.code ?? undefined) : undefined;
  const isBoth = both === "1";
  const max = isBoth ? 5 : 4;
  const step = Math.min(max, Math.max(1, Number(s) || 1));
  const q = (n: number) => `/onboarding/host?s=${n}${isBoth ? "&both=1" : ""}`;
  return (
    <>
      <OnboardingBar backHref={step === 1 ? "/" : q(step - 1)} />
      <HostJourney step={step} both={isBoth} fresh={fresh === "1" && (step === 1 || !!prefill)} prefill={prefill} homeTower={homeTower} accountTower={account?.profile.tower?.code ?? null} />
    </>
  );
}
