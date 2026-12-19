import { BadgeCheck, BarChart3, Bell, CalendarClock, ChevronRight, Download, FileText, LifeBuoy, Lightbulb, ListChecks, LogOut, Repeat, Settings, Trash2, UserRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { showWelcomeAgain, switchMode } from "@/app/onboarding/actions";
import { setFollow } from "@/app/p/follow-actions";
import { IdeasCard } from "@/components/aangan/IdeasCard";
import { MyPageRow } from "@/components/aangan/MyPageRow";
import { NeedHelp } from "@/components/aangan/NeedHelp";
import { signOut } from "@/app/signin/actions";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { TEXT_SIZE_COOKIE } from "@/lib/auth/flow";
import { TextSizeSwitch, TowerEdit } from "./ProfileControls";
import { loadFlatView } from "@/lib/verification/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadMyPageOnce, loadMyPagesOnce } from "@/lib/host/load";
import { loadFeatures } from "@/lib/host/features";
import { AdvancedCard } from "./AdvancedCard";
import { keepAccount } from "./delete/actions";
import { passkeysAllowedFor } from "@/lib/auth/passkey";

export const metadata = { title: "Profile" };

type Follow = { id: string; name: string; code: string };

const card = "rounded-card bg-surface px-4 py-1 shadow-card";
const groupHead = "px-1 pt-3 text-small font-semibold tracking-[0.05em] text-ink-2 uppercase";
const row = "pressable flex min-h-14 items-center gap-3 py-3";

/**
 * S9c Profile, short (V-5, P-8): you (name, ✓ flat) · switch view · your page (or ideas) · tower · Bigger text ·
 * Settings › (alerts, Face ID, admin, welcome screens) · Help, complaints & terms › · Need help? · Sign out.
 * Language lives in the EN/हि toggle at the top of every screen (V-14).
 */
export default async function ProfilePage() {
  const account = await accountOrGuest();
  const t = await getTranslations("profile");
  const tf = await getTranslations("flat");
  const large = (await cookies()).get(TEXT_SIZE_COOKIE)?.value === "large";
  // S9b: one round trip. isAdmin only changes the Settings row's second line here; the console itself is one tap down.
  const [flat, isAdmin, myPage, hostFeatures, follows, tfood, ti, deletingOn] = account
    ? await Promise.all([
        loadFlatView(account),
        createSupabaseServer().then(async (s) => (await s.rpc("has_admin_role")).data === true),
        loadMyPageOnce(),
        // S10d Part E: in the same wave (S9b: ≤ 2 waves on Profile).
        account.profile.roles.includes("host") ? loadFeatures() : null,
        // S11a Part F: kitchens you follow (only you ever see this list). Same wave.
        createSupabaseServer().then(async (s) => ((await s.rpc("follow_mine")).data ?? []) as Follow[]),
        getTranslations("food"),
        getTranslations("insights"),
        // S12a: a deletion waiting for its date (7-day grace) shows at the top with "Keep my account".
        createSupabaseServer().then(async (s) => {
          const d = (await s.rpc("account_delete_state")).data;
          return typeof d === "string" ? d : null;
        }),
      ])
    : [null, false, null, null, [] as Follow[], null, null, null];
  const td = await getTranslations("myData");
  const locale = await getLocale();

  const isHost = !!account?.profile.roles.includes("host");
  // S10d Part E: Advanced features, for hosts with a class page (the three tools are class tools). Same cached page list.
  const classHost = isHost && (await loadMyPagesOnce()).some((pg) => pg.type === "class");
  const features = classHost ? hostFeatures : null;
  const confirmed = flat?.state === "confirmed";
  // The Settings row names only what is inside it (no "Face ID" while passkeys are off for this person).
  const pk = passkeysAllowedFor(account?.session.userId);
  const settingsBody = isAdmin ? (pk ? t("settingsBodyAdmin") : t("settingsBodyAdminBasicN")) : pk ? t("settingsBody") : t("settingsBodyBasicN");

  return (
    <>
      <TopBar title={t("titleN")} />
      <main className="mx-auto max-w-lg space-y-3 px-4 pt-2 pb-32">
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

        {isHost && (
          <form id="switch-view" className="scroll-mt-20" action={switchMode.bind(null, account?.profile.last_mode === "host" ? "resident" : "host")}>
            <Button type="submit" variant="secondary" data-testid="switch-view">
              <Repeat aria-hidden />
              {account?.profile.last_mode === "host" ? t("toResident") : t("toHost")}
            </Button>
          </form>
        )}

        {/* V-6: one page card (switch / make another inside). No page yet: the ideas card, with "set up your page" (V-8). */}
        {myPage ? <MyPageRow withPages /> : <IdeasCard startLink={!!account} />}

        {/* S13a (Q2): "How it's going" and tips live under More too; the host home keeps its 3 tiles. */}
        {isHost && myPage && ti && (
          <section className={card} data-testid="more-helpers">
            {myPage.type !== "event" && (
              <Link href="/host/insights" prefetch={false} className={row} data-testid="more-insights">
                <BarChart3 className="size-5 shrink-0 text-brand" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-ink">{ti("title")}</span>
                  <span className="block break-words text-small text-ink-2">{ti("rowNote")}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
              </Link>
            )}
            <Link href="/host/tips" prefetch={false} className={`${row} ${myPage.type !== "event" ? "border-t border-line" : ""}`} data-testid="more-tips">
              <Lightbulb className="size-5 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-ink">{ti("moreTips")}</span>
                <span className="block break-words text-small text-ink-2">{ti("moreTipsNote")}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
            </Link>
          </section>
        )}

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

        {/* S12a: three groups (BUILD-SUMMARY §5.3): Account · Privacy & data · Help. */}
        <h2 className={groupHead}>{td("groupAccount")}</h2>
        <section className={card}>
          <TowerEdit initial={account?.profile.tower?.code ?? null} signedIn={!!account} />
        </section>

        {/* Not confirmed yet (or asked, or turned down): the card stays, so people can act on it. */}
        {account && flat && !confirmed && (
          <section className={card}>
            <Link href="/profile/flat" className={row}>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-ink">{tf("title")}</span>
                <span className={`block text-small ${flat.state === "rejected" || flat.state === "expired" ? "text-danger" : "text-ink-2"}`}>{tf(`status.${flat.state}`)}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
            </Link>
          </section>
        )}

        <section className={card}>
          <TextSizeSwitch initial={large} />
        </section>

        {account && (
          <section className={card}>
            <Link href="/profile/settings" prefetch={false} className={row} data-testid="settings-row">
              <Settings className="size-5 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-ink">{t("settingsN")}</span>
                <span className="block break-words text-small text-ink-2">{settingsBody}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
            </Link>
          </section>
        )}

        <h2 className={groupHead}>{td("groupPrivacy")}</h2>
        <section className={card} data-testid="privacy-group">
          {account && (
            <>
              <Link href="/profile/data" prefetch={false} className={row} data-testid="data-row">
                <Download className="size-5 shrink-0 text-brand" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-ink">{td("downloadRow")}</span>
                  <span className="block break-words text-small text-ink-2">{td("downloadRowNote")}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
              </Link>
              <Link href="/profile/consents" prefetch={false} className={`${row} border-t border-line`} data-testid="consents-row">
                <ListChecks className="size-5 shrink-0 text-brand" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-ink">{td("agreedRow")}</span>
                  <span className="block break-words text-small text-ink-2">{td("agreedRowNote")}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
              </Link>
              <Link href="/profile/delete" prefetch={false} className={`${row} border-t border-line`} data-testid="delete-row">
                <Trash2 className="size-5 shrink-0 text-danger" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-ink">{td("deleteRow")}</span>
                  <span className="block break-words text-small text-ink-2">{td("deleteRowNote")}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
              </Link>
            </>
          )}
          <Link href="/profile/legal" prefetch={false} className={`${row} ${account ? "border-t border-line" : ""}`} data-testid="legal-profile-row">
            <FileText className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{td("legalRow")}</span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
        </section>

        <h2 className={groupHead}>{td("groupHelp")}</h2>
        <section className={card}>
          <Link href="/profile/help" className={row} data-testid="help-row">
            <LifeBuoy className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{t("helpRow")}</span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
        </section>

        <NeedHelp className="w-full" />

        {/* S10d: rarely used, so it sits below Need help (Profile stays within 1.6 screens to Need help). */}
        {features && <AdvancedCard initial={{ discounts: features.discounts, fee_types: features.fee_types, poster: features.poster }} />}

        {/* Guests have no Settings screen: the welcome screens stay here for them. */}
        {!account && (
          <form action={showWelcomeAgain} className="text-center">
            <button type="submit" className="pressable min-h-11 px-3 text-body font-semibold text-brand">
              {t("welcomeAgain")}
            </button>
          </form>
        )}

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
