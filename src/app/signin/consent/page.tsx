import { getTranslations } from "next-intl/server";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { requireStep } from "@/lib/auth/guard";
import { ConsentForm } from "./ConsentForm";

export const metadata = { title: "Before you start" };

/** Adult declaration + separate consents (DESIGN.md §5.5). Optional ones default OFF. Every decision is logged. */
export default async function ConsentPage() {
  await requireStep("consent");
  const t = await getTranslations("consent");
  return (
    <>
      <SignInBar cancel />
      {/* Not animated: ConsentForm holds a fixed action bar, which a transformed ancestor would trap. */}
      <main className="mx-auto max-w-lg px-4 pb-44">
        <h1 className="mt-4 font-display text-h1 text-ink">{t("title")}</h1>
        <p className="mt-1 text-body text-ink-2">{t("body")}</p>
        <ConsentForm />
      </main>
    </>
  );
}
