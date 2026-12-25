import { ALargeSmall, BellRing, Building2, CalendarDays, ChevronDown, FileText, Landmark, LayoutGrid, Lightbulb, LogOut, Megaphone, Plus, ShieldCheck, UserRound, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { TextSizeSwitch, TowerEdit } from "@/app/(resident)/profile/ProfileControls";
import { signOut } from "@/app/signin/actions";
import { PrivacyRows, alertsRowNote } from "@/components/aangan/AccountGroups";
import { ListRow } from "@/components/aangan/ListRow";
import { ModePill } from "@/components/aangan/ModePill";
import { NeedHelp } from "@/components/aangan/NeedHelp";
import { TopBar } from "@/components/aangan/TopBar";
import { TEXT_SIZE_COOKIE } from "@/lib/auth/flow";
import { accountOrGuest } from "@/lib/auth/guard";
import { canAskClubhouse } from "@/lib/events/rules";
import { loadFeatures, toolsOn } from "@/lib/host/features";
import { loadMyPagesOnce } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadFlatView } from "@/lib/verification/load";
import MoreTapTracker from "./MoreTapTracker";

export const metadata = { title: "More" };
export const dynamic = "force-dynamic";

/** `id` = the row's test id and the only word its tap count sends. */
const Row = ({ id, ...p }: { id: string } & Omit<ComponentProps<typeof ListRow>, "id">) => <ListRow data-testid={`more-${id}`} data-more-row={id} {...p} />;

/** One of the three groups. Lines on the page, no cards: a short list reads faster than boxes. */
const Group = ({ title, id, children }: { title?: string; id: string; children: ReactNode }) => (
  <section data-testid={`more-group-${id}`}>
    {title && <h2 className="font-display text-h2 text-ink">{title}</h2>}
    <ul className="lines">{children}</ul>
  </section>
);

/**
 * Host More, the fourth tab (S-IA; R2a's first new shape): tools and learning · You · Help and your data. What belongs to
 * the page (its state, its numbers, its poster) is on My page. A tool that is Off, or can't be used, is not named here.
 * The private rows sit behind one door that opens in place. Server-rendered; the only script of its own counts row taps.
 */
