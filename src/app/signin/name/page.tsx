import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { SetupSignIn } from "@/components/aangan/onboarding/SetupSignIn";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { WhatFor } from "@/components/aangan/signin/WhatFor";
import { readIntent } from "@/lib/auth/account";
import { requireStep } from "@/lib/auth/guard";
import { hasRequiredConsent, needsReaccept } from "@/lib/consent";
import { trialRoad } from "@/lib/trials/road";
import { SignUpForm } from "../SignUpForm";
import { NameForm } from "./NameForm";

export const metadata = { title: "Your name" };

/**
 * "What should neighbours call you?": first + last name, pre-filled from Google when we have it. R3a: a new person also
 * finds the optional tower and the consent choices here, on one screen. Someone who agreed before (and has no name) is
 * never asked to tick again: the name alone.
 */
async function NamePage() {
  const account = await requireStep("name");
  const t = await getTranslations("name");
  const full = (account.fullName ?? account.session.suggestedName ?? "").trim();
  const [first = "", ...rest] = full.split(/\s+/);
  const last = rest.join(" ");
  const { next } = await readIntent();
  const agreed = hasRequiredConsent(account.consents) || needsReaccept(account.consents);
  return (
    <>
      {/* F3 (A20): someone who never agreed loses the half-made account with Cancel, so it asks first. */}
      <SignInBar cancel={agreed || account.consents.length > 0 ? true : "ask"} trial={!!trialRoad(next)} />
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        {/* F3 (A7): "#choices" in the address shows the second of the two short screens (globals.css › .su-2). */}
        <span id="choices" className="block scroll-mt-24" />
        <SetupSignIn next={next} />
        {trialRoad(next) && <WhatFor next={next} user={account.session.userId} />}
        {agreed ? (
          <>
            <h1 className="mt-4 font-display text-h1 text-ink">{t("title")}</h1>
            <p className="mt-1 text-body text-ink-2">{t("body")}</p>
            <NameForm first={first} last={last} />
          </>
        ) : (
          <SignUpForm name={{ first, last }} sends={!!trialRoad(next)?.waits && !!account.phone} />
        )}
      </main>
    </>
  );
}

export default withWords("app/signin/name/page", NamePage);
