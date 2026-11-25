import { Mail, Smartphone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { Button } from "@/components/ui/button";
import { currentStep, loadAccount } from "@/lib/auth/account";
import { STEP_PATH, safeNext } from "@/lib/auth/flow";
import { GoogleButton } from "./GoogleButton";

export const metadata = { title: "Sign in" };

/** Sign-in (DESIGN.md §5.5): Google · mobile number · email — in that order. No passwords anywhere. */
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ as?: string; next?: string; expired?: string; error?: string }> }) {
  const sp = await searchParams;
  const account = await loadAccount().catch(() => null);
  if (account) redirect(STEP_PATH[await currentStep(account)]);

  const t = await getTranslations("signin");
  const as = sp.as === "host" ? "host" : "resident";
  const next = safeNext(sp.next);
  const q = new URLSearchParams({ as, next }).toString();
  const back = as === "host" ? "/onboarding/host?s=4" : "/profile";

  return (
    <>
      <SignInBar backHref={back} />
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        <h1 className="mt-4 font-display text-h1 text-ink">{as === "host" ? t("titleHost") : t("title")}</h1>
        <p className="mt-1 text-body text-ink-2">{as === "host" ? t("bodyHost") : t("body")}</p>
        {sp.expired && <p className="mt-4 rounded-card bg-brand-tint p-4 text-body text-ink">{t("expired")}</p>}
        {sp.error === "google" && (
          <p role="alert" className="mt-4 rounded-card bg-surface p-4 text-body text-danger shadow-card">
            {t("googleFailed")}
          </p>
        )}
        <div className="mt-6 space-y-3">
          <GoogleButton as={as} next={next} label={t("google")} notReady={t("googleNotReady")} failed={t("googleFailed")} />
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
        </div>
        <p className="mt-6 text-small text-ink-3">{t("noPasswords")}</p>
      </main>
    </>
  );
}
