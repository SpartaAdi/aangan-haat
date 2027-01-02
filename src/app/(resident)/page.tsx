import { withWords } from "@/i18n/words";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { Bookmark } from "lucide-react";
import Link from "next/link";
import { NeedHelp } from "@/components/aangan/NeedHelp";
import { passkeyOfferDue } from "@/lib/auth/passkey-offer";
import { PromptSpot } from "@/components/aangan/prompts/PromptSpot";
import { HindiOffer } from "@/components/aangan/HindiOffer";
import { ModePill } from "@/components/aangan/ModePill";
import { TopBar } from "@/components/aangan/TopBar";
import { Toran } from "@/components/aangan/Toran";
import { UpdatesBell } from "@/components/aangan/updates/UpdatesBell";
import { loadUnread } from "@/lib/updates/load";
import { ChildDay } from "@/components/aangan/day/ChildDay";
import { loadMyDay } from "@/lib/day/load";
import { loadMyWeek } from "@/lib/week/load";
import { accountOrGuest } from "@/lib/auth/guard";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { hasHostToday } from "@/lib/host/load";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import TrackOnce from "@/components/aangan/discover/TrackOnce";
import { SearchBox } from "@/components/aangan/discover/SearchBox";
import { ViewSummary } from "@/components/aangan/discover/ViewSummary";
import { FeedControls } from "@/components/aangan/discover/FeedControls";
import { FeedList } from "@/components/aangan/discover/FeedList";
import { HostRow } from "@/components/aangan/discover/HostRow";
import { Nobody } from "@/components/aangan/discover/Nobody";
import { Trending } from "@/components/aangan/discover/Trending";
import { loadTrending } from "@/lib/ideas/load";
import { FILTER_MIN_PAGES, TRENDING_MIN_PAGES, applyView, bucketsWithPages, hasFilters, orderFeed, parseView, viewHref } from "@/lib/discovery/feed";
import { loadDemandTerms, loadFeed, loadSavedIds, loadTowerKids } from "@/lib/discovery/load";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Resident Home (S9, simplified in S9c, F3): one small greeting line → the one search box → one row ("Filters" and
 * the kinds) → "Showing …" only once something is chosen → rows of listings (own tower first, then clubhouse, then
 * the society; newest first inside each). One scroll, server-rendered; the view lives in the URL.
 * F3's measure: signed out, in Hindi with Bigger text on a 320 × 568 phone, one whole listing is on the first screen.
 * R3a: it is also the first screen anyone ever sees: no language wall, no welcome, no questions before it.
 */
