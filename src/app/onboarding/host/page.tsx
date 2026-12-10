import { OnboardingBar } from "@/components/aangan/onboarding/OnboardingBar";
import { HostJourney } from "./HostJourney";

export const metadata = { title: "I run something from home" };

/** Host journey (S-04 → S-05): build first, sign in to save (DESIGN.md §5.4). */
export default async function HostJourneyPage({ searchParams }: { searchParams: Promise<{ s?: string; both?: string; new?: string }> }) {
  const { s, both, new: fresh } = await searchParams;
  const isBoth = both === "1";
  const max = isBoth ? 5 : 4;
  const step = Math.min(max, Math.max(1, Number(s) || 1));
  const q = (n: number) => `/onboarding/host?s=${n}${isBoth ? "&both=1" : ""}`;
  return (
    <>
      <OnboardingBar backHref={step === 1 ? "/onboarding" : q(step - 1)} />
      <HostJourney step={step} both={isBoth} fresh={fresh === "1" && step === 1} />
    </>
  );
}
