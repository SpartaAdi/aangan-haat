import { withWords } from "@/i18n/words";
import { CalendarDays, CalendarOff, Camera, ClipboardList, Clock, FileCheck2, FileText, Gift, IndianRupee, LifeBuoy, PauseCircle, Pencil, Plus, QrCode, RotateCcw, ShieldCheck, Sparkles, Trash2, Users, XCircle } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ModePill } from "@/components/aangan/ModePill";
import { comingFestival } from "@/lib/host/festivals";
import { loadFeatures, toolReason } from "@/lib/host/features";
import { EditList, type EditRow } from "@/components/aangan/EditList";
import { IdeasCard } from "@/components/aangan/IdeasCard";
import { NeedHelp } from "@/components/aangan/NeedHelp";
import { NewTag } from "@/components/aangan/NewTag";
import { ListingCardView } from "@/components/aangan/ListingCardView";
import { PasskeyOfferSlot } from "@/components/aangan/PasskeyOfferSlot";
import { PhotoSending } from "@/components/aangan/onboarding/PhotoSending";
import { ListRow } from "@/components/aangan/ListRow";
import { SeeMore } from "@/components/aangan/SeeMore";
import { ToolOffer } from "@/components/aangan/tools/ToolOffer";
import { MySign } from "@/components/aangan/sign/MySign";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import type { Account } from "@/lib/auth/account";
import { accountOrGuest } from "@/lib/auth/guard";
import { PAGE_COOKIE, hasHostToday, loadChecklist, loadHostPages, type HostPageItem, loadMyPages, loadOpensWeek, loadPublishBlock, pickPage, type MyPage } from "@/lib/host/load";
import { feesDoor } from "@/lib/host/work";
import { labelsFrom, timingsLine } from "@/lib/host/timings";
import { dayDate } from "@/lib/attendance/format";
import { indiaToday } from "@/lib/attendance/rules";
import { batchWhen, newTimesFrom, type DayTimes, type TimesBefore } from "@/lib/roster/format";
import { loadBatchTimes, loadRosterCounts } from "@/lib/roster/load";
import { pagePath, pageUrl } from "@/lib/host/rules";
import { TYPE_TO_CARD_CATEGORY } from "@/lib/onboarding/catalog";
import { loadSetup } from "@/lib/onboarding/save";
import { appOrigin } from "@/lib/site";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadMyUpis } from "@/lib/host/upi";
import { loadHostTitle } from "@/lib/trust/load";
import { loadFoodStatus, loadMenu } from "@/lib/food/load";
import { loadCatalogMine } from "@/lib/catalog/load";
import { loadFlatView } from "@/lib/verification/load";
import { DraftState } from "./DraftState";
import { LiveNow, ReadyNote } from "./GoLive";
import { HidePage } from "./HidePage";
import { LiveCard, MonthPart, OpensPart, PageChips } from "./PageCard";
import { reopenPage } from "./pages/actions";
import { fixPageLocation } from "./actions";

export const metadata = { title: "My page" };
// Links below are not prefetched: on a ₹12k phone the page must stay under the 170 KB JS budget
// (prefetching /profile/flat + the resident layout pushed it to 171.5 KB). They load on tap instead.

const card = "rounded-card bg-surface p-4 shadow-card";
const link = "pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4";
/** What set-up and "What's left" ask for: on a draft an empty one stands there, not also under "What you've filled in". */
const ASKED = new Set(["edit-photos", "edit-bio", "edit-when", "edit-states", "edit-menu", "edit-fssai", "edit-declaration", "edit-catalog"]);
/** One login runs up to three pages (Aditya, 10 Dec). */
const MAX_PAGES = 3;

/**
 * My page, the third tab (S-06; R2a's first new shape). Its state first: live (share it), a draft (R4a: "What's left" with
 * one button, "Sent for checking", or Aditya's note with "Go live"), or paused / taken down with the reason. Then this month, what neighbours see, and the page's settings. The database
 * decides what's done on a draft (business_checklist). Help, tips and the account are on More; the resident view is one
 * tap in the top bar. A host with only events has no bottom bar, so this screen keeps her doors to help and More.
 */
