import { withWords } from "@/i18n/words";
import { CalendarPlus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadHostTrials } from "@/lib/trials/load";
import { FULL_TRIAL_COOKIE } from "@/lib/trials/rules";
import { loadWaitlistState } from "@/lib/waitlist/load";
import { ToolOffer } from "@/components/aangan/tools/ToolOffer";
import { TrialRequests } from "./TrialRequests";

export const metadata = { title: "Trial requests" };
export const dynamic = "force-dynamic";

/**
 * S10 · Trial requests (host). Waiting → Accept / Decline. After the class → Enrol / Not this time. Accepted and
 * upcoming → shown for her information. She sees the child's first name, age group, the parent's first name, the
 * class and the date: never the parent's flat, tower or phone.
 */
async function TrialRequestsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/trials");
  const supabase = await createSupabaseServer();
  const [t, tday, to, tx, locale, rows] = await Promise.all([getTranslations("hostTrials"), getTranslations("today"), getTranslations("offer"), getTranslations("extraTools"), getLocale() as Promise<Locale>, loadHostTrials(supabase)]);
  // S13c: after Enrol was refused as full, offer the waitlist once for that class.
  const refused = (await cookies()).get(FULL_TRIAL_COOKIE)?.value;
  const full = refused ? rows.find((r) => r.id === refused) : undefined;
  const offer = full ? (await loadWaitlistState(supabase, full.batch_id))?.offer === true : false;
  return (
    <>
      <TopBar main title={t("title")} start={<BackLink href="/host/today" label={tday("title")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        {rows.length === 0 ? (
          <EmptyState icon={<CalendarPlus />} title={t("empty")} tips={[t("emptyTip")]} cta={{ label: t("switchTitle"), href: "/host/trial" }} />
        ) : (
          <TrialRequests rows={rows} locale={locale === "hi" ? "hi" : "en"} />
        )}
        {full && offer && <ToolOffer tool="waitlist" from="trials" title={to("waitlist", { batch: full.batch })} body={tx("ask.waitlist.body")} first={`/host/batches/${full.batch_id}/waitlist`} target={full.batch_id} />}
      </main>
    </>
  );
}

export default withWords("app/host/trials/page", TrialRequestsPage);
