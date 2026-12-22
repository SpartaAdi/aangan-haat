import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { firstName } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadOfferPeople } from "@/lib/families/load";
import { loadMyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { OfferText } from "./OfferText";

export const metadata = { title: "Offer text" };
export const dynamic = "force-dynamic";

/**
 * S13b run 2 · one offer, written once and shared from the host's own WhatsApp, a family at a time. The server only
 * answers who it may go to (numbers she already sees on Students). The words never reach the server, and nothing is saved.
 */
export default async function CampaignsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/campaigns");
  const [people, page, t, tf, tc] = await Promise.all([loadOfferPeople(), createSupabaseServer().then(loadMyPage), getTranslations("campaign"), getTranslations("families"), getTranslations("common")]);
  if (!page || (people.ok && !people.data)) redirect("/host/more");
  return (
    <>
      <TopBar title={t("title")} start={<BackLink href="/host/more" label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12" data-testid="campaigns">
        <h1 className="break-words font-display text-h1 text-ink">{t("title")}</h1>
        {people.ok && people.data ? (
          <OfferText people={people.data} page={page.name} me={firstName(account.profile.full_name) || page.name} />
        ) : (
          <section role="alert" className="space-y-2 rounded-card bg-surface p-5 text-center shadow-card">
            <p className="text-body text-ink">{tf("loadFailed")}</p>
            <a href="/host/campaigns" className="pressable inline-flex min-h-12 items-center rounded-card border-[1.5px] border-brand px-4 text-body font-semibold text-brand">{tf("retry")}</a>
          </section>
        )}
      </main>
    </>
  );
}
