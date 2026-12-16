import { ChevronRight, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { showWelcomeAgain } from "@/app/onboarding/actions";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";
import { AlertsPanel } from "@/components/aangan/alerts/AlertsPanel";
import { SeeMore } from "@/components/aangan/SeeMore";
import { pushMode, vapidPublicKey } from "@/lib/push/config";
import { StopAllAlerts } from "./StopAllAlerts";
import { PasskeySection, loadPasskeys } from "../PasskeySection";

export const metadata = { title: "Settings" };

const card = "rounded-card bg-surface px-4 py-1 shadow-card";

/**
 * S9c Q1: Profile → Settings. The rarely used rows, one tap down: alerts (S10e: one switch), Face ID & fingerprint,
 * the admin console (admins only, P-5), the welcome screens again.
 */
export default async function SettingsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/profile/settings");
  const [t, tc, ta] = await Promise.all([getTranslations("profile"), getTranslations("common"), getTranslations("alerts")]);
  // The admin row: only for accounts the database says hold the admin role. /admin stays a plain 404 for everyone else.
  const [isAdmin] = await Promise.all([
    createSupabaseServer().then(async (s) => (await s.rpc("has_admin_role")).data === true),
    loadPasskeys(account.session.userId),
  ]);
  const host = account.profile.roles.includes("host");
  const mode = pushMode();
  const publicKey = vapidPublicKey();

  return (
    <>
      <TopBar title={t("settingsN")} start={<BackLink href="/profile" label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        <h1 className="font-display text-h1 text-ink">{t("settingsN")}</h1>

        {/* S10e Part C4 (Aditya, Q4): one alerts row. On = the Alerts choice + this phone; Off = this phone only.
            "Stop all alerts" (every phone) and the details sit under More. /profile/alerts stays for old links. */}
        <section className="space-y-2" data-testid="alerts-card">
          <h2 className="text-micro font-semibold uppercase tracking-micro text-ink-3">{t("alertsSectionN")}</h2>
          <AlertsPanel mode={mode} publicKey={publicKey} who={host ? "host" : "parent"} />
          <SeeMore label={ta("more")} testId="alerts-more" className="px-1">
            <div className="space-y-3 rounded-card bg-surface p-4 shadow-card">
              <ul className="list-disc space-y-1 pl-5 text-body text-ink-2">
                <li>{ta("what1")}</li>
                <li>{ta("what2")}</li>
                {host && <li>{ta("what3")}</li>}
              </ul>
              <p className="text-small text-ink-3">{ta("lockNote")}</p>
              <StopAllAlerts mode={mode} publicKey={publicKey} />
            </div>
          </SeeMore>
        </section>

        <PasskeySection userId={account.session.userId} />

        {isAdmin && (
          <section className={card}>
            <Link href="/admin" prefetch={false} className="pressable flex min-h-14 items-center gap-3 py-3" data-testid="admin-row">
              <ShieldCheck className="size-5 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-ink">{t("adminConsole")}</span>
                <span className="block text-small text-ink-2">{t("adminConsoleBody")}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
            </Link>
          </section>
        )}

        <form action={showWelcomeAgain} className="text-center">
          <button type="submit" className="pressable min-h-11 px-3 text-body font-semibold text-brand">
            {t("welcomeAgain")}
          </button>
        </form>
      </main>
    </>
  );
}
