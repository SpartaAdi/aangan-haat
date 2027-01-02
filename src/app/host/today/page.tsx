import { withWords } from "@/i18n/words";
import { ChevronRight, Info, IndianRupee, MessageCircle, Share2, UserRound } from "lucide-react";
import { randomUUID } from "node:crypto";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { PageLink } from "@/components/aangan/PageLink";
import { HelpButton } from "@/components/aangan/HelpButton";
import { ModePill } from "@/components/aangan/ModePill";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate, weekdayName } from "@/lib/attendance/format";
import { loadDayBatches, loadHostNotices } from "@/lib/attendance/load";
import { addDays, firstName, indiaMinutes, indiaToday, weekday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadCatalogJobs, loadCatalogMine, loadCatalogUnpaid } from "@/lib/catalog/load";
import { hostFirstName, saidItems } from "@/lib/fees/items";
import { loadFeeStates } from "@/lib/fees/open";
import { loadFoodDay, loadFoodUnpaid, loadMenu, loadTiffinDues } from "@/lib/food/load";
import { loadClassesAndChanges } from "@/lib/host/classes-load";
import { hasToday, loadMyPagesOnce, type MyPage } from "@/lib/host/load";
import { dayQueue, quietNow, splitNotices, todayRows } from "@/lib/host/queue";
import { loadReminder } from "@/lib/host/reminder";
import { timeRange } from "@/lib/host/timings";
import { sideDoors, tabWordChanged } from "@/lib/host/work";
import { loadTips } from "@/lib/insights/load";
import { tipForToday } from "@/lib/insights/tip";
import { pushMode, vapidPublicKey } from "@/lib/push/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadSetup } from "@/lib/onboarding/save";
import { loadHostTrials } from "@/lib/trials/load";
import { cn } from "@/lib/utils";
import { loadMyWeek } from "@/lib/week/load";
import { LiveNow, ReadyNote } from "../GoLive";
import { ClassLead, FirstStep, FromParents, LaterToday, QuietLead } from "./ClassQueue";
import { Lead, LeadButton, LeadNote, LeadTitle } from "./Lead";
import { CatalogLead, CatalogList, FoodLead, FoodList, hasOpenOrders, type CatalogPart, type FoodPart } from "./Making";
import { TodaySpot } from "./TodaySpot";
import { Waiting } from "./Waiting";

export const metadata = { title: "Today" };
export const dynamic = "force-dynamic";

const num = (chunks: ReactNode) => <b className="num-value text-body-strong text-ink">{chunks}</b>;
const quiet = "pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4";

/** The second and third big action: an icon and a word, and below it the one number or fact that matters. */
function Tile({ href, icon, title, note, testId }: { href: string; icon: ReactNode; title: string; note: ReactNode; testId: string }) {
  return (
    <PageLink href={href} className="pressable block min-h-20 space-y-0.5 rounded-card border-[1.5px] border-line bg-surface px-3.5 py-3 text-left" data-testid={testId}>
      <span className="flex min-h-6 items-center gap-2 text-body-strong leading-tight text-ink [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-brand">
        {icon}
        <span className="min-w-0 break-words">{title}</span>
      </span>
      <span className="block break-words text-small text-ink-2">{note}</span>
    </PageLink>
  );
}

/** A page that neighbours can't see yet, and what to do about it. */
function NotLive({ page, title, note, cta, named, setup = false, testId }: { page: MyPage; title: string; note?: string; cta: string; named: boolean; /** Opens set-up where it was left. */ setup?: boolean; testId: string }) {
  return (
    <PageLink href={named ? `/host/go/page/${page.id}?to=${setup ? "setup" : "page"}` : setup ? "/onboarding/setup" : "/host"} className="pressable flex min-h-14 flex-wrap items-center justify-between gap-x-3 rounded-card bg-wait px-4 py-2.5" data-testid={testId}>
      <span className="min-w-0 break-words text-body-strong text-ink">
        {title}
        {(named || note) && <span className="block text-small font-normal text-ink-2">{[named && page.name, note].filter(Boolean).join(" · ")}</span>}
      </span>
      <span className="text-body font-bold text-lead-ink underline underline-offset-4">{cta}</span>
    </PageLink>
  );
}

/**
 * R2a · Host Today is for the person, not for one page (PLAN.md §7): everything of all her open pages, in the order she
 * needs it. One card with the next thing to do and the first big action; Fees and Message; what waits for her; the rest
 * of today; the next days. Server-rendered: the only scripts are the ones that were here before.
 */
