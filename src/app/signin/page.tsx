import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { HindiOffer } from "@/components/aangan/HindiOffer";
import { PasskeySignInLazy as PasskeySignIn } from "@/components/aangan/PasskeyLazy";
import { EmailButton, GoogleButton, RecaptchaNote, SignInFallback, phoneScreen } from "@/components/aangan/signin/PhoneExtras";
import { PhoneTokenFlow } from "@/components/aangan/signin/PhoneTokenFlow";
import { SetupSignIn } from "@/components/aangan/onboarding/SetupSignIn";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { WhatFor } from "@/components/aangan/signin/WhatFor";
import { currentStep, loadAccount } from "@/lib/auth/account";
import { STEP_PATH, safeNext } from "@/lib/auth/flow";
import { hasGoogleHint } from "@/lib/auth/google-hint";
import { passkeySignInOffered } from "@/lib/auth/passkey";
import { trialRoad, trialWay } from "@/lib/trials/road";
import { hasPasskeyHint } from "@/lib/auth/passkey-server";

export const metadata = { title: "Sign in" };

/** "or" between two ways in. */
/** `peer-empty`: under a group that turned out empty (Face ID was used here, but this phone can't do it now) there is no "or". */
function Or({ children }: { children: ReactNode }) {
  return (
    <p className="my-5 flex items-center gap-3 text-small text-ink-3 peer-empty:hidden before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
      {children}
    </p>
  );
}

/**
 * Sign-in (DESIGN.md §5.5). R3a: the mobile number stands on this screen itself, because a host needs it to reach the
 * parent on WhatsApp; Google and email are under it. Whoever used Google last on this phone finds it on top, and Face ID
 * comes before everything on a phone that has used it. No passwords anywhere.
 */
async function SignInPage({ searchParams }: { searchParams: Promise<{ as?: string; next?: string; expired?: string; error?: string; why?: string; e2e?: string }> }) {
  const sp = await searchParams;
  const account = await loadAccount().catch(() => null);
  const road = trialRoad(sp.next);
  // Someone with an account, on the way to a trial: on to the step they stopped at, and then back to that trial.
  if (account) redirect(road ? trialWay(road.page, road.waits ? "send" : "1", true) : STEP_PATH[await currentStep(account)]);

  const [t, ta] = await Promise.all([getTranslations("signin"), getTranslations("addMobile")]);
  const as = sp.as === "host" ? "host" : "resident";
  const next = safeNext(sp.next);
  // R5b: "Your draft is ready" only to someone who may have one, never to a host on the way back to her own screens.
  const saves = as === "host" && !/^\/(host|open)(?![\w-])/.test(next);
  const q = new URLSearchParams({ as, next }).toString();
  const back = saves ? "/onboarding/host?s=5" : as === "host" ? "/" : "/profile";
  // Face ID / fingerprint (S2b): first when this browser used one before, otherwise last. Hidden when PASSKEYS=off.
  const passkeys = passkeySignInOffered();
  const hinted = passkeys && (await hasPasskeyHint());
  const googleFirst = await hasGoogleHint();
  const screen = await phoneScreen(sp.e2e);

  return (
    <>
      {road ? <SignInBar cancel next={next} /> : <SignInBar backHref={back} />}
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        <SetupSignIn next={next} />
        <HindiOffer className="-mb-2" />
        <WhatFor next={next} />
        <h1 className="mt-4 font-display text-h1 text-ink">{saves ? t("titleHost") : t("title")}</h1>
        {/* On the way to a trial the card above says what this is for. */}
        {!road && (saves || as !== "host") && <p className="mt-1 text-body text-ink-2">{saves ? t("bodyHost") : t("body")}</p>}
        {sp.expired && <p className="mt-4 rounded-card bg-brand-tint p-4 text-body text-ink">{t("expired")}</p>}
        {(sp.error === "google" || sp.error === "google-off") && (
          <p role="alert" className="mt-4 rounded-card bg-surface p-4 text-body text-danger shadow-card">
            {sp.error === "google-off" ? t("googleNotReady") : t("googleFailed")}
            {sp.why && /^[a-z0-9_]{1,40}$/.test(sp.why) && (
              <span className="mt-1 block text-small text-ink-3 [overflow-wrap:anywhere]">{t("errorCode", { code: sp.why })}</span>
            )}
          </p>
        )}
        {(hinted || googleFirst) && (
          <>
            <div className="peer mt-6 space-y-3 empty:mt-0">
              {hinted && <PasskeySignIn hinted as={as} next={next} />}
              {googleFirst && <GoogleButton q={q} />}
            </div>
            <Or>{t("or")}</Or>
          </>
        )}
        {as === "host" && <p className="mt-4 text-small text-ink-2">{ta("bodyHost")}</p>}
        <PhoneTokenFlow
          purpose="sign_in"
          provider={screen.provider}
          locale={screen.locale}
          testMode={screen.testMode}
          as={as}
          next={next}
          sendFallback={<SignInFallback q={q} google={!googleFirst} />}
          others={
            <>
              <Or>{t("or")}</Or>
              <div className="space-y-3">
                {!googleFirst && <GoogleButton q={q} />}
                <EmailButton q={q} />
                {passkeys && !hinted && <PasskeySignIn hinted={false} as={as} next={next} />}
              </div>
              <p className="mt-6 text-small text-ink-3">{t("noPasswords")}</p>
              {screen.provider === "firebase" && <RecaptchaNote />}
            </>
          }
        />
      </main>
    </>
  );
}

export default withWords("app/signin/page", SignInPage);
