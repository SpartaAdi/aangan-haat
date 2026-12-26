import { getTranslations } from "next-intl/server";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { requireStep } from "@/lib/auth/guard";
import { SignUpForm } from "../SignUpForm";

export const metadata = { title: "Before you start" };

/**
 * Adult declaration + separate consents (DESIGN.md §5.5). Optional ones default OFF. Every decision is logged.
 * R3a: a new person meets them on the name screen; this one is for someone who already has a name and stopped here.
 */
export default async function ConsentPage() {
  await requireStep("consent");
  const t = await getTranslations("consent");
  return (
    <>
      <SignInBar cancel />
      {/* Not animated: the form holds a fixed action bar, which a transformed ancestor would trap. */}
      <main className="mx-auto max-w-lg px-4 pb-44">
        <h1 className="mt-4 font-display text-h1 text-ink">{t("title")}</h1>
        <p className="mt-1 text-body text-ink-2">{t("body")}</p>
        <SignUpForm name={null} />
      </main>
    </>
  );
}