async function TodayPage({ searchParams }: { searchParams: Promise<{ live?: string; oops?: string }> }) {
  const { live, oops } = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/today");
  const all = await loadMyPagesOnce();
  if (!all.length) redirect("/onboarding/host");
  const today = indiaToday();
  const open = all.filter((p) => !p.closed_at);
  const pages = open.filter(hasToday);
  const [t, tt, locale] = await Promise.all([getTranslations("queue"), getTranslations("today"), getLocale() as Promise<Locale>]);
  const name = firstName(account.profile.full_name);
  const hello = (
    <p className="text-small text-ink-2">
      <span className="font-semibold text-ink">{name ? tt("greeting", { name }) : tt("greetingNoName")}</span>
      {"\u00a0· "}
      <span data-testid="today-date">{dayDate(today, locale)}</span>
      {pages.length === 1 && <span className="break-words">{"\u00a0· "}{pages[0]!.name}</span>}
    </p>
  );
  // Her only pages are events (no Today yet) → My page. All of them closed → say so, and the way back.
  if (!pages.length) {
    if (open.length) redirect("/host");
    return (
      <>
        <TopBar main title={tt("title")} action={<ModePill account={account} />} />
        <main className="tab-enter mx-auto max-w-lg space-y-3 px-4 pt-1 pb-12">
          {hello}
          <Lead over={t("today")} title={<LeadTitle>{t("closed")}</LeadTitle>} data-testid="today-closed">
            <LeadNote>{t("closedNote")}</LeadNote>
            <div className="pt-1.5">
              <LeadButton href="/host">{t("toMyPage")}</LeadButton>
            </div>
          </Lead>
          <HelpButton className="w-full" />
        </main>
      </>
    );
  }

  const supabase = await createSupabaseServer();
  const classPages = pages.filter((p) => p.type === "class");
  const classIds = classPages.map((p) => p.id);
  const several = classPages.length > 1;
  const yesterday = addDays(today, -1);
  const dayOf = (date: string) => Promise.all(classPages.map((p) => loadDayBatches(supabase, p.id, date).then((bs) => bs.map((b) => ({ ...b, page: p.name }))))).then((x) => x.flat());
  const hasClasses = classPages.length > 0;
  const [batches, before, notices, trials, ahead, fees, reminder, tips, week, photos, setups, foods, catalogs] = await Promise.all([
    dayOf(today),
    // The class of yesterday that nobody marked: one line, never in the way of today's.
    dayOf(yesterday).catch(() => []),
    // S6b: parents' notices for today and the next 7 days (cancelled ones never come back).
    hasClasses ? loadHostNotices(supabase, today, addDays(today, 7)) : [],
    hasClasses ? loadHostTrials(supabase) : [],
    // The next class after today, for "Next: …": asked as if today were over.
    loadClassesAndChanges(supabase, classIds, today, new Date(`${today}T23:59:00+05:30`)),
    loadFeeStates(supabase, classIds, today, true),
    // R4b: one extra tool with a reason of her own, at most every 15 days. Almost always nothing.
    live ? null : loadReminder(open),
    // R4b: the published tips, for a quiet day (below). None is published, or it isn't quiet: Today is as always.
    live ? [] : loadTips(supabase, locale).catch(() => []),
    loadMyWeek(supabase),
    supabase
      .from("business_photo")
      .select("business_id")
      .in("business_id", pages.map((p) => p.id))
      .eq("status", "rejected")
      .gte("decided_at", addDays(today, -7))
      .limit(18)
      .then((r) => (r.data ?? []) as { business_id: string }[]),
    // R4a: a page that isn't live yet: set-up to finish, sent for checking, or ready for "Go live". No draft, no question.
    pages.some((p) => p.status === "draft") ? loadSetup(supabase) : [],
    Promise.all(
      pages
        .filter((p) => p.type === "food")
        .map(async (page): Promise<FoodPart> => {
          const [day, menu, unpaid, dues] = await Promise.all([loadFoodDay(supabase, page.id, today), loadMenu(supabase, page.id), loadFoodUnpaid(supabase, page.id), loadTiffinDues(supabase, page.id)]);
          // S11a Part F: unpaid tiffin dues count too.
          return { page, day, dishes: menu.length, unpaid: unpaid.length + dues.length };
        }),
    ),
    Promise.all(
      pages
        .filter((p) => p.type === "service" || p.type === "made")
        .map(async (page): Promise<CatalogPart> => {
          const [jobs, mine, unpaid] = await Promise.all([loadCatalogJobs(supabase, page.id), loadCatalogMine(supabase, page.id), loadCatalogUnpaid(supabase, page.id)]);
          return { page, jobs, items: mine.items.length, unpaid: unpaid.length };
        }),
    ),
  ]);
  const [tf, tc, td, ts] = await Promise.all([getTranslations("food"), getTranslations("catalog"), getTranslations("draft"), getTranslations("setup")]);

  // ── What stands on the first card ─────────────────────────────────────────────────────────────────────────────
  const rows = todayRows(batches, today);
  const queue = dayQueue(rows, indiaMinutes());
  const notes = splitNotices(notices, rows, today);
  const next = ahead.classes.find((c) => c.next)?.next ? ahead.classes.find((c) => c.next)! : null;
  const nextWords = next?.next && {
    when: next.next.date === addDays(today, 1) ? tt("classTomorrow") : dayDate(next.next.date, locale),
    batch: next.name,
    time: timeRange(next.next.start, next.next.end).replaceAll(" ", "\u00a0"),
  };
  const missed = todayRows(before, yesterday).filter((r) => !r.cancelled && r.expected > 0 && r.present + r.absent === 0);
  const toMark = queue.lead ?? queue.empty;
  const kitchen = foods.find(hasOpenOrders) ?? foods[0];
  // Beside classes the kitchen comes first only when there is nothing to mark and something to make.
  const lead: "class" | "food" | "catalog" = hasClasses && (toMark || !foods.some(hasOpenOrders)) ? "class" : foods.length ? "food" : hasClasses ? "class" : "catalog";
  const firstCatalog = catalogs.find((c) => c.jobs.some((j) => j.on === today && j.status === "open")) ?? catalogs[0];
  const newBatch = hasClasses && batches.length === 0;
  const isNew = lead === "class" ? newBatch : lead === "food" ? kitchen!.dishes === 0 : firstCatalog!.items === 0;
  const first =
    lead === "class" ? (
      isNew ? (
        <FirstStep kind="Batch" href="/host/batches/new" />
      ) : queue.lead ? (
        <ClassLead queue={queue} notes={notes.on.get(queue.lead.key) ?? []} several={several} locale={locale} />
      ) : (
        <QuietLead
          queue={queue}
          next={nextWords ? t("nextLine", nextWords) : tt("classNothingSoon")}
          addHref={batches.length === 1 ? `/host/batches/${batches[0]!.id}/edit?day=${weekday(today)}` : "/host/today/extra?every=1"}
          day={weekdayName(today, locale)}
          today={today}
        />
      )
    ) : lead === "food" ? (
      isNew ? <FirstStep kind="Dish" href="/host/food/menu/item" /> : <FoodLead food={kitchen!} pages={open} />
    ) : isNew ? (
      <FirstStep kind="Item" href="/host/catalog/item" />
    ) : (
      <CatalogLead part={firstCatalog!} pages={open} today={today} />
    );

  // ── Fees and Message ──────────────────────────────────────────────────────────────────────────────────────────
  const foodDue = foods.reduce((n, f) => n + f.unpaid, 0);
  const due = {
    fees: fees.open,
    food: foodDue,
    orders: catalogs.filter((c) => c.page.type === "made").reduce((n, c) => n + c.unpaid, 0),
    jobs: catalogs.filter((c) => c.page.type === "service").reduce((n, c) => n + c.unpaid, 0),
  };
  const owing = (["fees", "food", "orders", "jobs"] as const).filter((k) => due[k] > 0);
  const kinds = Number(hasClasses) + Number(foods.length > 0) + Number(catalogs.length > 0);
  const payNote =
    owing.length === 0
      ? hasClasses && kinds === 1 && fees.rows === 0
        ? t("noFees")
        : isNew
          ? t("nothingYet")
          : t("allPaid")
      : kinds === 1 && owing.length === 1
        ? t.rich("toPay", { n: due[owing[0]!], num })
        : (
            <>
              {owing.map((k, i) => (
                <span key={k}>
                  {i > 0 && ", "}
                  {t.rich(k, { n: due[k], num })}
                </span>
              ))}{" "}
              {t("notPaid")}
            </>
          );
  const payDoor = "/host/fees";
  const said = await saidItems(fees.said, `${today.slice(0, 7)}-01`, hostFirstName(account.profile.full_name));
  const sayDoor = hasClasses ? "/host/message" : (sideDoors(open)[0]?.href ?? "/host");
  const onlyShare = !hasClasses && !foods.length;
  const sayNote = hasClasses
    ? foods.length
      ? t("toParentsMenu")
      : catalogs.length
        ? t("toParentsPage")
        : t("toParents")
    : foods.length
      ? catalogs.length
        ? t("toMenuPage")
        : tf("tileMessageNote")
      : tc("tileShareNote");

  const named = pages.length > 1;
  const setupOf = (p: MyPage) => setups.find((s) => s.id === p.id && !s.was_live);
  const ready = pages.filter((p) => setupOf(p)?.ready);
  const justLive = pages.find((p) => p.id === live && p.status === "live");
  const waits = pages.filter((p) => setupOf(p) && !setupOf(p)!.ready);
  // Nothing live yet: the unfinished page is what matters, so it stands above the day. Later it is one line among others.
  const unfinished = waits.map((p) => {
    const s = setupOf(p)!;
    const missing = s.sent_at ? s.left.length : 0;
    return s.block ? (
      <NotLive key={p.id} page={p} title={td("blocked")} cta={td("why")} named={named} testId="page-blocked" />
    ) : s.sent_at && !missing ? (
      <NotLive key={p.id} page={p} title={ts("sent.title")} note={td("sentNote")} cta={t("see")} named={named} testId="page-sent" />
    ) : (
      <NotLive key={p.id} page={p} title={missing ? td("fix", { n: missing }) : td("title")} cta={td("carryOn")} named={named} setup={!s.sent_at} testId={missing ? "page-fix" : "page-not-ready"} />
    );
  });
  const mine = week.filter((w) => w.day === today && w.child && !w.off && !w.away);
  // A photo that is missing on an unfinished page is named there already.
  const refused = photos.find((x) => !waits.some((p) => p.id === x.business_id && setupOf(p)!.left.includes("photos")));
  const photo = refused ? (named ? `/host/go/page/${refused.business_id}?to=page` : "/host/photos") : null;
  // R4b: nothing to mark, cook or finish now, no class within the hour, and nobody waits for an answer.
  const calm =
    !isNew && !unfinished.length && !ready.length && !trials.length && !notices.length && !said.length && !photo && !missed.length &&
    quietNow(rows, queue, indiaMinutes()) && !foods.some(hasOpenOrders) && !catalogs.some((c) => c.jobs.some((j) => j.on === today && j.status === "open"));
  const tip = calm ? tipForToday(tips, today, hasClasses) : null;
  return (
    <>
      <TopBar main title={tt("title")} action={<ModePill account={account} />} />
      <main className="day tab-enter mx-auto max-w-lg space-y-5 px-4 pt-1 pb-12" data-testid="host-today" data-lead={lead}>
        <div className="day-now mb-3 space-y-3">
          {hello}
          {tabWordChanged(open, today) && (
            <p className="flex items-start gap-2 rounded-card bg-brand-tint px-4 py-2.5 text-small font-semibold text-lead-ink" role="status" data-testid="tab-changed">
              <Info className="mt-0.5 size-5 shrink-0" aria-hidden />
              {t("tabChanged")}
            </p>
          )}
          {/* R4a: Aditya's note with "Go live" right under it; after the tap the one next step, Share. Then never again. */}
          {justLive && <LiveNow page={justLive} on="today" />}
          {!justLive && ready.map((p) => <ReadyNote key={p.id} page={p} name={name} named={named} on="today" oops={oops} />)}
          {!pages.some((p) => p.status === "live") && unfinished}
          {first}
        </div>
        {/* R4b: on a wide screen this part stands beside the classes (src/app/wide.css); on a phone nothing changes. */}
        {/* A column with gaps, not margins: "Waiting for you" keeps its place when nothing waits, and takes no room. */}
        <div className="day-side flex flex-col gap-5">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Tile href={payDoor} icon={<IndianRupee aria-hidden />} title={hasClasses ? tt("tileFees") : tf("tilePayments")} note={payNote} testId={hasClasses ? "tile-fees" : "tile-payments"} />
              <Tile
                href={sayDoor}
                icon={onlyShare ? <Share2 aria-hidden /> : <MessageCircle aria-hidden />}
                title={onlyShare ? tc("tileShare") : tt("tileMessage")}
                note={sayNote}
                testId={hasClasses ? "tile-message" : onlyShare ? "tile-share" : "tile-food-message"}
              />
            </div>
            {pages.some((p) => p.status === "live") && unfinished}
            {foods.filter((f) => f.page.status !== "live" && !setupOf(f.page)).map((f) => (
              <NotLive key={f.page.id} page={f.page} title={tf("notLive")} cta={tf("notLiveCta")} named={named} testId="food-not-live" />
            ))}
            {catalogs.filter((c) => c.page.status !== "live" && !setupOf(c.page)).map((c) => (
              <NotLive key={c.page.id} page={c.page} title={tc("notLive")} cta={tc("notLiveCta")} named={named} testId="catalog-not-live" />
            ))}
            {isNew && <p className="text-body text-ink-2">{lead === "class" ? t("newClass") : t("newOrders")}</p>}
          </div>

          <Waiting trials={trials} said={said} photo={photo} locale={locale} />
        </div>

        {lead !== "class" && hasClasses && !newBatch && (
          <p className="text-body text-ink-2" data-testid="no-class-line">
            <b className="text-ink">{queue.marked > 0 ? t("allMarked") : tt("noClassesTitle")}</b>
            {nextWords && ` · ${t("nextLine", nextWords)}`}
          </p>
        )}
        <LaterToday queue={lead === "class" ? queue : { ...queue, later: rows, heading: "later" }} notes={notes.on} several={several} locale={locale} />
        {hasClasses && !newBatch && (queue.lead || lead !== "class" || missed.length > 0) && (
          <div className="-mt-3 flex flex-wrap items-center gap-x-5">
            {missed.length > 0 && (
              // R5a: always yesterday's own sheet; once it is marked, this line names the next one. (The list of all batches
              // opened today's sheet for a batch that also has class today.)
              <Link href={missed[0]!.href} prefetch={false} className={cn(quiet, "text-warn-ink")} data-testid="not-marked-yesterday">
                {t("yesterday", { batch: missed.length === 1 ? missed[0]!.name : `${missed[0]!.name} +${missed.length - 1}` })}
              </Link>
            )}
            {(queue.lead || lead !== "class") && (
              <Link href="/host/attendance?pick=1" prefetch={false} className={quiet} data-testid="mark-another">
                {tt("markAnother")}
              </Link>
            )}
          </div>
        )}
        {hasClasses && newBatch && lead !== "class" && <FirstStep kind="Batch" href="/host/batches/new" />}
        <FromParents notes={notes.ahead} today={today} locale={locale} />

        {foods.map((f) => (
          <FoodList key={f.page.id} food={f} pages={open} lead={lead === "food" && f === kitchen} named={named} />
        ))}
        {catalogs.map((c) => (
          <CatalogList key={c.page.id} part={c} pages={open} lead={lead === "catalog" && c === firstCatalog} named={named} today={today} />
        ))}

        {(mine.length > 0 || (queue.lead && next && nextWords)) && (
          <div className="space-y-1">
            {/* ★10: a host who is a parent too sees their own child's class without switching sides. Theirs alone. */}
            {mine.length > 0 && (
              // F4 (A16): still a line, and each child's class can be tapped: it opens that class, where "Can't come?" is.
              // Back there returns here. The database (my_week) gives only this person's own children.
              <p className="flex items-start gap-2 text-body text-ink-2" data-testid="your-child">
                <UserRound className="mt-3 size-5 shrink-0" aria-hidden />
                <span className="flex min-w-0 flex-wrap items-center gap-x-2.5">
                  <span>{t("child", { list: "" }).trim()}</span>
                  {mine.slice(0, 3).map((w) => {
                    const words = `${w.child} · ${w.title}, ${timeRange(w.start)}`;
                    return w.kind === "trial" || w.kind === "event" ? (
                      <span key={`${w.thing}${w.start}`} className="min-w-0 break-words">{words}</span>
                    ) : (
                      <Link key={`${w.thing}${w.start}`} href={`/activities/${w.thing}?from=today`} prefetch={false} className="pressable inline-flex min-h-11 min-w-0 items-center break-words font-semibold text-ink underline underline-offset-4" data-testid="your-child-link">
                        {words}
                      </Link>
                    );
                  })}
                </span>
              </p>
            )}
            {queue.lead && next && nextWords && (
              <Link href={`/host/batches/${next.id}`} prefetch={false} className="pressable flex min-h-11 items-center gap-1 text-body text-ink-2" data-testid="next-days">
                <span className="min-w-0 break-words">{t("nextDays", nextWords)}</span>
                <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
              </Link>
            )}
          </div>
        )}

        {/* R1: the one place where Today may ask something. S8: once a parent's note shows here, a phone alert for the next
            one; else the home screen; else (R4b) the reminder of an extra tool, in a sheet: the screen itself never grows;
            else, on a quiet day, one tip. */}
        {!justLive && <TodaySpot drawn={randomUUID()} alerts={notices.length > 0 ? { mode: pushMode(), publicKey: vapidPublicKey(), who: "host" } : null} reminder={reminder} tip={tip && { title: tip.title, body: tip.body }} />}
        <HelpButton className="w-full" />
      </main>
    </>
  );
}

export default withWords("app/host/today/page", TodayPage);
