import { getTranslations } from "next-intl/server";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { requireStep } from "@/lib/auth/guard";
import { NameForm } from "./NameForm";

export const metadata = { title: "Your name" };

/** "What should neighbours call you?" — first + last name, pre-filled from Google when we have it. */
export default async function NamePage() {
  const account = await requireStep("name");
  const t = await getTranslations("name");
  const full = (account.fullName ?? account.session.suggestedName ?? "").trim();
  const [first = "", ...rest] = full.split(/\s+/);
  return (
    <>
      <SignInBar cancel />
      <main className="step-enter mx-auto max-w-lg px-4 pb-10">
        <h1 className="mt-4 font-display text-h1 text-ink">{t("title")}</h1>
        <p className="mt-1 text-body text-ink-2">{t("body")}</p>
        <NameForm first={first} last={rest.join(" ")} />
      </main>
    </>
  );
}
