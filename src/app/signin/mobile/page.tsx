import { getTranslations } from "next-intl/server";
import { AddPhoneFallback, RecaptchaNote, phoneScreen } from "@/components/aangan/signin/PhoneExtras";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { readIntent } from "@/lib/auth/account";
import { requireStep } from "@/lib/auth/guard";
import { AddMobileFlow } from "./AddMobileFlow";

export const metadata = { title: "Mobile number" };

/** Google / email accounts add a mobile: hosts must (parents reach them on WhatsApp), residents may skip. */
export default async function AddMobilePage({ searchParams }: { searchParams: Promise<{ e2e?: string }> }) {
  await requireStep("mobile");
  const intent = await readIntent();
  const t = await getTranslations("addMobile");
  const host = intent.as === "host";
  const screen = await phoneScreen((await searchParams).e2e);
  return (
    <>
      <SignInBar cancel />
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        <h1 className="mt-4 font-display text-h1 text-ink">{host ? t("titleHost") : t("title")}</h1>
        <p className="mt-1 text-body text-ink-2">{host ? t("bodyHost") : t("body")}</p>
        <AddMobileFlow
          canSkip={!host}
          screen={{ server: screen.server, provider: screen.provider, locale: screen.locale, testMode: screen.testMode }}
          sendFallback={<AddPhoneFallback />}
          sendNote={screen.provider === "firebase" ? <RecaptchaNote /> : undefined}
        />
      </main>
    </>
  );
}
