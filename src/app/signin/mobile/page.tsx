import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { AddPhoneFallback, RecaptchaNote, phoneScreen } from "@/components/aangan/signin/PhoneExtras";
import { SetupSignIn } from "@/components/aangan/onboarding/SetupSignIn";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { WhatFor } from "@/components/aangan/signin/WhatFor";
import { readIntent } from "@/lib/auth/account";
import { requireStep } from "@/lib/auth/guard";
import { trialRoad } from "@/lib/trials/road";
import { AddMobileFlow } from "./AddMobileFlow";

export const metadata = { title: "Mobile number" };

/** Google / email accounts add a mobile: hosts must (parents reach them on WhatsApp), residents may skip. */
async function AddMobilePage({ searchParams }: { searchParams: Promise<{ e2e?: string }> }) {
  const account = await requireStep("mobile");
  const intent = await readIntent();
  const t = await getTranslations("addMobile");
  const host = intent.as === "host";
  const screen = await phoneScreen((await searchParams).e2e);
  // R3a: a trial can't go out without a mobile, so the screen says why, asks for it plainly, and offers no "Skip".
  const trial = !host && trialRoad(intent.next) !== null;
  const why = trial ? (await getTranslations("trial"))("needMobileBody") : host ? t("bodyHost") : t("body");
  return (
    <>
      {/* F3 (A20): where "Skip for now" is the way out there is no Cancel. A host or a trial has no Skip, so Cancel stays
          (it deletes nothing here: this person has a name and has agreed). */}
      <SignInBar cancel={host || trial} />
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        <SetupSignIn next={intent.next} />
        {trial && <WhatFor next={intent.next} last user={account.session.userId} />}
        <h1 className="mt-4 font-display text-h1 text-ink">{host || trial ? t("titleHost") : t("title")}</h1>
        <p className="mt-1 text-body text-ink-2">{why}</p>
        <AddMobileFlow
          canSkip={!host && !trial}
          screen={{ provider: screen.provider, locale: screen.locale, testMode: screen.testMode }}
          sendFallback={<AddPhoneFallback />}
          sendNote={screen.provider === "firebase" ? <RecaptchaNote /> : undefined}
        />
      </main>
    </>
  );
}

export default withWords("app/signin/mobile/page", AddMobilePage);