async function HostPage({ searchParams }: { searchParams: Promise<{ reopened?: string; live?: string; oops?: string }> }) {
  const { reopened, live, oops } = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host");
  const supabase = await createSupabaseServer();
  // S6c: every page of this login; the one being worked on is the chosen one (switcher), else the first.
  const pages = await loadMyPages(supabase);
  const page = pickPage(pages, (await cookies()).get(PAGE_COOKIE)?.value);
  if (!page) redirect("/onboarding/host");
  // S7d: a closed page shows only that it's closed, when it goes for good, and Open again.
  if (page.closed_at) return <ClosedPage page={page} pages={pages} account={account} />;
  const [t, tp, tf, tw, locale, flat, check, origin, opens, tr, roster, batchTimes, tm, hostPages, features, bar, upis, setup, block] = await Promise.all([
    getTranslations("draft"),
    getTranslations("page"),
    getTranslations("flat"),
    getTranslations("when"),
    getLocale(),
    loadFlatView(account),
    loadChecklist(supabase, page.id),
    appOrigin(),
    page.status === "live" ? loadOpensWeek(supabase, page.id) : Promise.resolve(null),
    getTranslations("roster"),
    page.type === "class" ? loadRosterCounts(supabase, page.id) : Promise.resolve(null),
    page.type === "class" ? loadBatchTimes(supabase, page.id) : Promise.resolve([]),
    getTranslations("myPages"),
    // S7c: a never-published draft with no students can be deleted from here too, any page but a paused one closed (the
    // database decides). Fail soft: this only decides whether the two links show, so it must never take the screen down.
    page.status !== "paused" ? loadHostPages(supabase).catch((): HostPageItem[] => []) : Promise.resolve([]),
    // R4b: the poster and the special menu stand here while they are On.
    loadFeatures(),
    hasHostToday(account.profile.last_mode),
    loadMyUpis(supabase),
    // R4a: what this draft still needs from her, and what waits for Aditya. Asked only for a draft.
    page.status === "draft" ? loadSetup(supabase).then((all) => all.find((s) => s.id === page.id) ?? null) : Promise.resolve(null),
    page.status === "draft" ? loadPublishBlock(supabase) : Promise.resolve(null),
  ]);
  const [tx, thT, trat, ratingsTitle, tl, tfee] = await Promise.all([getTranslations("extraTools"), getTranslations("hostTrials"), getTranslations("hostTrust"), loadHostTitle(page), getTranslations("listing"), getTranslations("fees")]);
  // S11a: a food page's FSSAI number, declaration and menu (Part B). Other pages skip these calls.
  const [food, menu, tfood] = await Promise.all([
    page.type === "food" ? loadFoodStatus(supabase, page.id) : Promise.resolve(null),
    page.type === "food" ? loadMenu(supabase, page.id) : Promise.resolve([]),
    getTranslations("food"),
  ]);
  // S11b: a service / made-at-home page's items (and Away). Other pages skip the call.
  const catKind = page.type === "service" || page.type === "made" ? page.type : null;
  const [cat, tcat] = await Promise.all([catKind ? loadCatalogMine(supabase, page.id) : Promise.resolve(null), getTranslations("catalog")]);
  const tn = await getTranslations("pageName");
  const catOn = cat ? cat.items.filter((i) => i.on).length : 0;
  const catCount = cat?.items.length ? tcat("itemsCount", { on: catOn, off: cat.items.length - catOn }) : undefined;
  const menuOn = menu.filter((m) => m.on).length;
  const flatTower = account.profile.flat_status === "verified" ? account.profile.tower?.code : undefined;
  const towerFix =
    flatTower && page.location_kind === "tower" && page.tower?.code && page.tower.code !== flatTower ? { page: page.tower.code, flat: flatTower } : null;
  const canDelete = hostPages.some((p) => p.id === page.id && p.can_delete);
  // S10d: the same rule as Your pages (S7d): not a deletable draft, not paused by Aangan, not closed.
  const canClose = hostPages.some((p) => p.id === page.id && !p.closed_at && !p.can_delete && p.status !== "paused");
  // S6b round 1 (Aditya): a class page's times live only on its batches. With a batch, "When" shows the batches'
  // times and opens Batches and students; the page's own When text is no longer used.
  const whenLabels = labelsFrom((k, v) => tw(k as never, v as never));
  const newDay = (d: string | null) => d && tw("fromDay", { date: dayDate(d, locale) });
  const batchLine = (b: { name: string; days: number[]; start_time: string; end_time: string; day_times: DayTimes | null; times_before: TimesBefore | null }) => [b.name, batchWhen(b.days, b.start_time, b.end_time, whenLabels, b.day_times), newDay(newTimesFrom(b, indiaToday()))].filter(Boolean).join(" · ");
  const fromBatches = batchTimes.length > 0;
  const whenHref = fromBatches ? "/host/students" : "/host/when";
  const url = pageUrl(origin, page.page_code, page.name);
  const why = page.stop_reason ?? page.status_reason;
  const reason = why ? tp(`reason.${why}`) : null;
  // S12a Part 6: paused by a report → say so plainly; never who reported. Only asked when the page is paused.
  const reportHold = page.status === "paused" ? (await supabase.rpc("page_report_hold", { p_business: page.id })).data === true : false;
  const trep = reportHold ? await getTranslations("report") : null;

  const photosNote = check
    ? [check.photos_live ? tp("photosLive", { n: check.photos_live }) : null, check.photos_pending ? tp("photosPending", { n: check.photos_pending }) : null, check.photos_rejected ? tp("photosRejected", { count: check.photos_rejected }) : null]
        .filter(Boolean)
        .join(" · ") || undefined
    : undefined;

  // Live or paused (Aditya, 4 Dec): the checklist gives way to "Edit your page" — what's saved now + Change.
  const dateFmt = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  const whenText = fromBatches
    ? batchTimes.length === 1
      ? batchLine(batchTimes[0]!)
      : tp("whenBatchesMore", { first: batchLine(batchTimes[0]!), n: batchTimes.length - 1 })
    : page.timings
      ? timingsLine(page.timings, whenLabels)
      : (page.timings_note ?? "");

  const bioLine = page.bio?.trim().split(/\n/)[0]?.trim() ?? "";
  // S10: "Free first class: On/Off" (class pages only).
  const trialRow =
    page.type === "class"
      ? ((await supabase.from("business").select("offers_trial").eq("id", page.id).maybeSingle()).data as { offers_trial: boolean } | null)
      : null;
  const notAdded = tp("notAdded");
  // R4b · one offer at most: a festival before a special menu, else a poster for a page that is opened from her links.
  const isNew = (k: "special_menu" | "poster") => features.tools[k]?.fresh && <NewTag className="ml-2">{tx("new")}</NewTag>;
  const festival = page.type === "food" && page.status === "live" ? comingFestival(indiaToday()) : null;
  const menuAsk = festival ? await toolReason(features, "special_menu", page.id) : null;
  const posterAsk = page.status === "live" && !menuAsk ? await toolReason(features, "poster", page.id) : null;
  const offer = menuAsk ? (
    <ToolOffer tool="special_menu" from="page" title={tx("ask.special_menu.title", { festival: tx(`festival.${festival!}`) })} body={tx("ask.special_menu.body")} first="/host/food/drop" target={page.id} />
  ) : posterAsk ? (
    <ToolOffer tool="poster" from="page" title={tx("ask.poster.title", { n: Number(posterAsk.n) })} body={tx("ask.poster.body")} first="/host/poster" target={page.id} />
  ) : null;
  const tm1 = page.type === "event" && page.status !== "draft" && features.has.events ? await getTranslations("hostMore") : null;
  // "Add your first batch · Optional" on a page without one (also on a draft, until set-up asks for it in R4a).
  const batchesRow: EditRow = {
    icon: <Users aria-hidden />,
    label: roster?.batches === 0 ? tr("nudge") : tp("batchesRow"),
    value: roster?.batches === 0 ? tr("nudgeNote") : [tr("cardCountN", { batches: roster?.batches ?? 0, students: roster?.students ?? 0 }), whenText].filter(Boolean).join(" · ").replaceAll(" · ", "\u00a0· "),
    whole: true,
    href: "/host/students",
    testId: "batches-card",
  };
  const editRows: EditRow[] = [
    // S13d1: an event page has no Today and no bottom bar yet, so its events open from here.
    ...(tm1 ? [{ icon: <CalendarDays aria-hidden />, label: tm1("eventsRow"), value: tm1("eventsNote"), empty: false, href: "/host/events", testId: "edit-events" }] : []),
    // S11a: a food page's menu sits first; its FSSAI number is fixed once live (changes go through Need help).
    ...(page.type === "food"
      ? [
          { icon: <ClipboardList aria-hidden />, label: tfood("menuCard"), value: menu.length ? tfood("menuCount", { on: menuOn, off: menu.length - menuOn }) : notAdded, empty: !menu.length, href: "/host/food/menu", testId: "edit-menu" },
          { icon: <FileText aria-hidden />, label: tfood("rowFssai"), value: food?.fssai_no ?? notAdded, empty: !food?.fssai_no, href: "/host/food/fssai", testId: "edit-fssai" },
          // R4a (PLAN.md 19b): the six lines she ticked, with the day.
          { icon: <FileCheck2 aria-hidden />, label: tfood("rowDecl"), value: food?.declared_at ? tfood("declDone", { date: dateFmt.format(new Date(food.declared_at)) }) : notAdded, empty: !food?.declared_at, href: "/host/food/declaration", testId: "edit-declaration" },
          // S11a Part F (Q6): festive / weekly menus live here, on Your page; the host home keeps its 3 tiles.
          // R4b: while that tool is On. The tiffin list is on Orders, where its customers are.
          ...(page.status === "live" && features.on.special_menu ? [{ icon: <Sparkles aria-hidden />, label: <>{tfood("dropCard")}{isNew("special_menu")}</>, value: tfood("dropCardNote"), empty: false, href: "/host/food/drop", testId: "edit-drop" }] : []),
        ]
      : []),
    // S11b: what she offers (and where, for services) sits first; Away under it.
    ...(catKind
      ? [
          { icon: <ClipboardList aria-hidden />, label: tcat("listTitle", { kind: catKind }), value: catCount ?? notAdded, empty: !catOn, href: "/host/catalog", testId: "edit-catalog" },
          {
            icon: <CalendarOff aria-hidden />,
            label: tcat("awayTitle"),
            value: cat?.away_until ? tcat("awayOn", { date: dateFmt.format(new Date(`${cat.away_until}T12:00:00+05:30`)) }) : tcat("awayOff"),
            empty: false,
            href: "/host/catalog/away",
            testId: "edit-away",
          },
        ]
      : []),
    { icon: <Camera aria-hidden />, label: tp("editPhotos"), value: photosNote ?? tp("noPhotos"), empty: !photosNote, href: "/host/photos", testId: "edit-photos" },
    { icon: <FileText aria-hidden />, label: tp("editBio"), value: bioLine || notAdded, empty: !bioLine, href: "/host/bio", testId: "edit-bio" },
    // S9c V-12: a class page's times live on its batches only: one row, how many and when, and it opens Students.
    // Without a batch, neighbours see the times she wrote herself: that line stands beside "Add your first batch".
    ...(roster ? [batchesRow] : []),
    ...(roster && (fromBatches || !whenText)
      ? []
      : [{ icon: <Clock aria-hidden />, label: tp("editWhen"), value: whenText || notAdded, empty: !whenText, href: roster ? "/host/students" : whenHref, testId: "edit-when" }]),
    {
      icon: <ShieldCheck aria-hidden />,
      label: tp("editStatesN"),
      value: page.host_states_at ? tp("statesOn", { date: dateFmt.format(new Date(page.host_states_at)) }) : notAdded,
      empty: !page.host_states_at,
      href: "/host/states",
      testId: "edit-states",
    },
    ...(trialRow
      ? [{ icon: <Gift aria-hidden />, label: thT("switchTitle"), value: trialRow.offers_trial ? thT("on") : thT("off"), empty: !trialRow.offers_trial, href: "/host/trial", testId: "edit-trial" }]
      : []),
  ];
  const published = page.status !== "draft";
  const upi = upis.find((u) => u.id === page.id)?.upi_id ?? null;
  const openPages = pages.filter((p) => !p.closed_at).length;
  const firstWord = (account.fullName ?? "").trim().split(/\s+/)[0] ?? "";
  const cardView = (
    <ListingCardView
      t={tl}
      title={page.name}
      // First name only, exactly as neighbours see it on the public page.
      hostName={firstWord}
      category={TYPE_TO_CARD_CATEGORY[page.type]}
      place={page.location_kind === "clubhouse" ? { kind: "clubhouse" } : { kind: "tower", code: page.tower?.code ?? "" }}
    />
  );

  return (
    <>
      <TopBar main title={t("bar")} action={<ModePill account={account} />} />
      <main className="mine tab-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        {pages.length > 1 && <PageChips pages={pages} at={page.id} />}

        {/* F2: her own sign first, as neighbours see it, and one pencil: the name. */}
        <MySign page={page} first={firstWord} size="small" testId="my-sign">
          <Link href="/host/name" prefetch={false} aria-label={tn("edit")} className="pressable absolute top-2 right-2 grid size-11 place-items-center rounded-pill border border-black/10 bg-surface text-ink shadow-card" data-testid="edit-name">
            <Pencil className="size-5" aria-hidden />
          </Link>
        </MySign>

        {reopened === "1" && page.status === "draft" && (
          <p className="text-body font-semibold text-success-ink" role="status" data-testid="page-reopened">
            {tm("reopened")}
          </p>
        )}

        {page.status === "paused" && (
          <section className={card} data-testid="page-paused" aria-live="polite">
            <p className="flex items-center gap-2 text-body font-semibold text-warn-ink">
              <PauseCircle className="size-5 shrink-0" aria-hidden />
              {trep ? trep("hostPausedTitle") : tp("pausedTitle")}
            </p>
            <p className="mt-1 text-body text-ink-2" data-testid={trep ? "page-paused-report" : undefined}>
              {trep ? trep("hostPausedBody") : tp("pausedBody", { reason: reason ?? "" })}
            </p>
            {trep && (
              <a href="/contact" className="pressable mt-1 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
                {trep("complaints")}
              </a>
            )}
            {page.status_note && <p className="mt-1 break-words text-body text-ink">{tp("note", { note: page.status_note })}</p>}
            <Link href="/profile/help#ask" prefetch={false} className="pressable mt-2 inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="ask-about">
              <LifeBuoy className="size-4 shrink-0" aria-hidden />
              {tp("askAbout")}
            </Link>
          </section>
        )}

        {page.status === "draft" && reason && (
          <section className={card} data-testid="page-unpublished" aria-live="polite">
            <p className="text-body font-semibold text-danger">{tp("unpublishedTitle")}</p>
            <p className="mt-1 text-body text-ink-2">{tp(page.stop_reason ? "unpublishedStop" : "unpublishedBody", { reason })}</p>
            {page.status_note && <p className="mt-1 break-words text-body text-ink">{tp("note", { note: page.status_note })}</p>}
            <Link href="/profile/help#ask" prefetch={false} className="pressable mt-2 inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="ask-about">
              <LifeBuoy className="size-4 shrink-0" aria-hidden />
              {tp("askAbout")}
            </Link>
          </section>
        )}

        {page.status === "live" && live === page.id && <LiveNow page={page} on="page" />}
        {page.status === "live" && live !== page.id && (
          <LiveCard
            page={page}
            url={url}
            see={`${pagePath(page.page_code, page.name)}?from=host`}
            opens={opens ? opens.qr + opens.wa : null}
            away={cat?.away_until ? tcat("awayOn", { date: dateFmt.format(new Date(`${cat.away_until}T12:00:00+05:30`)) }) : null}
          />
        )}
        {setup && (setup.ready && !setup.was_live && !block ? <ReadyNote page={page} name={firstWord} named={false} on="page" oops={oops} /> : <DraftState page={page} state={setup} block={page.stop_reason ? (block ?? "stopped") : block} reasons={{ flat: flat.state === "rejected" || flat.state === "expired" ? tf(`status.${flat.state}`) : null, fssai: food?.fssai_status === "rejected" && food.reason ? tfood("statusRejected", { reason: tfood(`reason.${food.reason}`) }) : null, photos: setup.photos_rejected ? tp("photosRejected", { count: setup.photos_rejected }) : null }} />)}
        {!published && <PhotoSending pages={pages.filter((p) => p.status === "draft").map((p) => p.id)} />}

        {/* S10c Q1: a page whose tower isn't the host's confirmed flat. Never fixed silently: one tap, then gone. */}
        {towerFix && (
          <section className={card} data-testid="tower-fix" aria-live="polite">
            <p className="text-body font-semibold text-ink">{tp("towerFix.title", towerFix)}</p>
            <form action={fixPageLocation} className="mt-3 flex flex-wrap gap-2">
              <Button type="submit" name="to" value="mine" data-testid="tower-fix-mine">
                {tp("towerFix.useMine", { flat: towerFix.flat })}
              </Button>
              <Button type="submit" name="to" value="clubhouse" variant="secondary" data-testid="tower-fix-clubhouse">
                {tp("towerFix.clubhouse")}
              </Button>
            </form>
          </section>
        )}

        {published && (
          <>
            {page.type !== "event" && (
              <MonthPart page={page}>
                {opens && <OpensPart qr={opens.qr} wa={opens.wa} />}
                {/* S13e: totals and her own milestones; no link while that screen would be empty. */}
                <p className="flex flex-wrap gap-x-5">
                  <Link href="/host/insights" prefetch={false} className={link} data-testid="insights-card">
                    {tp("wholeMonth")}
                  </Link>
                  {ratingsTitle && (
                    <Link href="/host/ratings" prefetch={false} className={link} data-testid="ratings-card">
                      {trat(ratingsTitle)}
                    </Link>
                  )}
                </p>
              </MonthPart>
            )}
            {page.type === "event" && opens && <OpensPart qr={opens.qr} wa={opens.wa} />}
            {!live && offer}
          </>
        )}
        {/* R4b: on a wide screen the second column (src/app/wide.css). */}
        <div className="mine-side space-y-4">
          {published ? (
            <EditList title={tp("neighboursSee")} rows={editRows}>
              <SeeMore label={tp("cardLook")} testId="card-look">
                {cardView}
              </SeeMore>
            </EditList>
          ) : (
            <>
              {/* What she has filled in, each part one tap away. What is missing stands above, once. */}
              <EditList title={tp("filledIn")} rows={editRows.filter((r) => !(r.empty && ASKED.has(r.testId ?? "")) && !(r.testId === "batches-card" && setup?.left.includes("first")))}>
                <SeeMore label={tp("cardLook")} testId="card-look">
                  {cardView}
                </SeeMore>
              </EditList>
              <p className="text-small text-ink-3">{t("saved")}</p>
            </>
          )}

          <section data-testid="page-settings">
            <h2 className="font-display text-h2 text-ink">{tp("settings")}</h2>
            <ul className="lines">
              {page.type !== "event" && <ListRow href={feesDoor(page.id)} icon={<IndianRupee aria-hidden />} title={tfee("upiTitle")} note={upi ? <span className="break-all">{upi}</span> : notAdded} soft={!upi} data-testid="edit-upi" />}
              {page.status === "live" && features.on.poster && <ListRow href="/host/poster" icon={<QrCode aria-hidden />} title={<>{tp("poster")}{isNew("poster")}</>} note={tp("posterNote")} data-testid="poster-link" />}
            </ul>
            {openPages < MAX_PAGES ? (
              <p>
                <Link href="/onboarding/host?s=1&new=1" prefetch={false} className={link} data-testid="add-page">
                  <Plus className="size-5 shrink-0" aria-hidden />
                  {tp("addPage")}
                </Link>
                <span className="block text-small text-ink-3">{tp("addPageNote", { max: MAX_PAGES })}</span>
              </p>
            ) : (
              <p className="text-small text-ink-3">{tm("max", { max: MAX_PAGES })}</p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-x-5">
              <Link href="/host/pages" prefetch={false} className={link} data-testid="my-pages-link">
                {tm("profileRow")}
              </Link>
              {/* S10d: it opens the same 90-day confirm box on Your pages. */}
              {canClose && (
                <Link href={`/host/pages?close=${page.id}#close-confirm`} prefetch={false} className={link} data-testid="page-close-link">
                  {tm("close")}
                </Link>
              )}
              {canDelete && (
                <Link href={`/host/pages?del=${page.id}`} prefetch={false} className={`${link} text-danger`} data-testid="draft-delete">
                  <Trash2 className="size-4 shrink-0" aria-hidden />
                  {tm("delete")}
                </Link>
              )}
              {page.status === "live" && <HidePage />}
            </div>
          </section>
        </div>

        {/* S9c V-8: ideas and kits while there is still something to choose; on a live page they are under More. */}
        {!published && <IdeasCard host />}
        {/* While she is setting up, help stands on this screen too; later it is on Today and under More. */}
        {bar ? !published && <NeedHelp write className="w-full" /> : <NoBarDoors more={t("profile")} />}
        {/* Right after "Go live" only Share stands here. */}
        {!live && <PasskeyOfferSlot userId={account.session.userId} />}
      </main>
    </>
  );
}

/** Help, and More, for a host whose pages are all events: she has no bottom bar. */
function NoBarDoors({ more }: { more: string }) {
  return (
    <div className="space-y-2">
      <NeedHelp write className="w-full" />
      <p className="text-center">
        <Link href="/host/more" prefetch={false} className={`${link} min-w-11 justify-center px-2`} data-testid="page-more-link">
          {more}
        </Link>
      </p>
    </div>
  );
}

/** S7d: My page when the page being worked on is closed. Nothing else to do here but open it again or go to another. */
async function ClosedPage({ page, pages, account }: { page: MyPage; pages: MyPage[]; account: Account }) {
  const [t, tm, locale, bar] = await Promise.all([getTranslations("draft"), getTranslations("myPages"), getLocale(), hasHostToday(account.profile.last_mode)]);
  const dateFmt = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  // India has no daylight saving: 90 × 24 h later is the IST date the nightly job deletes it.
  const gone = dateFmt.format(new Date(new Date(page.closed_at!).getTime() + 90 * 24 * 60 * 60 * 1000));
  return (
    <>
      <TopBar main title={t("bar")} action={<ModePill account={account} />} />
      <main className="tab-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        {pages.length > 1 && <PageChips pages={pages} at={page.id} />}
        <section className={card} data-testid="page-closed">
          <p className="flex items-center gap-2 font-display text-h2 text-ink">
            <XCircle className="size-6 shrink-0 text-ink-3" aria-hidden />
            {tm("closedTitle")}
          </p>
          <p className="mt-1 break-words text-body-strong text-ink">{page.name}</p>
          <p className="mt-1 text-body text-ink-2">{page.stop_reason ? tm("closedBodyStopped") : tm("closedBody", { gone })}</p>
          <form action={reopenPage.bind(null, page.id)} className="mt-3">
            <Button type="submit" variant="secondary" data-testid="page-reopen">
              <RotateCcw aria-hidden />
              {tm("reopen")}
            </Button>
          </form>
        </section>
        <p>
          <Link href="/host/pages" prefetch={false} className={link} data-testid="my-pages-link">
            {tm("profileRow")}
          </Link>
        </p>
        {!bar && <NoBarDoors more={t("profile")} />}
      </main>
    </>
  );
}

export default withWords("app/host/page", HostPage);
