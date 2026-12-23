import { CalendarCheck, CalendarPlus, CalendarRange, CalendarX2, ChevronRight, Clock, IndianRupee, MessageCircle, UserX } from "lucide-react";
import dynamic_ from "next/dynamic";
import { loadHostTrials, loadHostTrialWaiting } from "@/lib/trials/load";
import { loadYourClasses } from "@/lib/host/classes-load";
import { YourClasses } from "./YourClasses";
import { FoodToday } from "./FoodToday";
import { CatalogToday } from "./CatalogToday";
import { loadFeatures } from "@/lib/host/features";
import { dismissNudge } from "../features/actions";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/aangan/EmptyState";
import { HelpButton } from "@/components/aangan/HelpButton";
import { TopBar } from "@/components/aangan/TopBar";
import { ModePill } from "@/components/aangan/ModePill";
import type { Locale } from "@/i18n/config";
import { dateRange, dayDate, weekdayName } from "@/lib/attendance/format";
import { loadDayBatches, loadHostNotices, type HostNotice } from "@/lib/attendance/load";
import { addDays, dayState, firstName, indiaToday, weekday } from "@/lib/attendance/rules";
import { nthKey } from "@/lib/attendance/slots";
import { accountOrGuest } from "@/lib/auth/guard";
import { timeRange } from "@/lib/host/timings";
import { hasToday, loadMyPages, PAGE_COOKIE, pickPage } from "@/lib/host/load";
import { cookies } from "next/headers";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { SeenMarker } from "../attendance/SeenMarker";
import { AlertsSlot } from "@/components/aangan/alerts/AlertsSlot";
import { pushMode, vapidPublicKey } from "@/lib/push/config";

// S10d: the after-the-class Enrol rows load as their own chunk, only when there are some.
const TrialRequests = dynamic_(() => import("../trials/TrialRequests").then((m) => m.TrialRequests));

export const metadata = { title: "Today" };
export const dynamic = "force-dynamic";

const tile = "flex min-h-24 flex-col justify-between gap-2 rounded-card p-4 text-left";

/**
 * Host Today (S-07), class pages only (S6a). Three big actions, in this order: Mark attendance · Fees · Message.
 * Fees (S7) and Message (S8, /host/message). Below: today's batches (India); a cancelled one says so.
 */
