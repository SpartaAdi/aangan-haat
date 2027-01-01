import { Clock, MessageCircle, Users } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { HistoryBack } from "@/components/aangan/HistoryBack";
import { loadAccount } from "@/lib/auth/account";
import { accountOrGuest } from "@/lib/auth/guard";
import { hasRequiredConsent } from "@/lib/consent";
import { hasHostToday } from "@/lib/host/load";
import { DOT, Dotted } from "@/components/aangan/Dotted";
import { Sign, SignQuiet } from "@/components/aangan/sign/Sign";
import { cn } from "@/lib/utils";
import { ShareButtons } from "@/components/aangan/ShareButtons";
import { StickyCTA } from "@/components/aangan/StickyCTA";
import { SafariHint } from "@/components/aangan/SafariHint";
import { TopBar } from "@/components/aangan/TopBar";
import { HindiOffer } from "@/components/aangan/HindiOffer";
import type { Locale } from "@/i18n/config";
import { loadPublicPage } from "@/lib/host/public";
import { shareKey } from "@/lib/host/share-facts";
import { labelsFrom, timingsLine, timingsValid } from "@/lib/host/timings";
import { HOST_STATE_KEYS, isOpenSource, pagePath, pageUrl, photoUrl, slugify, withSource } from "@/lib/host/rules";
import { formatINR } from "@/lib/rules/format";
import { appOrigin } from "@/lib/site";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer, getUser } from "@/lib/supabase/server";
import { loadWaitlistOpen } from "@/lib/waitlist/load";
import { TrialButton } from "@/components/aangan/trials/TrialButton";
import { loadMyChildren, loadTrialSlots } from "@/lib/trials/load";
import { trialWay } from "@/lib/trials/road";
import { orderWay } from "@/lib/host/order-road";
import { phoneKey } from "@/lib/trials/who";
import { soonest, type SavedChild } from "@/lib/trials/rules";
import { timeRange } from "@/lib/host/time-range";
import { pushMode, vapidPublicKey } from "@/lib/push/config";
import { Batches } from "./Batches";
import { BESIDE } from "./beside";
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
import { OpenCounter } from "./OpenCounter";

type Params = { params: Promise<{ code: string; slug?: string[] }>; searchParams?: Promise<Record<string, string | string[] | undefined>> };

export const dynamic = "force-dynamic";

