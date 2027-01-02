import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { AlertsPanel } from "@/components/aangan/alerts/AlertsPanel";
import { BackToAccount } from "@/components/aangan/BackToAccount";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { pushMode, vapidPublicKey } from "@/lib/push/config";

export const metadata = { title: "Phone alerts" };

/** S8 · Profile (host "More") → Phone alerts: the one Alerts switch for this phone. Its own screen, so Profile adds no code. */
async function ProfileAlertsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/profile/alerts");
  const [t, tc] = await Promise.all([getTranslations("alerts"), getTranslations("common")]);
  const host = account.profile.roles.includes("host");
  return (
    <>
      <TopBar main title={t("pageTitle")} start={<BackToAccount label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        <AlertsPanel mode={pushMode()} publicKey={vapidPublicKey()} who={host ? "host" : "parent"} />
        <section className="rounded-card bg-surface p-4 shadow-card">
          <h2 className="text-body-strong text-ink">{t("whatTitle")}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-body text-ink-2">
            <li>{t("what1")}</li>
            <li>{t("what2")}</li>
            {host && <li>{t("what3")}</li>}
          </ul>
          <p className="mt-3 text-small text-ink-3">{t("lockNote")}</p>
        </section>
      </main>
    </>
  );
}

export default withWords("app/(resident)/profile/alerts/page", ProfileAlertsPage);