export default async function HostMorePage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/more");
  // Host view only: in resident view (or for a resident) Profile is the account screen.
  if (!account.profile.roles.includes("host") || account.profile.last_mode !== "host") redirect("/profile");
  // One wave, like Profile (S9b).
  const [t, tp, tf, td, tpage, jar, flat, isAdmin, pages, features] = await Promise.all([
    getTranslations("hostMore"),
    getTranslations("profile"),
    getTranslations("flat"),
    getTranslations("myData"),
    getTranslations("page"),
    cookies(),
    loadFlatView(account),
    createSupabaseServer().then(async (s) => (await s.rpc("has_admin_role")).data === true),
    loadMyPagesOnce(),
    loadFeatures(),
  ]);
  const large = jar.get(TEXT_SIZE_COOKIE)?.value === "large";
  // The tools are class tools (S10d): without a class page there is nothing to switch on.
  const classHost = pages.some((p) => p.type === "class");
  const families = classHost && features.tools.families_campaigns; // both switches: the database answers
  const events = features.eventsAvailable && ((classHost && features.tools.events) || pages.some((p) => p.type === "event" && !p.closed_at)); // S13d1
  const clubhouse = canAskClubhouse(pages); // S13d2: a ready message, so no switch
  const on = toolsOn(features, classHost);

  return (
    <>
      <TopBar main title={t("title")} action={<ModePill account={account} />} />
      <main className="tab-enter mx-auto max-w-lg space-y-6 px-4 pt-1 pb-12" data-testid="host-more">
        <Group id="tools">
          {classHost && <Row href="/host/more/tools" id="tools" icon={<LayoutGrid aria-hidden />} title={t("toolsTitle")} note={on ? t("toolsOn", { n: on }) : t("toolsNote")} />}
          {families && <Row href="/host/campaigns" id="campaigns" icon={<Megaphone aria-hidden />} title={t("campaignsRow")} note={t("campaignsNote")} />}
          {families && <Row href="/host/families" id="families" icon={<Users aria-hidden />} title={t("familiesRow")} note={t("familiesNote")} />}
          {events && <Row href="/host/events" id="events" icon={<CalendarDays aria-hidden />} title={t("eventsRow")} note={t("eventsNote")} />}
          <Row href="/host/tips" id="tips" icon={<Lightbulb aria-hidden />} title={t("learnRow")} note={t("learnNote")} />
          {clubhouse && <Row href="/host/events/clubhouse" id="clubhouse" icon={<Landmark aria-hidden />} title={t("clubhouseRow")} note={t("clubhouseNote")} />}
          {pages.filter((p) => !p.closed_at).length < 3 && <Row href="/onboarding/host?s=1&new=1" id="add-page" icon={<Plus aria-hidden />} title={tpage("addPage")} />}
        </Group>

        <Group id="you" title={t("groupYou")}>
          <Row href="/profile/name" id="edit-profile" icon={<UserRound aria-hidden />} title={account.fullName ?? tp("nameTitle")} note={flat?.state === "confirmed" ? tf("status.confirmed") : tp("editName")} />
          <li className="flex gap-3" data-more-row="tower">
            <Building2 className="mt-5 size-5.5 shrink-0 text-brand" aria-hidden />
            <div className="min-w-0 flex-1">
              <TowerEdit initial={account.profile.tower?.code ?? null} signedIn />
            </div>
          </li>
          {/* Not confirmed yet (or asked, or turned down): its own line, so she can act on it. */}
          {flat && flat.state !== "confirmed" && (
            <Row href="/profile/flat" id="flat" icon={<ShieldCheck aria-hidden />} title={tf("title")} note={<span className={flat.state === "rejected" || flat.state === "expired" ? "text-danger" : undefined}>{tf(`status.${flat.state}`)}</span>} />
          )}
          <Row href="/profile/settings" id="settings" data-testid="settings-row" icon={<BellRing aria-hidden />} title={tp("settingsN")} note={await alertsRowNote(account, isAdmin)} />
          <li className="flex gap-3" data-more-row="bigger-text">
            <ALargeSmall className="mt-4 size-5.5 shrink-0 text-brand" aria-hidden />
            <div className="min-w-0 flex-1">
              <TextSizeSwitch initial={large} />
            </div>
          </li>
        </Group>

        <Group id="help" title={t("groupHelp")}>
          <li data-more-row="need-help">
            <NeedHelp asRow />
          </li>
          <Row href="/profile/help" id="help" data-testid="help-row" icon={<FileText aria-hidden />} title={tp("helpRow")} />
          <li>
            <details className="group" data-testid="privacy-door">
              <summary className="pressable flex min-h-15 cursor-pointer list-none items-center gap-3 py-2.5 [&::-webkit-details-marker]:hidden" data-more-row="privacy">
                <ShieldCheck className="size-5.5 shrink-0 text-brand" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-body-strong text-ink">{td("groupPrivacy")}</span>
                  <span className="block break-words text-small text-ink-2">{t("privacyNote")}</span>
                </span>
                <ChevronDown className="size-5 shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
              </summary>
              <div className="mb-3 rounded-card bg-surface px-4 py-1 shadow-card" data-testid="privacy-group">
                <PrivacyRows account={account} />
              </div>
            </details>
          </li>
          <li>
            <form action={signOut}>
              <button type="submit" className="pressable flex min-h-15 w-full items-center gap-3 py-2.5 text-left text-body-strong text-danger" data-more-row="sign-out">
                <LogOut className="size-5.5 shrink-0" aria-hidden />
                {tp("signOut")}
              </button>
            </form>
          </li>
        </Group>
      </main>
      <MoreTapTracker />
    </>
  );
}
