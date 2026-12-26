import { Clock, MapPin, Users } from "lucide-react";
import { rangeText } from "@/lib/rules/age-range";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { HistoryBack } from "@/components/aangan/HistoryBack";
import { accountOrGuest } from "@/lib/auth/guard";
import { hasHostToday } from "@/lib/host/load";
import { CategoryIcon, categoryClasses } from "@/components/aangan/CategoryIcon";
import { cn } from "@/lib/utils";
import { ShareButtons } from "@/components/aangan/ShareButtons";
import { StickyCTA } from "@/components/aangan/StickyCTA";
import { SafariHint } from "@/components/aangan/SafariHint";
import { TopBar } from "@/components/aangan/TopBar";
import { LOCALE_COOKIE, type Locale } from "@/i18n/config";
import { loadPublicPage } from "@/lib/host/public";
import { shareKey } from "@/lib/host/share-facts";
import { labelsFrom, timingsLine, timingsValid } from "@/lib/host/timings";
import { HOST_STATE_KEYS, isOpenSource, pagePath, pageUrl, photoUrl, slugify, withSource } from "@/lib/host/rules";
import { TYPE_TO_CARD_CATEGORY } from "@/lib/onboarding/catalog";
import { batchWhen } from "@/lib/roster/format";
import { formatINR } from "@/lib/rules/format";
import { appOrigin } from "@/lib/site";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer, getUser } from "@/lib/supabase/server";
import { loadWaitlistOpen } from "@/lib/waitlist/load";
import { openKey, waitlistPath } from "@/lib/waitlist/rules";
import { TrialButton } from "@/components/aangan/trials/TrialButton";
import { loadMyChildren, loadTrialSlots } from "@/lib/trials/load";
import { slotShort, soonest, type SavedChild } from "@/lib/trials/rules";
import { ContactButton } from "./ContactButton";
import { FollowButton } from "./FollowButton";
import { FoodMenu } from "./FoodMenu";
import { FoodOrderButton } from "@/components/aangan/food/FoodOrderButton";
import { loadPublicMenu } from "@/lib/food/load";
import { CatalogSection } from "./CatalogSection";
import { CatalogRequestButton } from "@/components/aangan/catalog/CatalogRequestButton";
import { loadPublicCatalog } from "@/lib/catalog/load";
import { isAway } from "@/lib/catalog/rules";
import { dayDate } from "@/lib/attendance/format";
import { indiaToday } from "@/lib/attendance/rules";
import { eventPath, eventWhen, kindWord } from "@/lib/events/rules";
import { SaveHeart } from "@/components/aangan/discover/SaveHeart";
import { PageName } from "@/components/aangan/ListingCardView";
import { PageFacts, PageStars, RecommendButton } from "@/components/aangan/trust/PageTrust";
import { Gallery } from "./Gallery";
import { LanguageBar } from "./LanguageBar";
import { OpenCounter } from "./OpenCounter";

type Params = { params: Promise<{ code: string; slug?: string[] }>; searchParams?: Promise<Record<string, string | string[] | undefined>> };

export const dynamic = "force-dynamic";

async function placeText(page: { location_kind: "tower" | "clubhouse"; tower: string | null }) {
  const t = await getTranslations("listing");
  return page.location_kind === "clubhouse" ? t("clubhouse") : t("tower", { code: page.tower ?? "" });
}

async function categoryText(page: { category: string; category_other: string | null }) {
  const tc = await getTranslations("hostCategories");
  return page.category === "other" ? (page.category_other ?? "") : tc(page.category as never);
}

/** WhatsApp / social preview card: name, category, tower. Never the flat. Still noindex. */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { code } = await params;
  const page = await loadPublicPage(code);
  if (page.state !== "live") return { title: page.state === "paused" ? page.name : (await getTranslations("problemScreen"))("goneTitle"), robots: { index: false, follow: false } };
  const origin = await appOrigin();
  const description = `${await categoryText(page)} · ${await placeText(page)} · Tulip Violet`;
  const image = `${origin}/og/p/${page.code}?v=${shareKey(page)}`;
  return {
    title: page.name,
    description,
    metadataBase: new URL(origin),
    alternates: { canonical: pageUrl(origin, page.code, page.name) },
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: "Aangan Haat",
      title: page.name,
      description,
      url: pageUrl(origin, page.code, page.name),
      images: [{ url: image, width: 1200, height: 630, alt: page.name }],
    },
    twitter: { card: "summary_large_image", title: page.name, description, images: [image] },
  };
}

