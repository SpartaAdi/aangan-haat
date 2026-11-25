import { LogOut, Repeat, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { showWelcomeAgain, switchMode } from "@/app/onboarding/actions";
import { signOut } from "@/app/signin/actions";
import { HelpButton } from "@/components/aangan/HelpButton";
import { LangToggle } from "@/components/aangan/LangToggle";
import { ResidentNav } from "@/components/aangan/ResidentNav";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { TEXT_SIZE_COOKIE } from "@/lib/auth/flow";
import { createSupabaseServer } from "@/lib/supabase/server";
import { SupportEmail } from "@/components/aangan/SupportEmail";
import { AlertsSwitch, TextSizeSwitch, TowerEdit } from "./ProfileControls";

export const metadata = { title: "Profile" };

const card = "rounded-card bg-surface px-4 py-1 shadow-card";

export default async function ProfilePage() {
  const account = await accountOrGuest();
  const t = await getTranslations("profile");
  const large = (await cookies()).get(TEXT_SIZE_COOKIE)?.value === "large";

  let alerts = false;
  if (account) {
    const supabase = await createSupabaseServer();
    const { data } = await supabase.from("consent_current").select("granted").eq("purpose", "alerts").maybeSingle();
    alerts = data?.granted === true;
  }
  const isHost = !!account?.profile.roles.includes("host");
  const phone = account?.phone ? `+91 ${account.phone.replace(/\D/g, "").slice(-10)}` : null;

  return (
    <>
      <TopBar title={t("title")} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        {account ? (
          <section className={`${card} py-4`}>
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand">
                <UserRound className="size-6" />
              </span>
              <div className="min-w-0">
                <h1 className="break-words font-display text-h2 text-ink">{account.fullName}</h1>
                {phone && <p className="text-small text-ink-2">{phone}</p>}
                {account.session.email && <p className="break-all text-small text-ink-2">{account.session.email}</p>}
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

        {account && (
          <section className={card}>
            <h2 className="pt-3 text-micro font-semibold uppercase tracking-micro text-ink-3">{t("choices")}</h2>
            <AlertsSwitch initial={alerts} />
          </section>
        )}

        <section className={card}>
          <h2 className="pt-3 text-micro font-semibold uppercase tracking-micro text-ink-3">{t("display")}</h2>
          <TextSizeSwitch initial={large} />
          <div className="flex items-center gap-3 border-t border-line py-3">
            <p className="min-w-0 flex-1 text-body font-semibold text-ink">{t("language")}</p>
            <LangToggle />
          </div>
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
      <ResidentNav active="profile" />
    </>
  );
}
