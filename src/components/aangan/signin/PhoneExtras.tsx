import { Mail } from "lucide-react";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { HelpButton } from "@/components/aangan/HelpButton";
import { Button } from "@/components/ui/button";
import { phoneVerifyMode } from "@/lib/adapters/phone-verify";
import { GoogleIcon } from "./GoogleIcon";

/** How the phone screens run on this deployment (server-decided, passed to the client flow). */
export async function phoneScreen(e2e: string | undefined) {
  let mode: ReturnType<typeof phoneVerifyMode>;
  try {
    mode = phoneVerifyMode();
  } catch {
    mode = { provider: "firebase", mode: "token" };
  }
  const locale: "en" | "hi" = (await getLocale()) === "hi" ? "hi" : "en";
  // Firebase fictional test numbers without reCAPTCHA: previews only, and only with ?e2e=1.
  const testMode = e2e === "1" && process.env.VERCEL_ENV !== "production" && mode.provider === "firebase";
  return { ...mode, locale, testMode, provider: mode.provider === "fake" ? ("fake" as const) : ("firebase" as const) };
}

/** Google and email, as they stand under the mobile box. A plain link to Google: it works before any script has loaded. */
export async function GoogleButton({ q }: { q: string }) {
  const ts = await getTranslations("signin");
  return (
    <Button asChild variant="secondary">
      <a href={`/auth/google?${q}`}>
        <GoogleIcon />
        {ts("google")}
      </a>
    </Button>
  );
}
export async function EmailButton({ q }: { q: string }) {
  const ts = await getTranslations("signin");
  return (
    <Button asChild variant="secondary">
      <Link href={`/signin/email?${q}`}>
        <Mail aria-hidden />
        {ts("email")}
      </Link>
    </Button>
  );
}

/** "Couldn't send the code. Sign in with Google or email instead." + both buttons (Google only when it isn't on top already). */
export async function SignInFallback({ q, google = true }: { q: string; google?: boolean }) {
  const t = await getTranslations("code");
  return (
    <div className="rounded-card bg-surface p-4 shadow-card">
      <p className="text-body text-danger">{t("sendFailedFallback")}</p>
      <div className="mt-3 space-y-3">
        {google && <GoogleButton q={q} />}
        <EmailButton q={q} />
      </div>
    </div>
  );
}

/** Adding a mobile to a Google/email account: no other sign-in to offer, so try later or ask for help. */
export async function AddPhoneFallback() {
  const t = await getTranslations("code");
  return (
    <div className="rounded-card bg-surface p-4 shadow-card">
      <p className="text-body text-danger">{t("addSendFailed")}</p>
      <HelpButton className="mt-3 w-full" />
    </div>
  );
}

/** Required wording when the reCAPTCHA badge is hidden. */
export async function RecaptchaNote() {
  const t = await getTranslations("code");
  const link = (href: string) =>
    function ExternalLink(c: ReactNode) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
          {c}
        </a>
      );
    };
  return (
    <p className="mt-4 text-center text-small text-ink-3">
      {t.rich("recaptchaNote", { privacy: link("https://policies.google.com/privacy"), terms: link("https://policies.google.com/terms") })}
    </p>
  );
}
