import { getTranslations } from "next-intl/server";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { requireStep } from "@/lib/auth/guard";
import { hasRequiredConsent, needsReaccept } from "@/lib/consent";
import { cn } from "@/lib/utils";
import { SignUpForm } from "../SignUpForm";
import { NameForm } from "./NameForm";

export const metadata = { title: "Your name" };

/**
 * "What should neighbours call you?": first + last name, pre-filled from Google when we have it. R3a: a new person also
 * finds the optional tower and the consent choices here, on one screen. Someone who agreed before (and has no name) is
 * never asked to tick again: the name alone.
 */
export default async function NamePage() {
  const account = await requireStep("name");
  const t = await getTranslations("name");
  const full = (account.fullName ?? account.session.suggestedName ?? "").trim();
  const [first = "", ...rest] = full.split(/\s+/);
  const last = rest.join(" ");
  const agreed = hasRequiredConsent(account.consents) || needsReaccept(account.consents);
  return (
    <>
      <SignInBar cancel />
      {/* Not animated with the choices on it: the form holds a fixed action bar, which a transformed ancestor would trap. */}
      <main className={cn("mx-auto max-w-lg px-4", agreed ? "step-enter pb-10" : "pb-44")}>
        <h1 className="mt-4 font-display text-h1 text-ink">{t("title")}</h1>
        <p className="mt-1 text-body text-ink-2">{t("body")}</p>
        {agreed ? <NameForm first={first} last={last} /> : <SignUpForm name={{ first, last }} />}
      </main>
    </>
  );
}
