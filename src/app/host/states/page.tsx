import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { hostStateKeysFor } from "@/lib/host/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToPage } from "../BackToPage";
import { StatesForm } from "./StatesForm";

export const metadata = { title: "Host states" };

/**
 * Host states (S4, Aditya 2 Dec, revised after his test): Yes / No for each item, shown publicly either
 * way as "Host states: …" (her words, not checked by Aangan). No verification-sounding or location items.
 */
async function StatesPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/states");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  const t = await getTranslations("states");
  return (
    <>
      <TopBar main title={t("titleN")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <p className="text-body text-ink-2">{t("intro")}</p>
        <StatesForm
          keys={hostStateKeysFor(page.type)}
          initial={page.host_answers}
          cameraLabel={page.type === "class" || page.type === "event" ? "camera" : "cameraWork"}
        />
      </main>
    </>
  );
}

export default withWords("app/host/states/page", StatesPage);
