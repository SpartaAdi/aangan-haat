import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { PhoneTokenFlow } from "@/components/aangan/signin/PhoneTokenFlow";
import { RecaptchaNote, SignInFallback, phoneScreen } from "@/components/aangan/signin/PhoneExtras";
import { WhatFor } from "@/components/aangan/signin/WhatFor";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { currentStep, loadAccount } from "@/lib/auth/account";
import { STEP_PATH, safeNext } from "@/lib/auth/flow";

export const metadata = { title: "Mobile number" };

export default async function PhoneSignIn({ searchParams }: { searchParams: Promise<{ as?: string; next?: string; e2e?: string }> }) {
  const sp = await searchParams;
  const account = await loadAccount().catch(() => null);
  if (account) redirect(STEP_PATH[await currentStep(account)]);
  const t = await getTranslations("code");
  const as = sp.as === "host" ? "host" : "resident";
  const next = safeNext(sp.next);
  const q = new URLSearchParams({ as, next }).toString();
  const screen = await phoneScreen(sp.e2e);
  return (
    <>
      <SignInBar backHref={`/signin?${q}`} />
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        <WhatFor next={next} />
        <h1 className="mt-4 font-display text-h1 text-ink">{t("phoneTitle")}</h1>
        <PhoneTokenFlow
            purpose="sign_in"
            provider={screen.provider}
            locale={screen.locale}
            testMode={screen.testMode}
            as={as}
            next={next}
            sendFallback={<SignInFallback q={q} />}
            sendNote={screen.provider === "firebase" ? <RecaptchaNote /> : undefined}
          />
      </main>
    </>
  );
}