/**
 * Public host page S-09 (S4). No login to view, noindex, opens straight away from a shared link (no
 * language screen first: first-time visitors get a slim language bar instead, so WhatsApp's preview
 * reader and a parent on 4G both get the page itself). Tower only, first name only, never the flat.
 * "WhatsApp <name>" needs any signed-in account; the number is fetched only on tap.
 */
export default async function PublicPageView({ params, searchParams }: Params) {
  const { code, slug } = await params;
  const page = await loadPublicPage(code);
  if (page.state === "gone") notFound();
  const t = await getTranslations("pub");

  if (page.state === "paused") {
    return (
      <>
        <TopBar />
        <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-6 pb-12">
          <h1 className="font-display text-h1 text-ink">{t("pausedTitle")}</h1>
          <p className="text-body text-ink-2">{t("pausedBody", { name: page.name })}</p>
          <Link href="/" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
            {t("home")}
          </Link>
        </main>
      </>
    );
  }

  // Old or missing name part → the current one (the code is what finds the page).
  const want = slugify(page.name);
  const have = slug?.[0] ?? "";
  if ((slug?.length ?? 0) > 1 || have !== want) {
    // A poster QR holds /p/<code>?s=qr: keep the source through the redirect so the open is counted.
    const s = (await searchParams)?.s;
    permanentRedirect(isOpenSource(s) ? withSource(pagePath(page.code, page.name), s) : pagePath(page.code, page.name));
  }

  const [origin, user, store, sp] = await Promise.all([appOrigin(), getUser(), cookies(), searchParams]);
  // S10: a class page that offers free trials and has an open slot books one first; WhatsApp stays as a link.
  const supabase = page.type === "class" && supabaseConfig() ? await createSupabaseServer() : null;
  const trials = supabase ? await loadTrialSlots(supabase, page.code) : { offers: false, batches: [] };
  const first = trials.offers ? soonest(trials.batches) : null;
  // S13c: full classes whose host keeps a waitlist (ids only; nobody sees how many are waiting).
  const waitlists = supabase && (page.batches ?? []).some((b) => b.full || b.seats_left === 0) ? await loadWaitlistOpen(supabase, page.code) : new Map<string, string>();
  const twl = waitlists.size > 0 ? await getTranslations("waitlist") : null;
  const savedChildren: SavedChild[] = first && user && supabase ? await loadMyChildren(supabase) : [];
  const base = supabaseConfig()?.url ?? "";
  const photos = page.photos.map((p) => ({
    small: photoUrl(base, page.id, p.id, "small"),
    large: photoUrl(base, page.id, p.id, "large"),
    w: p.w,
    h: p.h,
  }));
  const host = page.host_first_name;
  const category = await categoryText(page);
  const cardCat = TYPE_TO_CARD_CATEGORY[page.type];
  const tlist = await getTranslations("listing");
  const place = await placeText(page);
  const audience = page.audience.includes("everyone")
    ? t("everyone")
    : page.audience.map((a) => (a === "adults" ? t("adults") : t("ages", { band: a.replace("-", "–") }))).join(" · ");
  const tStates = await getTranslations("states");
  const tWhen = await getTranslations("when");
  // Picked days / times read in the viewer's language; older pages fall back to the saved line.
  const whenLabels = labelsFrom((k, v) => tWhen(k as never, v as never));
  // S5: batches with seats left only — no student data comes back from public_page.
  const batches = page.batches ?? [];
  // S6b round 1: a class page with batches shows each batch's days and time below; its old When line would
  // only contradict them, so it isn't shown.
  const when = page.type === "class" && batches.length > 0 ? null : page.timings && timingsValid(page.timings) ? timingsLine(page.timings, whenLabels) : page.when;
  const [tb, tr, locale, tl, tr2] = await Promise.all([getTranslations("pubBatches"), getTranslations("roster"), getLocale() as Promise<Locale>, getTranslations("legalDoc"), getTranslations("trial")]);
  // S13d1: what's coming up (the key is there only while events are On for this page).
  const comingUp = page.events ?? [];
  const tev = comingUp.length > 0 ? await getTranslations("event") : null;
  const cameraKey = page.type === "class" || page.type === "event" ? "camera" : "cameraWork";
  // Yes and No both shown (Aditya, 2 Dec): "Pets at home: No" is as useful to a parent as "Yes".
  // Old S4 test pages may hold a retired item ("separate_area"): skip anything not in today's list.
  const states = page.host_answers.filter((a) => (HOST_STATE_KEYS as readonly string[]).includes(a.key)).map((a) =>
    tStates("answer", { item: tStates(`items.${a.key === "camera" ? cameraKey : a.key}`), answer: a.yes ? tStates("yes") : tStates("no") }),
  );
  const url = pageUrl(origin, page.code, page.name);
  const firstVisit = !store.get(LOCALE_COOKIE);
  // Opened from Your page's "See your page" (?from=host): a ← back to Your page. No ?s, so it is never counted.
  const fromHost = (await searchParams)?.from === "host";
  const tc = fromHost ? await getTranslations("common") : null;
  // S10c: signed in (and not from Your page) → a ← too: back inside the app, else Today (host view) or Home.
  const viewer = !fromHost && user ? await accountOrGuest().catch(() => null) : null;
  const backTo = viewer ? (viewer.profile.last_mode === "host" ? ((await hasHostToday("host")) ? "/host/today" : "/host") : "/") : null;
  const tcBack = backTo ? await getTranslations("common") : null;
  const trep = fromHost ? null : await getTranslations("report");
  // S11a Part C: a live food page shows its menu (anyone) and "Order on WhatsApp" (signed-in residents).
  const menu = page.type === "food" && supabaseConfig() ? await loadPublicMenu(await createSupabaseServer(), page.code) : null;
  const tf = menu ? await getTranslations("food") : null;
  // S11b: a live service / made-at-home page shows what she offers and "Request / Order on WhatsApp".
  const catKind = page.type === "service" || page.type === "made" ? page.type : null;
  const catalog = catKind && supabaseConfig() ? await loadPublicCatalog(await createSupabaseServer(), page.code) : null;
  const tcat = catalog ? await getTranslations("catalog") : null;
  const today = indiaToday();
  const away = catalog ? isAway(catalog.away_until, today) : false;
  const awayText =
    catalog && away && tcat && catalog.away_until
      ? tcat("pubAway", { date: new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${catalog.away_until}T00:00:00Z`)) })
      : null;
  // Sold-out items can't be asked for here (she can still log one herself).
  const requestable = catalog ? catalog.items.filter((i) => i.kind !== "made" || i.lead !== null || (i.stock ?? 0) > 0) : [];
  const me = (menu || catalog) && user ? (viewer ?? (await accountOrGuest().catch(() => null))) : null;
  // profile.flat_no is already "B2-102"; without it, the tower alone (they add the flat in the sheet).
  const myFlat = me?.profile.flat_no ?? me?.profile.tower?.code ?? "";
  // S11a Part F: after a drop's "order by", its items can't be ordered here (the seller can still log one herself).
  const orderable = menu ? menu.items.filter((i) => i.left !== 0 && !i.closed) : [];
  // Follow (signed-in, not her own page): is this person following, and is the page theirs? Only their own row is readable.
  const followState =
    menu && me
      ? await createSupabaseServer().then(async (s) => {
          const [f, own] = await Promise.all([
            s.from("kitchen_follow").select("business_id").eq("business_id", page.id).maybeSingle(),
            s.from("business").select("id").eq("id", page.id).eq("owner_id", me.session.userId).maybeSingle(),
          ]);
          return own.data ? null : { following: !!f.data };
        })
      : null;

  return (
    <>
      <OpenCounter code={page.code} />
      {firstVisit && <LanguageBar />}
      <TopBar start={tc ? <BackLink href="/host" label={tc("back")} /> : backTo && tcBack ? <HistoryBack fallback={backTo} label={tcBack("back")} /> : undefined} />
      <main className="mx-auto max-w-lg pb-44">
        <Gallery
          photos={photos}
          title={page.name}
          empty={
            // R1: no photo → no picture box (approved look). The words stay, as one quiet line above the name.
            <p className="px-4 pt-3 text-small text-ink-3" data-testid="no-photo">{tlist("noPhoto")}</p>
          }
        />
        <div className={cn("space-y-5 px-4", photos.length > 0 ? "pt-4" : "pt-1")}>
          {!tc && <SafariHint />}
          <header>
            <p className={cn("inline-flex items-center gap-1.5 text-small font-semibold", categoryClasses[cardCat].ink)}>
              <CategoryIcon category={cardCat} className="size-4" />
              {category}
            </p>
            <div className="mt-1 flex items-start justify-between gap-3">
              <PageName code={page.code}>
                <h1 className="min-w-0 break-words font-display text-h1 text-ink">{page.name}</h1>
              </PageName>
              {!tc && <SaveHeart id={page.id} code={page.code} signedIn={!!user} back={pagePath(page.code, page.name)} />}
            </div>
            <PageStars trust={page.trust} />
            {host && <p className="mt-0.5 text-body text-ink-2">{t("by", { name: host })}</p>}
            <p className="mt-2 inline-flex items-center gap-1.5 text-body text-ink-2">
              <MapPin className="size-4 shrink-0 text-ink-3" aria-hidden />
              {place}
              <span aria-hidden className="text-ink-3">
                ·
              </span>
              {t("society")}
            </p>
            <PageFacts trust={page.trust} />
          </header>

          {when && (
            <section className="flex gap-3" data-testid="public-when">
              <Clock className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
              <div className="min-w-0">
                <h2 className="text-small font-semibold text-ink-2">{t("when")}</h2>
                <p className="break-words text-body-strong text-ink">{when}</p>
              </div>
            </section>
          )}

          <section className="flex gap-3">
            <Users className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <div className="min-w-0">
              <h2 className="text-small font-semibold text-ink-2">{t("forWhom")}</h2>
              <p className="text-body-strong text-ink">{audience}</p>
            </div>
          </section>

          {batches.length > 0 && (
            <section data-testid="public-batches">
              <h2 className="font-display text-h2 text-ink">{tb("title")}</h2>
              <ul className="mt-2 space-y-2">
                {batches.map((b) => (
                  <li key={`${b.name}-${b.start}`} className="rounded-card bg-surface p-4 shadow-card" data-testid="public-batch">
                    <p className="break-words text-body-strong text-ink">{b.name}</p>
                    <p className="mt-0.5 break-words text-small text-ink-2">
                      {batchWhen(b.days, b.start, b.end, whenLabels, b.day_times)} · {b.age_band === "adults" ? t("adults") : t("ages", { band: rangeText(b.age_band, b.age_band_to) })}
                    </p>
                    {b.new_from && <p className="mt-0.5 text-small font-semibold text-ink" data-testid="public-from">{tWhen("fromDay", { date: dayDate(b.new_from, locale) })}</p>}
                    <p className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="text-small text-ink-3">
                        {b.fee === 0 ? <span className="num-value text-h2 text-success-ink">{tr("free")}</span> : <><span className="num-value text-h2 text-ink">{formatINR(b.fee, locale)}</span> {tr(`perCycle.${b.cycle}`)}</>}
                      </span>
                      <span className={b.full || b.seats_left === 0 ? "text-small font-semibold text-warn-ink" : "text-small font-semibold text-success-ink"} data-testid="public-seats">
                        {b.full || b.seats_left === 0 ? tb("full") : tb("seatsLeft", { n: Math.max(b.seats_left, 0) })}
                      </span>
                    </p>
                    {twl && waitlists.has(openKey(b)) && (
                      <Link
                        href={waitlistPath(waitlists.get(openKey(b))!)}
                        prefetch={false}
                        className="pressable mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-card border-[1.5px] border-line bg-surface px-4 text-body font-semibold text-ink"
                        data-testid="join-waitlist"
                      >
                        {twl("join")}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tev && (
            <section data-testid="coming-up">
              <h2 className="font-display text-h2 text-ink">{tev("comingUp")}</h2>
              <ul className="mt-2 space-y-2">
                {comingUp.map((e) => (
                  <li key={e.id}>
                    <Link href={eventPath(e.id)} prefetch={false} className="pressable block rounded-card bg-surface p-4 shadow-card" data-testid="coming-up-event">
                      <span className="block text-small text-ink-2">{tev(`kind.${kindWord(e)}`)}</span>
                      <span className="block break-words text-body-strong text-ink">{e.name}</span>
                      <span className="mt-0.5 block break-words text-small text-ink-2">
                        {eventWhen(e, locale)} · {e.place === "home" ? tlist("tower", { code: e.tower ?? "" }) : tlist("clubhouse")}
                      </span>
                      <span className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className={`num-value text-h2 ${e.price === 0 ? "text-success-ink" : "text-ink"}`}>{e.price === 0 ? tlist("free") : formatINR(e.price, locale)}</span>
                        {e.seats_left !== null && <span className={`text-small font-semibold ${e.seats_left === 0 ? "text-warn-ink" : "text-success-ink"}`}>{e.seats_left === 0 ? tev("full") : tlist("seatsLeft", { count: e.seats_left })}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {menu && (
            <FoodMenu
              items={menu.items}
              fssaiNo={menu.fssai_no}
              drop={menu.drop}
              follow={followState && tf ? <FollowButton business={page.id} code={page.code} following={followState.following} labels={{ follow: tf("follow"), following: tf("following"), unfollow: tf("unfollow"), note: tf("followNote", { name: host ?? page.name }) }} /> : null}
            />
          )}

          {catalog && catKind && (
            <CatalogSection catalog={catalog} kind={catKind} host={host ?? page.name} tower={page.location_kind === "tower" ? page.tower : null} awayText={awayText} photoBase={supabaseConfig()?.url ?? null} pageId={page.id} />
          )}

          {page.bio && (
            <section>
              <h2 className="font-display text-h2 text-ink">{t("about")}</h2>
              <p className="mt-1 whitespace-pre-line break-words text-body text-ink-2">{page.bio}</p>
            </section>
          )}

          {states.length > 0 && (
            <section>
              {/* One fact per line, under a visible "Host states" heading (her words, attributed): the single
                  run-on line was hard to scan in sunlight (S7b audit). */}
              <div className="rounded-card bg-sand p-4">
                <h2 className="text-small font-semibold text-ink-2">{t("hostStatesN")}</h2>
                <ul className="mt-1 space-y-1 text-small text-ink" data-testid="host-states">
                  {states.map((st) => (
                    <li key={st}>{st}</li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {!tc && user && <RecommendButton id={page.id} back={pagePath(page.code, page.name)} />}

          <section className="space-y-2 border-t border-line pt-5">
            <ShareButtons url={url} name={page.name} source="wa" quiet />
          </section>

          <Link href="/" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
            {t("home")}
          </Link>
          {/* S7c: plain links to the legal pages (no JS). */}
          <nav aria-label={tl("footerLabel")} className="flex flex-wrap items-center gap-x-1 text-small text-ink-3" data-testid="legal-footer">
            <a href="/terms" className="inline-flex min-h-11 min-w-11 items-center justify-center px-1 underline underline-offset-4">{tl("footerTerms")}</a>
            <span aria-hidden>·</span>
            <a href="/privacy" className="inline-flex min-h-11 items-center px-1 underline underline-offset-4">{tl("footerPrivacy")}</a>
            <span aria-hidden>·</span>
            <a href="/contact" className="inline-flex min-h-11 items-center px-1 underline underline-offset-4">{tl("footerContact")}</a>
            <span aria-hidden>·</span>
            <a href="/host-agreement" className="inline-flex min-h-11 items-center px-1 underline underline-offset-4">{tl("footerHost")}</a>
            {/* S12a Part 6: quiet, at the very foot, far from the WhatsApp button. Not on the host's own preview. */}
            {!fromHost && trep && (
              <>
                <span aria-hidden>·</span>
                <a href={`/report/${page.code}`} className="inline-flex min-h-11 items-center px-1 underline underline-offset-4" data-testid="report-link">{trep("link")}</a>
              </>
            )}
          </nav>
        </div>
      </main>
      <StickyCTA
        action={
          catalog && tcat && catKind && requestable.length > 0 ? (
            away ? (
              <button type="button" disabled className="inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-ink-3/20 px-5 py-3 text-center text-body font-semibold text-ink-2" data-testid="catalog-request-away">
                <span className="break-words">{awayText}</span>
              </button>
            ) : user ? (
              <CatalogRequestButton
                label={tcat("pubCta", { kind: catKind })}
                sheet={{
                  kind: catKind,
                  code: page.code,
                  page: page.name,
                  host: host ?? "",
                  items: requestable.map((i) => ({ id: i.id, name: i.name, price: i.price, unit: i.unit, stock: i.stock, lead: i.lead })),
                  serves: catKind === "service" ? (catalog.serves_at ?? []) : [],
                  tower: page.location_kind === "tower" ? page.tower : null,
                  flat: myFlat,
                  today,
                }}
              />
            ) : (
              <Link
                href={`/signin?next=${encodeURIComponent(pagePath(page.code, page.name))}`}
                data-testid="signin-to-request"
                className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white"
              >
                <span className="break-words">{tcat("pubSignIn", { kind: catKind })}</span>
              </Link>
            )
          ) : menu && tf && orderable.length > 0 ? (
            user ? (
              <FoodOrderButton
                label={tf("pubOrder")}
                sheet={{
                  code: page.code,
                  page: page.name,
                  host: host ?? "",
                  items: orderable.map((i) => ({ id: i.id, name: i.name, price: i.price, unit: i.unit, left: i.left })),
                  flat: myFlat,
                  customLabel: tf("custom"),
                }}
              />
            ) : (
              <Link
                href={`/signin?next=${encodeURIComponent(pagePath(page.code, page.name))}`}
                data-testid="signin-to-order"
                className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white"
              >
                <span className="break-words">{tf("pubSignIn")}</span>
              </Link>
            )
          ) : first ? (
            <div className="space-y-1">
              <TrialButton
                label={tr2("cta", { when: slotShort(first, locale) })}
                signInHref={user ? null : `/signin?next=${encodeURIComponent(`${pagePath(page.code, page.name)}?trial=1`)}`}
                autoOpen={sp?.trial === "1"}
                sheet={{
                  batches: trials.batches,
                  firstBatch: first.batch,
                  host,
                  children: savedChildren,
                  hasPhone: Boolean(user?.phone),
                  mobileHref: `/trial/mobile?next=${encodeURIComponent(`${pagePath(page.code, page.name)}?trial=1`)}`,
                  locale,
                }}
              />
              {user && host && <ContactButton quiet code={page.code} label={tr2("orWhatsApp", { name: host })} />}
            </div>
          ) : user ? (
            <ContactButton code={page.code} label={page.type === "event" ? t("askWhatsApp") : host ? t("whatsapp", { name: host }) : t("whatsappNoName")} />
          ) : (
            <Link
              href={`/signin?next=${encodeURIComponent(pagePath(page.code, page.name))}`}
              data-testid="signin-to-message"
              className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white"
            >
              <span className="break-words">{page.type === "event" ? t("askWhatsApp") : host ? t("signInToMessage", { name: host }) : t("whatsappNoName")}</span>
            </Link>
          )
        }
        reassurance={catalog && tcat && requestable.length > 0 ? (away ? tcat("pubAwayNote") : tcat("pubNote", { name: host ?? "" })) : menu && tf && orderable.length > 0 ? tf("pubOrderNote", { name: host ?? "" }) : first ? tr2("reassure") : user ? t("whatsappReassure") : t("signInReassure")}
      />
    </>
  );
}
