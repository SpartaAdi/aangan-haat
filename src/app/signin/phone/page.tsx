import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { currentStep, loadAccount } from "@/lib/auth/account";
import { STEP_PATH, safeNext } from "@/lib/auth/flow";
import { PhoneFlow } from "./PhoneFlow";

export const metadata = { title: "Mobile number" };

export default async function PhoneSignIn({ searchParams }: { searchParams: Promise<{ as?: string; next?: string }> }) {
  const sp = await searchParams;
  const account = await loadAccount().catch(() => null);
  if (account) redirect(STEP_PATH[await currentStep(account)]);
  const t = await getTranslations("code");
  const as = sp.as === "host" ? "host" : "resident";
  const next = safeNext(sp.next);
  return (
    <>
      <SignInBar backHref={`/signin?${new URLSearchParams({ as, next })}`} />
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        <h1 className="mt-4 font-display text-h1 text-ink">{t("phoneTitle")}</h1>
        <PhoneFlow as={as} next={next} />
      </main>
    </>
  );
}
