import { House, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ChoiceCard } from "@/components/aangan/ChoiceCard";
import { OnboardingBar } from "@/components/aangan/onboarding/OnboardingBar";

export const metadata = { title: "Get started" };

/** "What brings you here?" (S-02): two ChoiceCards + "I do both" link (DESIGN.md §5.2). */
export default async function RolePage() {
  const t = await getTranslations("role");
  const tc = await getTranslations("choice");
  return (
    <>
      <OnboardingBar backHref="/welcome" />
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        <h1 className="mt-4 font-display text-h1 text-ink">{t("title")}</h1>
        <div className="mt-6 space-y-3">
          <Link href="/onboarding/resident" className="pressable block rounded-card">
            <ChoiceCard asSpan icon={<Users />} title={tc("familyTitle")} example={tc("familyBody")} iconClassName="bg-cat-learn-tint text-cat-learn-ink" />
          </Link>
          <Link href="/onboarding/host" className="pressable block rounded-card">
            <ChoiceCard asSpan icon={<House />} title={tc("hostTitle")} example={tc("hostBody")} iconClassName="bg-cat-food-tint text-cat-food-ink" />
          </Link>
        </div>
        <p className="mt-6 text-center">
          <Link href="/onboarding/host?both=1" className="inline-flex min-h-11 items-center px-3 text-body font-semibold text-brand underline underline-offset-4">
            {t("both")}
          </Link>
        </p>
      </main>
    </>
  );
}