/** The guest's "Order on WhatsApp": WhatsApp green like the button a signed-in neighbour gets, so it is one button before and after. */
const GUEST_ORDER = "pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-whatsapp px-5 py-3 text-center text-body font-semibold text-white";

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
 * Public host page S-09 (S4). No login to view, noindex, opens straight away from a shared link. Tower only, first name
 * only, never the flat. "WhatsApp <name>" needs any signed-in account; the number is fetched only on tap.
 * R3a: written for a neighbour who has never seen Aangan. Who, ages, days, price with its unit, tower and seats stand on
 * the first screen of a small phone; the one main button says what and when.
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
        <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
          {/* F2: the board stays up, turned quiet: no colour, no drawing, and the plain sentence on it. */}
          <SignQuiet kind={page.name} title={t("pausedTitle")} testId="sign-paused" />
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
    // A poster QR holds /p/<code>?s=qr: keep the source through the redirect so the open is counted. And ?trial, so that
    // someone on the way back from signing in still finds their trial when the host has just renamed the page.
    // F2: and ?order, for someone on the way back to their order.
    const { s, trial, order } = (await searchParams) ?? {};
    const to = pagePath(page.code, page.name) + (trial === "1" || trial === "send" ? `?trial=${trial}` : order === "1" ? "?order=1" : "");
    permanentRedirect(isOpenSource(s) ? withSource(to, s) : to);
  }

  const [origin, user, sp] = await Promise.all([appOrigin(), getUser(), searchParams]);
  // S10: a class page that offers free trials and has an open slot books one first; WhatsApp stands beside it.
  const supabase = page.type === "class" && supabaseConfig() ? await createSupabaseServer() : null;
  const trials = supabase ? await loadTrialSlots(supabase, page.code) : { offers: false, batches: [] };
  const first = trials.offers ? soonest(trials.batches) : null;
  // S13c: full classes whose host keeps a waitlist (ids only; nobody sees how many are waiting).
  const waitlists = supabase && (page.batches ?? []).some((b) => b.full || b.seats_left === 0) ? await loadWaitlistOpen(supabase, page.code) : new Map<string, string>();
  // R3a: the sheet opens for everybody. Its request goes out only for someone who has agreed and has a mobile.
  const [savedChildren, asker]: [SavedChild[], Awaited<ReturnType<typeof loadAccount>>] =
    first && user && supabase ? await Promise.all([loadMyChildren(supabase), loadAccount().catch(() => null)]) : [[], null];
  const agreed = asker !== null && !!asker.fullName?.trim() && hasRequiredConsent(asker.consents);
  const base = supabaseConfig()?.url ?? "";
  const photos = page.photos.map((p) => ({
    small: photoUrl(base, page.id, p.id, "small"),
    large: photoUrl(base, page.id, p.id, "large"),
    w: p.w,
    h: p.h,
  }));
  const host = page.host_first_name;
  const category = await categoryText(page);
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
  const [locale, tl, tr2] = await Promise.all([getLocale() as Promise<Locale>, getTranslations("legalDoc"), getTranslations("trial")]);
  // S13d1: what's coming up (the key is there only while events are On for this page).
  const comingUp = page.events ?? [];
  const tev = comingUp.length > 0 ? await getTranslations("event") : null;
  const cameraKey = page.type === "class" || page.type === "event" ? "camera" : "cameraWork";
  // Yes and No both shown (Aditya, 2 Dec): "Pets at home: No" is as useful to a parent as "Yes".
  // Old S4 test pages may hold a retired item ("separate_area"): skip anything not in today's list.
  const states = page.host_answers
    .filter((a) => (HOST_STATE_KEYS as readonly string[]).includes(a.key))
    .map((a) => ({ item: tStates(`items.${a.key === "camera" ? cameraKey : a.key}`), answer: a.yes ? tStates("yes") : tStates("no") }));
  const url = pageUrl(origin, page.code, page.name);
  // Opened from Your page's "See your page" (?from=host): a ← back to Your page. No ?s, so it is never counted.
  const fromHost = sp?.from === "host";
  const tc = await getTranslations("common");
  // S10c: signed in (and not from Your page) → a ← too: back inside the app, else Today (host view) or Home.
  const viewer = !fromHost && user ? await accountOrGuest().catch(() => null) : null;
  const backTo = viewer ? (viewer.profile.last_mode === "host" ? ((await hasHostToday("host")) ? "/host/today" : "/host") : "/") : null;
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
  // PLAN.md 19a: "You pay the host directly" on every page that shows a price, also while everything is sold out.
  const priced = batches.some((b) => b.fee > 0) || [...(menu?.items ?? []), ...(catalog?.items ?? [])].some((i) => (i.price ?? 0) > 0);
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

  const here = pagePath(page.code, page.name);
  const signIn = `/signin?next=${encodeURIComponent(here)}`;
  /** Who it's for and when, for pages that have no batches to say it. ★ R3a-b: with batches each says its own ages. */
  const facts = (
    <dl className="space-y-3">
      {when && (
        <div className="relative pl-8" data-testid="public-when">
          <dt className="text-small text-ink-2">
            <Clock className="absolute left-0 top-0.5 size-5 text-brand" aria-hidden />
            {t("when")}
          </dt>
          <dd className="break-words text-body-strong text-ink">{when}</dd>
        </div>
      )}
      <div className="relative pl-8">
        <dt className="text-small text-ink-2">
          <Users className="absolute left-0 top-0.5 size-5 text-brand" aria-hidden />
          {t("forWhom")}
        </dt>
        <dd className="text-body-strong text-ink">{audience}</dd>
      </div>
    </dl>
  );
  const askHost = host ? t("whatsapp", { name: host }) : t("whatsappNoName");
  const whatsappWord = t("whatsappWord");
  // The class (or the page's trials) can't be booked any more while someone was signing in for it: say so.
  const trialGone = !first && page.type === "class" && (sp?.trial === "1" || sp?.trial === "send");
  const firstDay = first ? `${dayDate(first.date, locale)} · ${timeRange(first.start)}` : "";
  const offers = batches.length > 0 || !!menu || !!catalog;

  return (
    <>
      <OpenCounter code={page.code} />
      <TopBar
        start={
          fromHost ? (
            <BackLink href="/host" label={tc("back")} />
          ) : backTo ? (
            <HistoryBack fallback={backTo} label={tc("back")} />
          ) : (
            // Someone who came from a WhatsApp link: whose page this is, and the way to the rest of it.
            <Link href="/" prefetch={false} className="pressable flex min-h-11 items-center font-display text-h2 text-ink">
              {tc("appName")}
            </Link>
          )
        }
      />
      <main className={cn("mx-auto max-w-lg", first ? "pb-48" : "pb-36")}>
        {/* F2: her painted sign on top (kind, name, who, where), and the photos of the room directly under it, like a
            shop's window under its awning. Without a photo there is no picture box and no "No photo yet". */}
        <div className="px-4 pt-1">
          <HindiOffer className="-mt-1" />
          <Sign
            type={page.type}
            category={page.category}
            code={page.code}
            kind={category}
            name={page.name}
            by={
              <>
                {host && (
                  <>
                    {t("by", { name: host })}
                    {DOT}
                  </>
                )}
                <span className="whitespace-nowrap">{place}</span>
              </>
            }
            heading
            // It settles once for someone who came by a link or a poster; inside the app the name travels from its card.
            hang={!fromHost && (!user || isOpenSource(typeof sp?.s === "string" ? sp.s : undefined))}
            wrapName={(name) => <PageName code={page.code}>{name}</PageName>}
            className={photos.length > 0 ? "sign--over" : undefined}
          />
          <Gallery photos={photos} title={page.name} className="overflow-hidden rounded-b-card" empty={null} />
        </div>
        <div className="space-y-5 px-4 pt-3">
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <PageStars trust={page.trust} />
              <PageFacts trust={page.trust} lead={t("society")} />
            </div>
            {!fromHost && <SaveHeart id={page.id} code={page.code} signedIn={!!user} back={here} />}
          </header>

          {trialGone && (
            <p role="status" className="rounded-card bg-brand-tint p-3 text-body font-semibold text-ink" data-testid="trial-gone">
              {tr2("problems.gone")}
            </p>
          )}

          {batches.length > 0 && <Batches batches={batches} waitlists={waitlists} />}
          {!offers && facts}
          {tev && (
            <section data-testid="coming-up">
              <h2 className="font-display text-h2 text-ink">{tev("comingUp")}</h2>
              <ul className="lines mt-1">
                {comingUp.map((e) => (
                  <li key={e.id}>
                    <Link href={eventPath(e.id)} prefetch={false} className="pressable flex items-start justify-between gap-x-4 py-3" data-testid="coming-up-event">
                      <span className="min-w-0 flex-1">
                        <span className="block text-small text-ink-2">{tev(`kind.${kindWord(e)}`)}</span>
                        <span className="block text-body-strong text-ink [overflow-wrap:anywhere]">{e.name}</span>
                        <span className="block break-words text-small text-ink-2">
                          {eventWhen(e, locale)} · {e.place === "home" ? tlist("tower", { code: e.tower ?? "" }) : tlist("clubhouse")}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className={`num-value block text-h2 ${e.price === 0 ? "text-success-ink" : "text-ink"}`}>{e.price === 0 ? tlist("free") : formatINR(e.price, locale)}</span>
                        {e.seats_left !== null && <span className={`block text-small font-semibold ${e.seats_left === 0 ? "text-warn-ink" : "text-success-ink"}`}>{e.seats_left === 0 ? tev("full") : tlist("seatsLeft", { count: e.seats_left })}</span>}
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

          {!fromHost && <SafariHint />}
          {offers && batches.length === 0 && facts}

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
              <h2 className="font-display text-h2 text-ink">{t("hostStatesN")}</h2>
              <ul className="mt-1 space-y-1 text-body text-ink-2" data-testid="host-states">
                {states.map((st) => (
                  <li key={st.item}>
                    {tStates("answer", { item: st.item, answer: "" }).trimEnd()} <span className="font-semibold text-ink">{st.answer}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!fromHost && user && <RecommendButton id={page.id} back={here} />}

          <section className="space-y-2 border-t border-line pt-5">
            <ShareButtons url={url} name={page.name} source="wa" slim />
            <Link href="/" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
              {t("home")}
            </Link>
          </section>
          {/* S7c: plain links to the legal pages (no JS). */}
          <nav aria-label={tl("footerLabel")} className="-mx-1 flex flex-wrap items-center gap-x-3 text-small text-ink-3" data-testid="legal-footer">
            <a href="/terms" className="inline-flex min-h-11 min-w-11 items-center px-1 underline underline-offset-4">{tl("footerTerms")}</a>
            <a href="/privacy" className="inline-flex min-h-11 items-center px-1 underline underline-offset-4">{tl("footerPrivacy")}</a>
            <a href="/contact" className="inline-flex min-h-11 items-center px-1 underline underline-offset-4">{tl("footerContact")}</a>
            <a href="/host-agreement" className="inline-flex min-h-11 items-center px-1 underline underline-offset-4">{tl("footerHost")}</a>
            {/* S12a Part 6: quiet, at the very foot, far from the WhatsApp button. Not on the host's own preview. */}
            {trep && (
              <a href={`/report/${page.code}`} className="inline-flex min-h-11 items-center px-1 underline underline-offset-4" data-testid="report-link">{trep("link")}</a>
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
                autoOpen={sp?.order === "1"}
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
              // F2 (A21): a guest's button says what it is for. Sign-in stays on the way (it keeps hosts' numbers from
              // strangers) and brings them back here with the sheet open.
              <Link href={orderWay(here)} data-testid="signin-to-request" className={GUEST_ORDER}>
                <MessageCircle className="size-5 shrink-0" aria-hidden />
                <span className="break-words">{tcat("pubCta", { kind: catKind })}</span>
              </Link>
            )
          ) : menu && tf && orderable.length > 0 ? (
            user ? (
              <FoodOrderButton
                autoOpen={sp?.order === "1"}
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
              <Link href={orderWay(here)} data-testid="signin-to-order" className={GUEST_ORDER}>
                <MessageCircle className="size-5 shrink-0" aria-hidden />
                <span className="break-words">{tf("pubOrder")}</span>
              </Link>
            )
          ) : first ? (
            <div className="flex flex-wrap gap-2">
              <TrialButton
                href={trialWay(here, "1", !!user)}
                autoOpen={sp?.trial === "1" || sp?.trial === "send"}
                sheet={{
                  page: { code: page.code, name: page.name, to: here },
                  batches: trials.batches,
                  firstBatch: first.batch,
                  host,
                  children: savedChildren,
                  who: asker ? phoneKey(asker.session.userId) : null,
                  agreed,
                  ready: agreed && !!asker?.phone,
                  arrived: sp?.trial === "send",
                  alerts: { mode: pushMode(), publicKey: vapidPublicKey() },
                  locale,
                }}
              >
                <span className="text-body leading-tight">{tr2("book")}</span>
                <span className="mt-0.5 text-small leading-tight">
                  <Dotted text={firstDay} />
                </span>
              </TrialButton>
              {user ? (
                <ContactButton beside={whatsappWord} code={page.code} label={askHost} />
              ) : (
                <Link href={signIn} className={BESIDE} aria-label={askHost} data-testid="signin-to-message">
                  <MessageCircle className="size-5 shrink-0" aria-hidden />
                  <span>{whatsappWord}</span>
                </Link>
              )}
            </div>
          ) : user ? (
            <ContactButton code={page.code} label={page.type === "event" ? t("askWhatsApp") : askHost} />
          ) : (
            <Link
              href={signIn}
              data-testid="signin-to-message"
              className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white"
            >
              <span className="break-words">{page.type === "event" ? t("askWhatsApp") : host ? t("signInToMessage", { name: host }) : t("whatsappNoName")}</span>
            </Link>
          )
        }
        reassurance={catalog && tcat && requestable.length > 0 ? (away ? tcat("pubAwayNote", { name: host ?? "" }) : user ? tcat("pubNote", { name: host ?? "" }) : tcat("pubGuestNote", { kind: catKind ?? "made", name: host ?? "" })) : menu && tf && orderable.length > 0 ? (user ? tf("pubOrderNote", { name: host ?? "" }) : tf("pubGuestNote", { name: host ?? "" })) : first ? (user ? tr2("reassure") : tr2("reassureGuest")) : user ? t("whatsappReassure") : t(priced ? "signInPay" : "signInReassure")}
      />
    </>
  );
}
