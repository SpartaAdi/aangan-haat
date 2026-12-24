import { BadgeCheck, Bell, CalendarClock, UserRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { showWelcomeAgain } from "@/app/onboarding/actions";
import { setFollow } from "@/app/p/follow-actions";
import { AccountGroups, SwitchView } from "@/components/aangan/AccountGroups";
import { IdeasCard } from "@/components/aangan/IdeasCard";
import { ModePill } from "@/components/aangan/ModePill";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { TEXT_SIZE_COOKIE } from "@/lib/auth/flow";
import { loadFlatView } from "@/lib/verification/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadMyTrust } from "@/lib/trust/load";
import { loadMyPageOnce } from "@/lib/host/load";
import { keepAccount } from "./delete/actions";

export const metadata = { title: "Profile" };

type Follow = { id: string; name: string; code: string };

const card = "rounded-card bg-surface px-4 py-1 shadow-card";

/**
 * S9c Profile, short (V-5, P-8): you (name, ✓ flat) · switch view · ideas (no page yet) · tower · Bigger text ·
 * Settings › (alerts, Face ID, admin, welcome screens) · Help, complaints & terms › · Need help? · Sign out.
 * S-IA build: a host's page card, How it's going, Tips and tool switches moved to host More (/host/more).
 * Language lives in the EN/हि toggle at the top of every screen (V-14).
 */
export default async function ProfilePage() {
  const account = await accountOrGuest();
  const t = await getTranslations("profile");
  const tf = await getTranslations("flat");
  const large = (await cookies()).get(TEXT_SIZE_COOKIE)?.value === "large";
  // S9b: one round trip. isAdmin only changes the Settings row's second line here; the console itself is one tap down.
  const [flat, isAdmin, myPage, follows, tfood, deletingOn] = account
    ? await Promise.all([
        loadFlatView(account),
        createSupabaseServer().then(async (s) => (await s.rpc("has_admin_role")).data === true),
        loadMyPageOnce(),
        // S11a Part F: kitchens you follow (only you ever see this list). Same wave.
        createSupabaseServer().then(async (s) => ((await s.rpc("follow_mine")).data ?? []) as Follow[]),
        getTranslations("food"),
        // S12a: a deletion waiting for its date (7-day grace) shows at the top with "Keep my account".
        createSupabaseServer().then(async (s) => {
          const d = (await s.rpc("account_delete_state")).data;
          return typeof d === "string" ? d : null;
        }),
        // S13e's "Your ratings" row (AccountGroups) asks this: started here, in the same wave, and answered once.
        loadMyTrust(),
      ])
    : [null, false, null, [] as Follow[], null, null];
  const td = await getTranslations("myData");
  const locale = await getLocale();

  const isHost = !!account?.profile.roles.includes("host");
  const confirmed = flat?.state === "confirmed";

  return (
    <>
      <TopBar title={t("titleN")} action={<ModePill account={account} />} />
      <main className="tab-enter mx-auto max-w-lg space-y-3 px-4 pt-2 pb-32">
        {account ? (
          <section className={`${card} py-3`} data-testid="profile-you">
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand">
                <UserRound className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="break-words font-display text-h2 text-ink">{account.fullName}</h1>
                {/* A-3 / V-5: a confirmed flat is a small fact by the name, not a card. The Edit link sits under
                    the name (not beside it) so a long name keeps whole words at 320 px with Hindi or Bigger text. */}
                <div className="flex flex-wrap items-center gap-x-3">
                  {confirmed && (
                    <p className="inline-flex items-center gap-1 text-small font-semibold text-success-ink" data-testid="flat-confirmed">
                      <BadgeCheck className="size-4 shrink-0" aria-hidden />
                      {tf("status.confirmed")}
                    </p>
                  )}
                  <Link href="/profile/name" className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="edit-profile">
                    {t("editProfile")}
                  </Link>
                </div>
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

        {deletingOn && (
          <section className={`${card} space-y-2 border-[1.5px] border-danger py-3`} role="status" data-testid="profile-deleting">
            <p className="flex items-start gap-2 text-body font-semibold text-danger">
              <CalendarClock className="mt-0.5 size-5 shrink-0" aria-hidden />
              {td("deletingOn", {
                date: new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" }).format(new Date(deletingOn)),
              })}
            </p>
            <form action={keepAccount}>
              <Button type="submit" variant="secondary" data-testid="profile-keep-account">
                {td("keep")}
              </Button>
            </form>
          </section>
        )}

        {isHost && account && <SwitchView account={account} />}

        {/* S-IA build: a host's page card, How it's going, Tips and the tool switches live on host More (/host/more).
            No page yet: the ideas card, with "set up your page" (V-8). */}
        {!myPage && <IdeasCard startLink={!!account} />}

        {tfood && follows.length > 0 && (
          <section className={`${card} py-3`} data-testid="my-follows">
            <h2 className="flex items-center gap-2 pt-1 text-body-strong text-ink">
              <Bell className="size-5 shrink-0 text-ink-2" aria-hidden />
              {tfood("followsTitle")}
            </h2>
            <p className="text-small text-ink-2">{tfood("followsNote")}</p>
            <ul>
              {follows.map((f) => (
                <li key={f.id} className="flex min-h-14 items-center gap-3 border-t border-line py-2 first:border-t-0" data-testid="my-follow">
                  <Link href={`/p/${f.code}`} prefetch={false} className="pressable min-w-0 flex-1 break-words text-body font-semibold text-brand underline underline-offset-4">
                    {f.name}
                  </Link>
                  <form action={setFollow}>
                    <input type="hidden" name="business" value={f.id} />
                    <input type="hidden" name="code" value={f.code} />
                    <input type="hidden" name="on" value="0" />
                    <input type="hidden" name="from" value="profile" />
                    <Button type="submit" variant="secondary" size="md" data-testid="profile-unfollow">
                      {tfood("unfollow")}
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* S12a: three groups (BUILD-SUMMARY §5.3): Account · Privacy & data · Help. S-IA build: one component, shared with host More. */}
        <AccountGroups account={account} flat={flat} isAdmin={isAdmin} large={large} />

        {/* Guests have no Settings screen: the welcome screens stay here for them. */}
        {!account && (
          <form action={showWelcomeAgain} className="text-center">
            <button type="submit" className="pressable min-h-11 px-3 text-body font-semibold text-brand">
              {t("welcomeAgain")}
            </button>
          </form>
        )}

      </main>
    </>
  );
}
