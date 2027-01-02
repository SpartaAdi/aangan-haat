import { withWords } from "@/i18n/words";
import { Bell, CalendarClock, LogOut } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { setFollow } from "@/app/p/follow-actions";
import { signOut } from "@/app/signin/actions";
import { AccountRows, SwitchView } from "@/components/aangan/AccountRows";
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
 * Profile in eight rows (R3b, PLAN.md part 7): name and tower · flat · bigger text · Alerts · run something from home (no
 * page yet) · Need help? · help and complaints · Privacy & data, which opens in place. A host's switch stands above them,
 * kitchens you follow below, signing out last. Language lives in "हिं A+" at the top of every screen.
 */
async function ProfilePage() {
  const account = await accountOrGuest();
  const t = await getTranslations("profile");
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

  return (
    <>
      <TopBar title={t("titleN")} action={<ModePill account={account} />} />
      <main className="tab-enter mx-auto max-w-lg space-y-3 px-4 pt-2 pb-32">
        {!account && (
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

        <AccountRows account={account} flat={flat} isAdmin={isAdmin} large={large} ideas={!myPage} />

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

        {account && (
          <form action={signOut}>
            <Button type="submit" variant="ghost" className="text-danger" data-more-row="sign-out">
              <LogOut aria-hidden />
              {t("signOut")}
            </Button>
          </form>
        )}
      </main>
    </>
  );
}

export default withWords("app/(resident)/profile/page", ProfilePage);
