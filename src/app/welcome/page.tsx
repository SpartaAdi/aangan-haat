import { getTranslations } from "next-intl/server";
import { OnboardingBar } from "@/components/aangan/onboarding/OnboardingBar";
import { Toran } from "@/components/aangan/Toran";
import { WelcomeCards } from "./WelcomeCards";

export const metadata = { title: "Welcome" };

/** Welcome (S-01): 3 swipeable cards on one screen, Get started + Skip (DESIGN.md §5.1). */
export default async function WelcomePage() {
  const t = await getTranslations("welcome");
  return (
    <>
      <OnboardingBar />
      <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-lg flex-col pb-safe">
        <Toran className="h-10 w-full" />
        <WelcomeCards
          cards={[
            { title: t("card1Title"), body: t("card1Body"), tone: "learn" },
            { title: t("card2Title"), body: t("card2Body"), tone: "food" },
            { title: t("card3Title"), body: t("card3Body"), tone: "services" },
          ]}
          cta={t("cta")}
          skip={t("skipLink")}
          signIn={t("signIn")}
          dotsLabel={t("dotsLabel")}
          cardLabel={t.raw("cardLabel") as string}
        />
      </main>
    </>
  );
}
