import { OnboardingBar } from "@/components/aangan/onboarding/OnboardingBar";
import { ResidentJourney } from "./ResidentJourney";

export const metadata = { title: "Find for my family" };

/** Resident journey (S-03): tower → interests → kids' ages. All skippable, no sign-in (DESIGN.md §5.3). */
export default async function ResidentJourneyPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const step = Math.min(3, Math.max(1, Number(s) || 1));
  return (
    <>
      <OnboardingBar backHref={step === 1 ? "/onboarding" : `/onboarding/resident?s=${step - 1}`} />
      <ResidentJourney step={step} />
    </>
  );
}
