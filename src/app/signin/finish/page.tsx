import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { requireStep } from "@/lib/auth/guard";
import { FinishSync } from "./FinishSync";

export const metadata = { title: "Saving" };

/** Last step: what was kept on the phone (tower, interests, ages, host draft) is saved to the account. */
async function FinishPage() {
  await requireStep("finish");
  const t = await getTranslations("finish");
  return (
    <main className="pt-safe mx-auto grid min-h-dvh max-w-lg place-items-center px-4">
      <FinishSync saving={t("saving")} failed={t("failed")} retry={t("retry")} />
    </main>
  );
}

export default withWords("app/signin/finish/page", FinishPage);
