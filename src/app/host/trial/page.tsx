import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToPage } from "../BackToPage";
import { TrialSettingForm } from "./TrialSettingForm";

export const metadata = { title: "Free first class" };

/** S10 · Your page › Free first class: On/Off + an optional "What to bring" note (class pages only). */
export default async function TrialSettingPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/trial");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  if (page.type !== "class") redirect("/host");
  const [t, { data }] = await Promise.all([
    getTranslations("hostTrials"),
    supabase.from("business").select("offers_trial, trial_note").eq("id", page.id).maybeSingle(),
  ]);
  const row = (data ?? { offers_trial: false, trial_note: null }) as { offers_trial: boolean; trial_note: string | null };
  return (
    <>
      <TopBar title={t("switchTitle")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="font-display text-h1 text-ink">{t("switchTitle")}</h1>
        <p className="text-body text-ink-2">{t("switchBody")}</p>
        <TrialSettingForm page={page.id} on={row.offers_trial} note={row.trial_note ?? ""} />
      </main>
    </>
  );
}