async function HomePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const view = parseView(sp);
  const [t, tn, tc] = await Promise.all([getTranslations("home"), getTranslations("nav"), getTranslations("common")]);
  // S8: the updates bell's count comes in the same round trip (null = no linked child → no bell).
  const signedIn = (await cookies()).getAll().some((c) => c.name.startsWith("sb-")) && !!supabaseConfig();
  const feed = loadFeed();
  // R3b: the caller's own child today, in the same round trip (nothing for a guest). Never kept in a shared cache.
  const mine = signedIn ? createSupabaseServer().then((s) => Promise.all([loadMyDay(s), loadMyWeek(s)])) : null;
  const [account, unread, all, kids, saved, asking, trending, own] = await Promise.all([
    accountOrGuest(),
    signedIn ? createSupabaseServer().then((s) => loadUnread(s)) : Promise.resolve(null),
    feed,
    loadTowerKids(signedIn),
    loadSavedIds(signedIn),
    loadDemandTerms(),
    // S9 Part B: Trending only inside a chip (server-rendered; nothing on the plain Home), R3a: and from 40 live pages.
    feed.then((cards): Record<string, string[]> | Promise<Record<string, string[]>> => (view.c && cards.length >= TRENDING_MIN_PAGES ? loadTrending() : {})),
    mine,
  ]);
  // S6a: opening the app in host view (class page) lands on Today. Only a full page load (opening the app, a
  // reload, a typed address) — a tap on Home inside the app (an RSC request) stays on Home.
  if (account && !(await headers()).get("rsc") && (await hasHostToday(account.profile.last_mode))) redirect("/host/today");

  const first = account?.fullName?.split(" ")[0];
  const viewerTower = account?.profile.tower?.code ?? null;
  const inChip = applyView(all, { c: view.c, b: view.b, f: {} });
  const shown = orderFeed(applyView(inChip, { c: null, b: null, f: view.f }), viewerTower);
  const back = viewHref(view);
  const fu = one(sp.fu);
  const track: { event: string; props: Record<string, string> } | null =
    one(sp.sv) === "1" ? { event: "listing_saved", props: {} } : fu ? { event: "filter_used", props: { group: fu } } : null;

  return (
    <>
      <TopBar
        title={<span className="block text-h2 leading-tight">{tc("appName")}</span>}
        action={
          account ? (
            <>
              <ModePill account={account} />
              <UpdatesBell count={unread} />
            </>
          ) : (
            <Link href="/signin" className="pressable inline-flex min-h-11 items-center rounded-pill border-[1.5px] border-line bg-surface px-3.5 text-body font-semibold text-ink" data-testid="home-signin">
              {t("signIn")}
            </Link>
          )
        }
      />
      <main className="tab-enter mx-auto max-w-lg px-4 pb-32">
        {/* F3 · a small header: the bunting is slim and hangs only where a listing still fits under it (globals.css). */}
        <Toran className="home-toran -mx-4 h-6 w-[calc(100%+2rem)]" />
        {/* S9c V-1: one greeting line, no hero card. F3: one step smaller; the name of the app stands in the bar. */}
        <div className="flex items-center gap-3 pt-2">
          <h1 className="min-w-0 flex-1 font-display text-h2 text-ink [overflow-wrap:anywhere]" data-testid="home-greeting">
            {first ? t("hello", { name: first }) : t("title")}
          </h1>
          {/* R3b: Saved left the bar. Up here it is always in sight; at the end of the chips it was off the screen. */}
          {account && (
            <Link href="/saved" prefetch={false} data-testid="chip-saved" className="pressable inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border-[1.5px] border-line bg-surface px-3 text-small font-semibold text-ink">
              <Bookmark className="size-5 shrink-0 text-brand" aria-hidden />
              {tn("saved")}
            </Link>
          )}
        </div>
        <HindiOffer />
        {account && own && (
          <div className="mt-3 empty:hidden">
            <ChildDay day={own[0]} week={own[1]} locale={(await getLocale()) as Locale} home />
          </div>
        )}

        {/* F3 · listings before controls: search, ONE row (Filters and the kinds), then the list. */}
        <div className="mt-2 space-y-3">
          <SearchBox asking={asking} />
          <FeedControls view={view} buckets={bucketsWithPages(applyView(all, { c: "learn", b: null, f: {} }))} showFilters={inChip.length >= FILTER_MIN_PAGES} />
          <ViewSummary view={view} tower={viewerTower} />
          {view.c && !hasFilters(view.f) && <Trending trending={trending} cards={inChip} kids={kids} saved={saved} back={back} />}
          {shown.length ? <FeedList cards={shown} kids={kids} saved={saved} back={back} /> : <Nobody whole={all.length === 0} />}
          {!account?.profile.roles.includes("host") && <HostRow />}
        </div>
        {track && <TrackOnce event={track.event} props={track.props} drop={["sv", "fu"]} />}

        {/* R1: one question per visit, at most: Face ID right after signing in, or the home screen from the third day. */}
        <PromptSpot passkey={!!account && (await passkeyOfferDue(account.session.userId))} className="mt-6" />
        {/* F3: what this place is, for someone who has never been here. It stood above the search box and cost two lines. */}
        {!account && (
          <p className="mt-6 text-small text-ink-2" data-testid="home-about">
            {t("subtitle")}
          </p>
        )}
        {/* S9c V-3: one "Need help?" → WhatsApp Aditya · Email us (no email line on Home). */}
        <NeedHelp className="mt-4 w-full" />
      </main>
    </>
  );
}

export default withWords("app/(resident)/page", HomePage);
