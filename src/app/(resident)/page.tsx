import { SlidersHorizontal } from "lucide-react";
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
import { isClassHostView, loadMyPagesOnce } from "@/lib/host/load";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import TrackOnce from "@/components/aangan/discover/TrackOnce";
import { SearchBox } from "@/components/aangan/discover/SearchBox";
import { DemandBox } from "@/components/aangan/discover/DemandBox";
import { FeedControls } from "@/components/aangan/discover/FeedControls";
import { FeedList } from "@/components/aangan/discover/FeedList";
import { Nobody } from "@/components/aangan/discover/Nobody";
import { Trending } from "@/components/aangan/discover/Trending";
import { loadTrending } from "@/lib/ideas/load";
import { FILTER_MIN_PAGES, applyView, bucketsWithPages, hasFilters, orderFeed, parseView, viewHref } from "@/lib/discovery/feed";
import { loadDemandTerms, loadFeed, loadSavedIds, loadTowerKids } from "@/lib/discovery/load";
import { ONE_OFF, withQuery } from "@/lib/discovery/url";


type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Resident Home (S9): search → "What are you looking for?" → 3 chips → feed of live pages (own tower first, then
 * clubhouse, then the society; newest first inside each). One scroll, server-rendered; the view lives in the URL.
 */
export default async function HomePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const from = one(sp.from);
  const view = parseView(sp);
  const t = await getTranslations("home");
  const tcat = await getTranslations("categories");
  const tc = await getTranslations("common");
  const showGallery = isDevGalleryEnabled();
  // Account and preferences load at the same time (one round trip, not two).
  const signedInCookie = (await cookies()).getAll().some((c) => c.name.startsWith("sb-"));
  // S8: the updates bell's count comes in the same round trip (null = no linked child → no bell).
  const signedIn = signedInCookie && !!supabaseConfig();
  const [account, prefs, unread, all, kids, saved, asking, trending] = await Promise.all([
    accountOrGuest(),
    signedIn ? createSupabaseServer().then((s) => s.from("resident_prefs").select("interests, kid_age_bands, no_kids").maybeSingle()) : Promise.resolve(null),
    signedIn ? createSupabaseServer().then((s) => loadUnread(s)) : Promise.resolve(null),
    loadFeed(),
    loadTowerKids(signedIn),
    loadSavedIds(signedIn),
    loadDemandTerms(),
    // S9 Part B: Trending only inside a chip (server-rendered; nothing on the plain Home).
    view.c ? loadTrending() : Promise.resolve({} as Record<string, string[]>),
    // S9b: "Your page" below the feed reads this once-per-request list; starting it here saves a wave.
    signedIn ? loadMyPagesOnce() : Promise.resolve([]),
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

  const viewerTower = account?.profile.tower?.code ?? null;
  const inChip = applyView(all, { c: view.c, b: view.b, f: {} });
  const shown = orderFeed(applyView(inChip, { c: null, b: null, f: view.f }), viewerTower);
  const back = viewHref(view);
  const chipLabel = view.c === "learn" ? tcat("learn") : view.c === "food" ? tcat("food") : view.c === "services" ? tcat("servicesMade") : "";
  const td = await getTranslations("discover");
  const askHref = withQuery(back, { ...ONE_OFF, ask: (view.b ? td(`buckets.${view.b}`) : chipLabel) || null }, "#ask");
  const asked = one(sp.asked);
  const fu = one(sp.fu);
  const track: { event: string; props: Record<string, string> } | null =
    asked === "1" ? { event: "demand_sent", props: {} } : one(sp.sv) === "1" ? { event: "listing_saved", props: {} } : fu ? { event: "filter_used", props: { group: fu } } : null;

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

        <div className="mt-5 space-y-4">
          <SearchBox asking={asking} />
          <DemandBox back={back} prefill={one(sp.ask)?.slice(0, 80) ?? ""} asked={asked} />
          <FeedControls view={view} chipCards={inChip} buckets={bucketsWithPages(applyView(all, { c: "learn", b: null, f: {} }))} showFilters={inChip.length >= FILTER_MIN_PAGES} />
          {view.c && !hasFilters(view.f) && <Trending trending={trending} cards={inChip} kids={kids} saved={saved} back={back} />}
          {shown.length ? (
            <FeedList cards={shown} kids={kids} saved={saved} back={back} />
          ) : (
            <Nobody whole={all.length === 0} askHref={askHref} />
          )}
        </div>
        {track && <TrackOnce event={track.event} props={track.props} drop={["asked", "sv", "fu"]} />}

        {account && <MyPageRow className="mt-6" testId="home-my-page" startIfNone />}
        <PrefsSummary server={serverPrefs} justOnboarded={from === "onboarding"} icon={<SlidersHorizontal className="size-5 shrink-0 text-brand" aria-hidden />} />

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
