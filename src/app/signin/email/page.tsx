import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { SetupSignIn } from "@/components/aangan/onboarding/SetupSignIn";
import { WhatFor } from "@/components/aangan/signin/WhatFor";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { currentStep, loadAccount } from "@/lib/auth/account";
import { STEP_PATH, safeNext } from "@/lib/auth/flow";
import { trialRoad, trialWay } from "@/lib/trials/road";
import { EmailFlow } from "./EmailFlow";

export const metadata = { title: "Email" };

async function EmailSignIn({ searchParams }: { searchParams: Promise<{ as?: string; next?: string }> }) {
  const sp = await searchParams;
  const account = await loadAccount().catch(() => null);
  const road = trialRoad(sp.next);
  if (account) redirect(road ? trialWay(road.page, road.waits ? "send" : "1", true) : STEP_PATH[await currentStep(account)]);
  const t = await getTranslations("code");
  const as = sp.as === "host" ? "host" : "resident";
  const next = safeNext(sp.next);
  return (
    <>
      <SignInBar backHref={`/signin?${new URLSearchParams({ as, next })}`} />
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        <SetupSignIn next={next} />
        <WhatFor next={next} />
        <h1 className="mt-4 font-display text-h1 text-ink">{t("emailTitle")}</h1>
        <EmailFlow as={as} next={next} />
      </main>
    </>
  );
}

export default withWords("app/signin/email/page", EmailSignIn);