export default async function TodayPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/today");
  const supabase = await createSupabaseServer();
  // S6c: Today covers every class page of this login (Aditya, 10 Dec).
  const pages = await loadMyPages(supabase);
  if (!pages.length) redirect("/onboarding/host");
  // S11a: tiles follow the chosen page (S6c switcher). A food page gets its own Today, never merged with classes.
  // S13d1: working on an event page (no Today yet) and no class page → her food / service / made page's Today, never a bounce.
  const open = pages.filter((p) => !p.closed_at);
  const picked = pickPage(open, (await cookies()).get(PAGE_COOKIE)?.value);
  const chosen = picked?.type === "event" && !open.some((p) => p.type === "class") ? (open.find(hasToday) ?? picked) : picked;
  if (chosen?.type === "food") return <FoodToday page={chosen} account={account} />;
  // S11b: service / made-at-home pages get their own Today (Log · Payments · Share), never merged either.
  if (chosen?.type === "service" || chosen?.type === "made") return <CatalogToday page={chosen} account={account} />;
  const classPages = pages.filter((p) => p.type === "class");
  if (!classPages.length) redirect("/host");
  const several = classPages.length > 1;
  const today = indiaToday();
  // S6b: parents' notices for today and the next 7 days (cancelled ones never come back).
  const [t, ta, locale, batches, notices, trialsWaiting, tt, classes, features, ts] = await Promise.all([
    getTranslations("today"),
    getTranslations("attendance"),
    getLocale() as Promise<Locale>,
    Promise.all(classPages.map((p) => loadDayBatches(supabase, p.id, today).then((bs) => bs.map((b) => ({ ...b, page: p.name, pageId: p.id }))))).then((all) =>
      all.flat().sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name)),
    ),
    loadHostNotices(supabase, today, addDays(today, 7)),
    // S10: requests waiting for an answer (or for Enrol / Not this time after the class).
    loadHostTrialWaiting(supabase),
    getTranslations("hostTrials"),
    // S10d Part A: every batch of every class page, by next class.
    loadYourClasses(supabase, classPages.map((p) => p.id), today),
    // S10d Part E: only for the one-time "Want more tools?" card.
    loadFeatures(),
    getTranslations("slot"),
  ]);
  // S10d: requests still waiting (card) and trials whose class is over (Enrol / Not this time right here).
  const trialRows = trialsWaiting > 0 ? await loadHostTrials(supabase) : [];
  const requested = trialRows.filter((r) => r.state === "requested" && !r.off).length;
  const afterClass = trialRows.filter((r) => r.state === "accepted" && r.decide);
  // S13c: a second class today is a line of its own, with its own time and counts.
  const todays = batches
    .flatMap((b) => {
      const { slots = [], ...rest } = b;
      const normal = { ...rest, key: b.id, href: `/host/attendance/${b.id}/${today}`, slot: null as { n: number; picked: boolean } | null };
      const second = slots.map((s) => ({
        ...normal, key: s.id, href: `${normal.href}/class/${s.id}`, start: s.start, end: s.end, expected: s.expected, present: s.present, absent: s.absent,
        cancelled: false, extra: false, changed: false, slot: { n: s.n, picked: s.picked },
      }));
      return [...(b.on_day ? [normal] : []), ...second];
    })
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
  // S10b: no class today → "Extra class today" (one date only, /host/today/extra). Under it, the S9c way stays as a quiet
  // link "Add {day} every week instead": the page in use's batches; one batch: straight to Edit batch with today
  // ticked; several: pick one first (/host/today/add). Still 3 tiles; this lives in the empty state only.
  const current = todays.length === 0 && batches.length > 0 ? pickPage(classPages, (await cookies()).get(PAGE_COOKIE)?.value) : null;
  const mine = current ? batches.filter((b) => b.pageId === current.id) : [];
  const addHref = mine.length === 1 ? `/host/batches/${mine[0]!.id}/edit?day=${weekday(today)}` : mine.length > 1 ? "/host/today/add" : "/host/batches/new";
  const name = firstName(account.profile.full_name);
  const who = (n: HostNotice) => n.child ?? n.parent ?? ta("noName", { tail: n.tail ?? "" });
  const what = (n: HostNotice) =>
    n.kind === "late"
      ? t("noticeLate")
      : n.kind === "absent"
        ? t("noticeAbsent")
        : n.from === n.to
          ? t("noticeLeaveOne", { date: dateRange(n.from, n.to, locale) })
          : t("noticeLeave", { from: dateRange(n.from, n.to, locale).split("–")[0] ?? "", to: dateRange(n.from, n.to, locale).split("–")[1] ?? "" });
  const Icon = (n: HostNotice) => (n.kind === "late" ? Clock : n.kind === "absent" ? UserX : CalendarRange);

  return (
    <>
      <TopBar title={t("title")} action={<ModePill account={account} />} />
      <main className="step-enter mx-auto max-w-lg space-y-6 px-4 pt-2 pb-12">
        <header>
          <h1 className="break-words font-display text-h1 text-ink">{name ? t("greeting", { name }) : t("greetingNoName")}</h1>
          <p className="mt-0.5 text-body text-ink-2" data-testid="today-date">{dayDate(today, locale)}</p>
        </header>

        {/* S10: only while trial requests wait. A card above the tiles, never a 4th tile. */}
        {requested > 0 && (
          <Link href="/host/trials" prefetch={false} className="pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="today-trials">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand">
              <CalendarPlus className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block break-words text-body-strong text-ink">{tt("todayCard", { n: requested })}</span>
              <span className="block break-words text-small text-ink-2">{tt("todayCardBody")}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
        )}

        {afterClass.length > 0 && <TrialRequests rows={afterClass} locale={locale === "hi" ? "hi" : "en"} only="after" />}

        <section className="grid grid-cols-2 gap-3" aria-label={t("title")}>
          <Link href="/host/attendance" prefetch={false} className={cn(tile, "pressable col-span-2 min-h-28 bg-brand text-white shadow-card")} data-testid="tile-attendance">
            <CalendarCheck className="size-8" aria-hidden />
            <span className="font-display text-h2 leading-tight">{t("tileAttendance")}</span>
          </Link>
          {/* S7: Fees · S8: Message. */}
          <Link href="/host/fees" prefetch={false} className={cn(tile, "pressable border-[1.5px] border-brand/30 bg-surface text-brand shadow-card")} data-testid="tile-fees">
            <IndianRupee className="size-7" aria-hidden />
            <span className="block text-body-strong leading-tight text-ink">{t("tileFees")}</span>
          </Link>
          <Link href="/host/message" prefetch={false} className={cn(tile, "pressable border-[1.5px] border-brand/30 bg-surface text-brand shadow-card")} data-testid="tile-message">
            <MessageCircle className="size-7" aria-hidden />
            <span className="block text-body-strong leading-tight text-ink">{t("tileMessage")}</span>
          </Link>
        </section>

        {notices.length > 0 && (
          <section className="space-y-2" aria-labelledby="from-parents">
            <h2 id="from-parents" className="font-display text-h2 text-ink">{t("fromParents")}</h2>
            <ul className="space-y-2" data-testid="from-parents">
              {notices.map((n) => {
                const I = Icon(n);
                return (
                  <li key={n.id}>
                    <Link
                      href={`/host/attendance/${n.batch}/${today}`}
                      prefetch={false}
                      className="pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card"
                      data-testid="parent-notice"
                      data-kind={n.kind}
                    >
                      <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-pill", n.kind === "late" ? "bg-warn/10 text-warn-ink" : "bg-danger/10 text-danger")}>
                        <I className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-body-strong text-ink" data-testid="parent-notice-text">
                          {[who(n), what(n), n.reason ? ta(`reasons.${n.reason}`) : null].filter(Boolean).join(" · ")}
                        </span>
                        <span className="block break-words text-small text-ink-2">
                          {n.batch_name} · {timeRange(n.start)}
                        </span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <SeenMarker ids={notices.filter((n) => !n.seen).map((n) => n.id)} />
            {/* S8: the first time a parent's note shows here, offer a phone alert for the next one. */}
            <AlertsSlot mode={pushMode()} publicKey={vapidPublicKey()} who="host" className="mt-3" />
          </section>
        )}

        {batches.length === 0 ? (
          <EmptyState icon={<CalendarCheck />} title={t("noBatchesTitle")} tips={[t("noBatchesTip1"), t("noBatchesTip2")]} cta={{ label: t("addBatch"), href: "/host/batches/new" }} />
        ) : todays.length === 0 ? (
          <EmptyState
            icon={<CalendarX2 />}
            title={t("noClassesTitle")}
            tips={[t("noClassesTip1"), t("noClassesTip2")]}
            cta={{ label: t("extraToday"), href: "/host/today/extra" }}
            alt={{ label: t("everyWeekInstead", { day: weekdayName(today, locale) }), href: addHref, testId: "every-week" }}
            more={{ label: t("markAnother"), href: "/host/attendance?pick=1", testId: "mark-another" }}
          />
        ) : (
          <section className="space-y-2">
            <h2 className="font-display text-h2 text-ink">{t("batchesTitle")}</h2>
            <ul className="space-y-2" data-testid="today-batches">
              {todays.map((b) => {
                const st = dayState(b);
                const label = b.cancelled
                  ? t("cancelled")
                  : b.expected === 0
                    ? t("nobody")
                    : st === "not"
                      ? t("notMarked")
                      : st === "done"
                        ? t("marked", { present: b.present, expected: b.expected })
                        : t("partial", { marked: b.present + b.absent, expected: b.expected });
                return (
                  <li key={b.key}>
                    <Link
                      href={b.href}
                      prefetch={false}
                      className="pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card"
                      data-testid="today-batch"
                    >
                      <span className="min-w-0 flex-1">
                        {/* S10d: the time leads ("7–8:30 AM · Chess"). */}
                        <span className="block break-words text-body-strong text-ink" data-testid="today-batch-title">{[timeRange(b.start, b.end), b.name].join(" · ")}</span>
                        {several && (
                          <span className="block break-words text-small text-ink-2" data-testid="today-batch-when">
                            {b.page}
                          </span>
                        )}
                        {b.slot && (
                          <span className="mt-1 mr-1 inline-block rounded-chip bg-brand-tint px-2 py-0.5 text-small font-semibold text-brand" data-testid="today-slot">
                            {[ts(nthKey(b.slot.n)), b.slot.picked ? ts("picked") : null].filter(Boolean).join(" · ")}
                          </span>
                        )}
                        {b.extra && (
                          <span className="mt-1 mr-1 inline-block rounded-chip bg-brand-tint px-2 py-0.5 text-small font-semibold text-brand" data-testid="today-extra">
                            {t("extraChip")}
                          </span>
                        )}
                        {b.changed && (
                          <span className="mt-1 mr-1 inline-block rounded-chip bg-warn/10 px-2 py-0.5 text-small font-semibold text-warn-ink" data-testid="today-time-changed">
                            {t("timeChanged")}
                          </span>
                        )}
                        <span
                          data-testid="today-batch-status"
                          className={cn(
                            "mt-1 inline-block rounded-chip px-2 py-0.5 text-small font-semibold",
                            b.cancelled ? "bg-danger/10 text-danger" : b.expected === 0 ? "bg-chip-neutral text-ink-3" : st === "done" ? "bg-success/10 text-success-ink" : "bg-warn/10 text-warn-ink",
                          )}
                        >
                          {label}
                        </span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Link href="/host/attendance?pick=1" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
              {t("markAnother")}
            </Link>
          </section>
        )}

        <YourClasses classes={classes} pages={new Map(classPages.map((p) => [p.id, p.name]))} today={today} locale={locale} />

        {features.nudge && (
          // S10d Part E: 4+ weeks AND attendance on 8+ days → one card, once. Dismiss = gone for good (feature_set nudge).
          <section className="rounded-card bg-brand-tint p-4" data-testid="advanced-nudge">
            <p className="text-body-strong text-ink">{t("nudgeTitle")}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4">
              <Link href="/host/more/tools" prefetch={false} className="pressable inline-flex min-h-11 items-center gap-1 text-body font-semibold text-brand" data-testid="advanced-nudge-open">
                {t("nudgeOpen")}
                <ChevronRight className="size-5" aria-hidden />
              </Link>
              <form action={dismissNudge}>
                <button type="submit" className="pressable inline-flex min-h-11 items-center text-body font-semibold text-ink-2 underline underline-offset-4" data-testid="advanced-nudge-dismiss">
                  {t("nudgeDismiss")}
                </button>
              </form>
            </div>
          </section>
        )}
        <HelpButton className="w-full" />
      </main>
    </>
  );
}
