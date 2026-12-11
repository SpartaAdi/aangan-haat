import { CalendarCheck, CalendarRange, CalendarX2, ChevronRight, Clock, IndianRupee, MessageCircle, UserX } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/aangan/EmptyState";
import { HelpButton } from "@/components/aangan/HelpButton";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dateRange, dayDate } from "@/lib/attendance/format";
import { loadDayBatches, loadHostNotices, type HostNotice } from "@/lib/attendance/load";
import { addDays, dayState, firstName, indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { timeRange } from "@/lib/host/timings";
import { loadMyPages } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { SeenMarker } from "../attendance/SeenMarker";
import { AlertsSlot } from "@/components/aangan/alerts/AlertsSlot";
import { pushMode, vapidPublicKey } from "@/lib/push/config";

export const metadata = { title: "Today" };
export const dynamic = "force-dynamic";

const tile = "flex min-h-24 flex-col justify-between gap-2 rounded-card p-4 text-left";

/**
 * Host Today (S-07), class pages only (S6a). Three big actions, in this order: Mark attendance · Fees · Message.
 * Fees and Message arrive in S7 / S8: shown, labelled "Coming next", not tappable. Below: today's batches (India).
 */
export default async function TodayPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/today");
  const supabase = await createSupabaseServer();
  // S6c: Today covers every class page of this login (Aditya, 10 Dec).
  const pages = await loadMyPages(supabase);
  if (!pages.length) redirect("/onboarding/host");
  const classPages = pages.filter((p) => p.type === "class");
  if (!classPages.length) redirect("/host");
  const several = classPages.length > 1;
  const today = indiaToday();
  // S6b: parents' notices for today and the next 7 days (cancelled ones never come back).
  const [t, ta, locale, batches, notices] = await Promise.all([
    getTranslations("today"),
    getTranslations("attendance"),
    getLocale() as Promise<Locale>,
    Promise.all(classPages.map((p) => loadDayBatches(supabase, p.id, today).then((bs) => bs.map((b) => ({ ...b, page: p.name }))))).then((all) =>
      all.flat().sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name)),
    ),
    loadHostNotices(supabase, today, addDays(today, 7)),
  ]);
  const todays = batches.filter((b) => b.on_day);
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
      <TopBar title={t("title")} />
      <main className="step-enter mx-auto max-w-lg space-y-6 px-4 pt-2 pb-12">
        <header>
          <h1 className="break-words font-display text-h1 text-ink">{name ? t("greeting", { name }) : t("greetingNoName")}</h1>
          <p className="mt-0.5 text-body text-ink-2" data-testid="today-date">{dayDate(today, locale)}</p>
        </header>

        <section className="grid grid-cols-2 gap-3" aria-label={t("title")}>
          <Link href="/host/attendance" prefetch={false} className={cn(tile, "pressable col-span-2 min-h-28 bg-brand text-white shadow-card")} data-testid="tile-attendance">
            <CalendarCheck className="size-8" aria-hidden />
            <span className="font-display text-h2 leading-tight">{t("tileAttendance")}</span>
          </Link>
          {/* S7: Fees is live; Message comes in S8. */}
          <Link href="/host/fees" prefetch={false} className={cn(tile, "pressable border-[1.5px] border-brand/30 bg-surface text-brand shadow-card")} data-testid="tile-fees">
            <IndianRupee className="size-7" aria-hidden />
            <span className="block text-body-strong leading-tight text-ink">{t("tileFees")}</span>
          </Link>
          <button
            type="button"
            disabled
            aria-disabled="true"
            data-testid="tile-message"
            className={cn(tile, "cursor-not-allowed border-[1.5px] border-dashed border-ink-3/40 bg-chip-neutral text-ink-2")}
          >
            <MessageCircle className="size-7" aria-hidden />
            <span>
              <span className="block text-body-strong leading-tight text-ink">{t("tileMessage")}</span>
              <span className="mt-0.5 block text-small text-ink-3">{t("comingNext")}</span>
            </span>
          </button>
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
          <EmptyState icon={<CalendarX2 />} title={t("noClassesTitle")} tips={[t("noClassesTip1"), t("noClassesTip2")]} cta={{ label: t("markAnother"), href: "/host/attendance?pick=1" }} />
        ) : (
          <section className="space-y-2">
            <h2 className="font-display text-h2 text-ink">{t("batchesTitle")}</h2>
            <ul className="space-y-2" data-testid="today-batches">
              {todays.map((b) => {
                const st = dayState(b);
                const label =
                  b.expected === 0
                    ? t("nobody")
                    : st === "not"
                      ? t("notMarked")
                      : st === "done"
                        ? t("marked", { present: b.present, expected: b.expected })
                        : t("partial", { marked: b.present + b.absent, expected: b.expected });
                return (
                  <li key={b.id}>
                    <Link
                      href={`/host/attendance/${b.id}/${today}`}
                      prefetch={false}
                      className="pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card"
                      data-testid="today-batch"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-body-strong text-ink">{b.name}</span>
                        <span className="block break-words text-small text-ink-2" data-testid="today-batch-when">
                          {several ? `${b.page} · ${timeRange(b.start, b.end)}` : timeRange(b.start, b.end)}
                        </span>
                        {b.changed && (
                          <span className="mt-1 mr-1 inline-block rounded-chip bg-cat-food-tint px-2 py-0.5 text-small font-semibold text-cat-food-ink" data-testid="today-time-changed">
                            {t("timeChanged")}
                          </span>
                        )}
                        <span
                          data-testid="today-batch-status"
                          className={cn(
                            "mt-1 inline-block rounded-chip px-2 py-0.5 text-small font-semibold",
                            b.expected === 0 ? "bg-chip-neutral text-ink-3" : st === "done" ? "bg-success/10 text-success-ink" : "bg-warn/10 text-warn-ink",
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

        <HelpButton className="w-full" />
      </main>
    </>
  );
}
