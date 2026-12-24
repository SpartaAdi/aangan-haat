import { Mail, Smartphone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { WhatFor } from "@/components/aangan/signin/WhatFor";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { Button } from "@/components/ui/button";
import { currentStep, loadAccount } from "@/lib/auth/account";
import { STEP_PATH, safeNext } from "@/lib/auth/flow";
import { GoogleIcon } from "@/components/aangan/signin/GoogleIcon";
import { PasskeySignInLazy as PasskeySignIn } from "@/components/aangan/PasskeyLazy";
import { passkeySignInOffered } from "@/lib/auth/passkey";
import { hasPasskeyHint } from "@/lib/auth/passkey-server";

export const metadata = { title: "Sign in" };

/** Sign-in (DESIGN.md §5.5): Google · mobile number · email — in that order. No passwords anywhere. */
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ as?: string; next?: string; expired?: string; error?: string; why?: string }> }) {
  const sp = await searchParams;
  const account = await loadAccount().catch(() => null);
  if (account) redirect(STEP_PATH[await currentStep(account)]);

  const t = await getTranslations("signin");
  const as = sp.as === "host" ? "host" : "resident";
  const next = safeNext(sp.next);
  const q = new URLSearchParams({ as, next }).toString();
  const back = as === "host" ? "/onboarding/host?s=4" : "/profile";
  // Face ID / fingerprint (S2b): first when this browser used one before, otherwise last. Hidden when PASSKEYS=off.
  const passkeys = passkeySignInOffered();
  const hinted = passkeys && (await hasPasskeyHint());

  return (
    <>
      <SignInBar backHref={back} />
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        <WhatFor next={next} />
        <h1 className="mt-4 font-display text-h1 text-ink">{as === "host" ? t("titleHost") : t("title")}</h1>
        <p className="mt-1 text-body text-ink-2">{as === "host" ? t("bodyHost") : t("body")}</p>
        {sp.expired && <p className="mt-4 rounded-card bg-brand-tint p-4 text-body text-ink">{t("expired")}</p>}
        {(sp.error === "google" || sp.error === "google-off") && (
          <p role="alert" className="mt-4 rounded-card bg-surface p-4 text-body text-danger shadow-card">
            {sp.error === "google-off" ? t("googleNotReady") : t("googleFailed")}
            {sp.why && /^[a-z0-9_]{1,40}$/.test(sp.why) && (
              <span className="mt-1 block text-small text-ink-3 [overflow-wrap:anywhere]">{t("errorCode", { code: sp.why })}</span>
            )}
          </p>
        )}
        <div className="mt-6 space-y-3">
          {hinted && <PasskeySignIn hinted as={as} next={next} />}
          {/* A plain link (not a server action): works before JS loads and across releases. */}
          <Button asChild variant="secondary" className="border-field text-ink">
            <a href={`/auth/google?${q}`}>
              <GoogleIcon />
              {t("google")}
            </a>
          </Button>
          <Button asChild variant="secondary">
            <Link href={`/signin/phone?${q}`}>
              <Smartphone aria-hidden />
              {t("mobile")}
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href={`/signin/email?${q}`}>
              <Mail aria-hidden />
              {t("email")}
            </Link>
          </Button>
          {passkeys && !hinted && <PasskeySignIn hinted={false} as={as} next={next} />}
        </div>
        <p className="mt-6 text-small text-ink-3">{t("noPasswords")}</p>
      </main>
    </>
  );
}
