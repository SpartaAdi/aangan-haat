import { BarChart3, Building2, CalendarDays, CheckCircle2, ChevronRight, Lightbulb, Megaphone, QrCode, SlidersHorizontal, UserRound, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AccountGroups, SwitchView, groupHead } from "@/components/aangan/AccountGroups";
import { MyPageRow } from "@/components/aangan/MyPageRow";
import { ModePill } from "@/components/aangan/ModePill";
import { TopBar } from "@/components/aangan/TopBar";
import { TEXT_SIZE_COOKIE } from "@/lib/auth/flow";
import { accountOrGuest } from "@/lib/auth/guard";
import { canAskClubhouse } from "@/lib/events/rules";
import { loadFeatures, toolsOn } from "@/lib/host/features";
import { loadMyPageOnce, loadMyPagesOnce } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadHostTitle } from "@/lib/trust/load";
import { loadFlatView } from "@/lib/verification/load";
import MoreTapTracker from "./MoreTapTracker";

export const metadata = { title: "More" };
export const dynamic = "force-dynamic";

const card = "rounded-card bg-surface px-4 py-1 shadow-card";
const row = "pressable flex min-h-14 items-center gap-3 py-3";

function Row({ href, icon, title, note, id, first = true }: { href: string; icon: ReactNode; title: string; note?: string; id: string; first?: boolean }) {
  return (
    <Link href={href} prefetch={false} className={`${row} ${first ? "" : "border-t border-line"}`} data-testid={`more-${id}`} data-more-row={id}>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block break-words text-body font-semibold text-ink">{title}</span>
        {note && <span className="block break-words text-small text-ink-2">{note}</span>}
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}

/**
 * S-IA build · host More (plan B.2, Q1): its own short screen, 4 groups in a fixed order. A group with no row to show
 * doesn't render (no empty heading). Families & events: families tool (S13b run 2) and events (S13d1) when On; asking for
 * the clubhouse (S13d2) always, for a host with a class or event page. Account, privacy and help rows are the same component as Profile's (AccountGroups).
 * Server-rendered; the only script is the one-listener row-tap count (Q4).
 */
export default async function HostMorePage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/more");
  // Host view only: in resident view (or for a resident) Profile is the account screen.
  if (!account.profile.roles.includes("host") || account.profile.last_mode !== "host") redirect("/profile");
  const icon = "size-5 shrink-0 text-brand";
  // One wave, like Profile (S9b).
  const [t, ti, tp, trat, jar, flat, isAdmin, myPage, pages, features] = await Promise.all([
    getTranslations("hostMore"),
    getTranslations("insights"),
    getTranslations("profile"),
    getTranslations("hostTrust"),
    cookies(),
    loadFlatView(account),
    createSupabaseServer().then(async (s) => (await s.rpc("has_admin_role")).data === true),
    loadMyPageOnce(),
    loadMyPagesOnce(),
    loadFeatures(),
  ]);
  const large = jar.get(TEXT_SIZE_COOKIE)?.value === "large";
  // Today's 3 tools are class tools (S10d): no class page, no More tools row (Q6) and no Poster row.
  const classHost = pages.some((p) => p.type === "class");
  const insights = !!myPage && myPage.type !== "event";
  const poster = classHost && features.poster;
  const families = classHost && features.tools.families_campaigns; // both switches: the database answers
  const events = features.eventsAvailable && ((classHost && features.tools.events) || pages.some((p) => p.type === "event" && !p.closed_at)); // S13d1
  const clubhouse = canAskClubhouse(pages); // S13d2: a ready message, so no switch
  const ratingsTitle = await loadHostTitle(myPage); // S13e

  return (
    <>
      <TopBar main title={t("title")} action={<ModePill account={account} />} />
      <main className="tab-enter mx-auto max-w-lg space-y-3 px-4 pt-2 pb-32" data-testid="host-more">
        {myPage && (
          <>
            <h2 className={groupHead} data-testid="more-group-business">{t("groupBusiness")}</h2>
            <div data-more-row="page">
              <MyPageRow withPages />
            </div>
            {insights && (
              <section className={card}>
                <Row href="/host/insights" id="insights" icon={<BarChart3 className={icon} aria-hidden />} title={ti("title")} note={ti("rowNote")} />
              </section>
            )}

            <h2 className={groupHead} data-testid="more-group-grow">{t("groupGrow")}</h2>
            <section className={card}>
              <Row href="/host/tips" id="tips" icon={<Lightbulb className={icon} aria-hidden />} title={ti("moreTips")} note={ti("moreTipsNote")} />
              {ratingsTitle && <Row href="/host/ratings" id="ratings" first={false} icon={<CheckCircle2 className={icon} aria-hidden />} title={trat(ratingsTitle)} note={trat("rowNote")} />}
              {poster && <Row href="/host/poster" id="poster" first={false} icon={<QrCode className={icon} aria-hidden />} title={t("posterRow")} note={t("posterNote")} />}
              {families && <Row href="/host/campaigns" id="campaigns" first={false} icon={<Megaphone className={icon} aria-hidden />} title={t("campaignsRow")} note={t("campaignsNote")} />}
            </section>
          </>
        )}

        {(families || events || clubhouse) && (
          <>
            <h2 className={groupHead} data-testid="more-group-families">{t("groupFamilies")}</h2>
            <section className={card}>
              {families && <Row href="/host/families" id="families" icon={<Users className={icon} aria-hidden />} title={t("familiesRow")} note={t("familiesNote")} />}
              {events && <Row href="/host/events" id="events" first={!families} icon={<CalendarDays className={icon} aria-hidden />} title={t("eventsRow")} note={t("eventsNote")} />}
              {clubhouse && <Row href="/host/events/clubhouse" id="clubhouse" first={!families && !events} icon={<Building2 className={icon} aria-hidden />} title={t("clubhouseRow")} note={t("clubhouseNote")} />}
            </section>
          </>
        )}

        <h2 className={groupHead} data-testid="more-group-account">{t("groupAccount")}</h2>
        <section className={card}>
          {classHost && (
            <Row href="/host/more/tools" id="tools" icon={<SlidersHorizontal className={icon} aria-hidden />} title={t("toolsTitle")} note={t("toolsOn", { n: toolsOn(features, classHost) })} />
          )}
          <Row href="/profile/name" id="edit-profile" first={!classHost} icon={<UserRound className={icon} aria-hidden />} title={tp("editProfile")} note={account.fullName ?? undefined} />
        </section>
        <SwitchView account={account} />
        <AccountGroups account={account} flat={flat} isAdmin={isAdmin} large={large} headings={false} />
      </main>
      <MoreTapTracker />
    </>
  );
}
