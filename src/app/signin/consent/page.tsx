import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { WhatFor } from "@/components/aangan/signin/WhatFor";
import { readIntent } from "@/lib/auth/account";
import { requireStep } from "@/lib/auth/guard";
import { trialRoad } from "@/lib/trials/road";
import { SignUpForm } from "../SignUpForm";

export const metadata = { title: "Before you start" };

/**
 * Adult declaration + separate consents (DESIGN.md §5.5). Optional ones default OFF. Every decision is logged.
 * R3a: a new person meets them on the name screen; this one is for someone who already has a name and stopped here.
 */
async function ConsentPage() {
  const account = await requireStep("consent");
  const { next } = await readIntent();
  const t = await getTranslations("consent");
  return (
    <>
      {/* F3 (A20): someone who never agreed loses the half-made account with Cancel, so it asks first. */}
      <SignInBar cancel={account.consents.length > 0 ? true : "ask"} trial={!!trialRoad(next)} />
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        {trialRoad(next) && <WhatFor next={next} user={account.session.userId} />}
        <h1 className="mt-4 font-display text-h1 text-ink">{t("title")}</h1>
        <p className="mt-1 text-body text-ink-2">{t("body")}</p>
        <SignUpForm name={null} sends={!!trialRoad(next)?.waits && !!account.phone} />
      </main>
    </>
  );
}

export default withWords("app/signin/consent/page", ConsentPage);
