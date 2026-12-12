import { SlidersHorizontal, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { HelpButton } from "@/components/aangan/HelpButton";
import { SupportEmail } from "@/components/aangan/SupportEmail";
import { InstallPrompt } from "@/components/aangan/InstallPrompt";
import { PasskeyOfferSlot } from "@/components/aangan/PasskeyOfferSlot";
import { PrefsSummary } from "@/components/aangan/PrefsSummary";
import { MyPageRow } from "@/components/aangan/MyPageRow";
import { TopBar } from "@/components/aangan/TopBar";
import { Toran } from "@/components/aangan/Toran";
import { UpdatesBell } from "@/components/aangan/updates/UpdatesBell";
import { loadUnread } from "@/lib/updates/load";
import { accountOrGuest } from "@/lib/auth/guard";
import { isDevGalleryEnabled } from "@/lib/env";
import { parseResident, type ResidentAnswers } from "@/lib/onboarding/local";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isClassHostView } from "@/lib/host/load";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Resident Home. Listings arrive in S9; until then an honest empty state (no sample numbers). */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const t = await getTranslations("home");
  const tc = await getTranslations("common");
  const showGallery = isDevGalleryEnabled();
  // Account and preferences load at the same time (one round trip, not two).
  const signedInCookie = (await cookies()).getAll().some((c) => c.name.startsWith("sb-"));
  // S8: the updates bell's count comes in the same round trip (null = no linked child → no bell).
  const signedIn = signedInCookie && !!supabaseConfig();
  const [account, prefs, unread] = await Promise.all([
    accountOrGuest(),
    signedIn ? createSupabaseServer().then((s) => s.from("resident_prefs").select("interests, kid_age_bands, no_kids").maybeSingle()) : Promise.resolve(null),
    signedIn ? createSupabaseServer().then((s) => loadUnread(s)) : Promise.resolve(null),
  ]);
  const data = prefs?.data ?? null;
  // S6a: opening the app in host view (class page) lands on Today. Only a full page load (opening the app, a
  // reload, a typed address) — a tap on Home inside the app (an RSC request) stays on Home.
  if (account && !(await headers()).get("rsc") && (await isClassHostView(account.profile.last_mode))) redirect("/host/today");

  let serverPrefs: ResidentAnswers | null = null;
  if (account) {
    serverPrefs = parseResident({
      tower: account.profile.tower?.code ?? null,
      interests: data?.interests ?? [],
      ages: data?.kid_age_bands ?? [],
      noKids: data?.no_kids ?? false,
    });
  }
  const first = account?.fullName?.split(" ")[0];

  return (
    <>
      <TopBar
        action={
          account ? (
            <UpdatesBell count={unread} />
          ) : (
            <Link href="/signin" className="pressable inline-flex min-h-11 items-center rounded-pill border-[1.5px] border-brand bg-surface px-3.5 text-body font-semibold text-brand" data-testid="home-signin">
              {t("signIn")}
            </Link>
          )
        }
      />
      <main className="mx-auto max-w-lg px-4 pb-32">
        <Toran className="-mx-4 h-10 w-[calc(100%+2rem)]" />
        <section className="pt-4">
          <p className="text-micro font-semibold uppercase tracking-micro text-brand">{tc("appName")}</p>
          <h1 className="mt-1 font-display text-display text-ink">{first ? t("hello", { name: first }) : t("title")}</h1>
          <p className="mt-2 text-body text-ink-2">{t("subtitle")}</p>
        </section>

        {account && <MyPageRow className="mt-4" testId="home-my-page" startIfNone />}

        <PrefsSummary server={serverPrefs} justOnboarded={from === "onboarding"} icon={<SlidersHorizontal className="size-5 shrink-0 text-brand" aria-hidden />} />

        <section className="mt-6 rounded-card border border-dashed border-ink-3/30 p-5 text-center">
          <Sparkles className="mx-auto size-7 text-marigold" aria-hidden />
          <h2 className="mt-2 font-display text-h2 text-ink">{t("emptyTitle")}</h2>
          <p className="mt-1 text-body text-ink-2">{t("emptyBody")}</p>
          {!account && (
            <Link href="/onboarding/host" className="pressable mt-3 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
              {t("runSomething")}
            </Link>
          )}
        </section>

        {account && <PasskeyOfferSlot userId={account.session.userId} />}
        <div className="mt-6">
          <InstallPrompt />
        </div>
        <div className="mt-4">
          <HelpButton className="w-full" />
          <SupportEmail className="mt-1" />
        </div>

        {showGallery && (
          <p className="mt-8 text-center">
            <Link href="/dev/ui" className="inline-flex min-h-11 items-center text-small font-semibold text-brand underline underline-offset-4">
              {t("galleryLink")}
            </Link>
          </p>
        )}
      </main>
    </>
  );
}
