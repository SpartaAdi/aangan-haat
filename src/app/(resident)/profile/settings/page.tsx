import { Bell, ChevronRight, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { showWelcomeAgain } from "@/app/onboarding/actions";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";
import { AlertsSwitch } from "../ProfileControls";
import { PasskeySection, loadPasskeys } from "../PasskeySection";

export const metadata = { title: "Settings" };

const card = "rounded-card bg-surface px-4 py-1 shadow-card";

/**
 * S9c Q1: Profile → Settings. The rarely used rows, one tap down: alerts (the account switch and this phone's alerts in
 * one card, P-2), Face ID & fingerprint, the admin console (admins only, P-5), the welcome screens again.
 */
export default async function SettingsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/profile/settings");
  const [t, tc] = await Promise.all([getTranslations("profile"), getTranslations("common")]);
  // The admin row: only for accounts the database says hold the admin role. /admin stays a plain 404 for everyone else.
  const [isAdmin] = await Promise.all([
    createSupabaseServer().then(async (s) => (await s.rpc("has_admin_role")).data === true),
    loadPasskeys(account.session.userId),
  ]);
  const alerts = account.consents.some((c) => c.purpose === "alerts" && c.granted);

  return (
    <>
      <TopBar title={t("settingsN")} start={<BackLink href="/profile" label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        <h1 className="font-display text-h1 text-ink">{t("settingsN")}</h1>

        <section className={card} data-testid="alerts-card">
          <h2 className="pt-3 text-micro font-semibold uppercase tracking-micro text-ink-3">{t("alertsSectionN")}</h2>
          <AlertsSwitch initial={alerts} />
          <Link href="/profile/alerts" prefetch={false} className="pressable flex min-h-14 items-center gap-3 border-t border-line py-3" data-testid="alerts-row">
            <Bell className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-body font-semibold text-ink">{t("alertsRow")}</span>
              <span className="block text-small text-ink-2">{t("alertsRowBody")}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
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
