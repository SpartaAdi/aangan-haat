import { Bell, ChevronRight, FileText, LifeBuoy, Lightbulb, LogOut, Repeat, ShieldCheck, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { showWelcomeAgain, switchMode } from "@/app/onboarding/actions";
import { MyPageRow } from "@/components/aangan/MyPageRow";
import { signOut } from "@/app/signin/actions";
import { HelpButton } from "@/components/aangan/HelpButton";
import { LangToggle } from "@/components/aangan/LangToggle";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { TEXT_SIZE_COOKIE } from "@/lib/auth/flow";
import { SupportEmail } from "@/components/aangan/SupportEmail";
import { AlertsSwitch, TextSizeSwitch, TowerEdit } from "./ProfileControls";
import { PasskeySection, loadPasskeys } from "./PasskeySection";
import { loadFlatView } from "@/lib/verification/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadMyPagesOnce } from "@/lib/host/load";

export const metadata = { title: "Profile" };

const card = "rounded-card bg-surface px-4 py-1 shadow-card";

export default async function ProfilePage() {
  const account = await accountOrGuest();
  const t = await getTranslations("profile");
  const tf = await getTranslations("flat");
  const tsup = await getTranslations("support");
  const tlegal = await getTranslations("legalDoc");
  const tideas = await getTranslations("ideas");
  const large = (await cookies()).get(TEXT_SIZE_COOKIE)?.value === "large";
  // S9b: one round trip, not three. The admin row: only for accounts the database says hold the admin role. Everyone
  // else sees nothing, and /admin stays a plain 404 for them (S3a). The console still asks for the authenticator code.
  // "Your page" (MyPageRow) reads the same once-per-request page list, started here at the same time.
  const [flat, isAdmin] = account
    ? await Promise.all([
        loadFlatView(account),
        createSupabaseServer().then(async (s) => (await s.rpc("has_admin_role")).data === true),
        loadMyPagesOnce(),
        loadPasskeys(account.session.userId),
      ])
    : [null, false];

  // Already loaded with the account: no extra database trip.
  const alerts = !!account?.consents.some((c) => c.purpose === "alerts" && c.granted);
  const isHost = !!account?.profile.roles.includes("host");
  const phone = account?.phone ? `+91 ${account.phone.replace(/\D/g, "").slice(-10)}` : null;

  return (
    <>
      <TopBar title={t("title")} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        {account ? (
          <section className={`${card} py-4`}>
            <div className="flex items-start gap-3">
              <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand">
                <UserRound className="size-6" />
              </span>
              <div className="min-w-0">
                <h1 className="break-words font-display text-h2 text-ink">{account.fullName}</h1>
                {phone && <p className="text-small text-ink-2">{phone}</p>}
                {account.session.email && <p className="break-all text-small text-ink-2">{account.session.email}</p>}
                <Link href="/profile/name" className="pressable mt-1 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
                  {t("editName")}
                </Link>
              </div>
            </div>
          </section>
        ) : (
          <section className={`${card} py-4`}>
            <h1 className="font-display text-h2 text-ink">{t("guestTitle")}</h1>
            <p className="mt-1 text-body text-ink-2">{t("guestBody")}</p>
            <Button asChild className="mt-4">
              <Link href="/signin">{t("signIn")}</Link>
            </Button>
          </section>
        )}

        {account && <MyPageRow startIfNone withPages />}

        {isHost && (
          <form action={switchMode.bind(null, account?.profile.last_mode === "host" ? "resident" : "host")}>
            <Button type="submit" variant="secondary">
              <Repeat aria-hidden />
              {account?.profile.last_mode === "host" ? t("toResident") : t("toHost")}
            </Button>
          </form>
        )}

        <section className={card}>
          <TowerEdit initial={account?.profile.tower?.code ?? null} signedIn={!!account} />
        </section>

        {account && flat && (
          <section className={card}>
            <Link href="/profile/flat" className="pressable flex min-h-14 items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-ink">{tf("title")}</span>
                <span className={`block text-small ${flat.state === "confirmed" ? "text-success" : flat.state === "rejected" || flat.state === "expired" ? "text-danger" : "text-ink-2"}`}>
                  {tf(`status.${flat.state}`)}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
            </Link>
          </section>
        )}

        {account && (
          <section className={card}>
            <h2 className="pt-3 text-micro font-semibold uppercase tracking-micro text-ink-3">{t("choices")}</h2>
            <AlertsSwitch initial={alerts} />
            {/* S8: this phone's alerts on their own screen (no extra code on Profile). */}
            <Link href="/profile/alerts" prefetch={false} className="pressable flex min-h-14 items-center gap-3 border-t border-line py-3" data-testid="alerts-row">
              <Bell className="size-5 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-ink">{t("alertsRow")}</span>
                <span className="block text-small text-ink-2">{t("alertsRowBody")}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
            </Link>
          </section>
        )}

        {account && <PasskeySection userId={account.session.userId} />}

        <section className={card}>
          <h2 className="pt-3 text-micro font-semibold uppercase tracking-micro text-ink-3">{t("display")}</h2>
          <TextSizeSwitch initial={large} />
          <div className="flex items-center gap-3 border-t border-line py-3">
            <p className="min-w-0 flex-1 text-body font-semibold text-ink">{t("language")}</p>
            <LangToggle />
          </div>
        </section>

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

        <section className={card}>
          {/* S9 Part B: ideas and kits live here, not on Home. */}
          <Link href="/ideas" prefetch={false} className="pressable flex min-h-14 items-center gap-3 py-3" data-testid="ideas-row">
            <Lightbulb className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1 text-body font-semibold text-ink">{tideas("row")}</span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
          <Link href="/profile/help" className="pressable flex min-h-14 items-center gap-3 border-t border-line py-3" data-testid="help-row">
            <LifeBuoy className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1 text-body font-semibold text-ink">{tsup("row")}</span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
          {/* S7c: the three legal pages, next to Help. */}
          <Link href="/profile/legal" prefetch={false} className="pressable flex min-h-14 items-center gap-3 border-t border-line py-3" data-testid="legal-row">
            <FileText className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1 text-body font-semibold text-ink">{tlegal("profileRow")}</span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
        </section>

        <HelpButton className="w-full" />
        <SupportEmail />

        <form action={showWelcomeAgain} className="text-center">
          <button type="submit" className="pressable min-h-11 px-3 text-body font-semibold text-brand">
            {t("welcomeAgain")}
          </button>
        </form>

        {account && (
          <form action={signOut}>
            <Button type="submit" variant="ghost" className="text-danger">
              <LogOut aria-hidden />
              {t("signOut")}
            </Button>
          </form>
        )}
      </main>
    </>
  );
}
