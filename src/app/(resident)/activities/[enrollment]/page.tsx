import { withWords } from "@/i18n/words";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { ContactButton } from "@/app/p/[code]/[[...slug]]/ContactButton";
import { AlertsSlot } from "@/components/aangan/alerts/AlertsSlot";
import { BackLink } from "@/components/aangan/BackLink";
import { KidAction, nextWhen } from "@/components/aangan/day/ChildDay";
import { DOT } from "@/components/aangan/day/name";
import { StayFresh } from "@/components/aangan/day/StayFresh";
import { ProgressRow } from "@/components/aangan/ProgressRow";
import { TopBar } from "@/components/aangan/TopBar";
import { RateRow } from "@/components/aangan/trust/RateRow";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { nthKey } from "@/lib/attendance/nth";
import { expectedOn, type Notice, type ParentRow } from "@/lib/attendance/notices";
import { indiaMinutes, toMinutes } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { nextOf, staleAt, type Kid } from "@/lib/day/rules";
import type { ParentFees } from "@/lib/fees/format";
import { feeItems } from "@/lib/fees/parent";
import { dayText, labelsFrom, timeRange } from "@/lib/host/timings";
import { loadProgressRow } from "@/lib/levels/load";
import { pushMode, vapidPublicKey } from "@/lib/push/config";
import { batchWhen, type DayTimes } from "@/lib/roster/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadRatingRow } from "@/lib/trust/load";
import { loadMyWeek } from "@/lib/week/load";
import { Fees } from "./Fees";
import { History } from "./History";
import { Notes } from "./Notes";
import { RemoveFromClass } from "./RemoveFromClass";

export const metadata = { title: "Class" };
export const dynamic = "force-dynamic";

type Raw = {
  batch: { name: string; days: number[]; start: string; end: string; base_start?: string; base_end?: string; day_times?: DayTimes | null; /** R2b: the Monday these times start on, while they wait. */ new_from?: string | null };
  /** S6d: one-date time changes, today … +14 days. */
  changes?: { date: string; start: string; end: string; usual_start: string; usual_end: string }[];
  /** S8: cancelled dates, today … +14 days, and whether today is one. */
  cancels?: string[];
  cancelled_today?: boolean;
  /** S10b: one-off extra classes, today … +14 days. */
  extras?: { date: string; start: string; end: string }[];
  extra_today?: boolean;
  /** S13c: this child's second classes, today … +14 days (n = its place among the child's classes that day). */
  slots?: { date: string; start: string; end: string; n: number }[];
  business: string;
  page_code: string | null;
  host_first_name: string | null;
  parent_first_name: string | null;
  child: string | null;
  days: number[];
  joined_on: string;
  today: string;
  notices: Notice[];
  /** S13c: start / end only on a day with two classes for this child; n on a second class. */
  rows: (ParentRow & { start?: string; end?: string; n?: number })[];
};

/**
 * S6b · A parent's class screen (/activities/<enrolment>): notices to the host, fees, and their own child's attendance
 * for the last 90 days. R3b: Now, Fees, This month, on about two screens and drawn on the server. Only the confirmed parent of a trial / active enrolment gets anything; everyone
 * else gets "not found" — nothing about the child or the class.
 */
async function ParentClassPage({ params, searchParams }: { params: Promise<{ enrollment: string }>; searchParams: Promise<{ from?: string }> }) {
  const { enrollment } = await params;
  // F4 (A16): a host who came from "Your child: …" on Today goes back there, still in the host view.
  const back = (await searchParams).from === "today" ? "/host/today" : "/activities";
  if (!/^[0-9a-f-]{36}$/i.test(enrollment)) notFound();
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?next=/activities/${enrollment}`);
  const supabase = await createSupabaseServer();
  const [{ data, error }, feesRes, week, rateRow, progress, t, td, tw, twk, tf, tr, ts, tpz, tp, locale] = await Promise.all([
    supabase.rpc("my_attendance", { p_enrollment: enrollment }),
    supabase.rpc("my_fees", { p_enrollment: enrollment }),
    // R3b: today's and the next class come from the same list as Home and host Today, so they can't differ.
    loadMyWeek(supabase),
    loadRatingRow(enrollment),
    loadProgressRow(enrollment),
    getTranslations("parentClass"),
    getTranslations("day"),
    getTranslations("when"),
    getTranslations("week"),
    getTranslations("fees"),
    getTranslations("roster"),
    getTranslations("slot"),
    getTranslations("feePause"),
    getTranslations("pub"),
    getLocale() as Promise<Locale>,
  ]);
  if (error || !data) notFound();
  const d = data as Raw;
  const host = d.host_first_name;
  // S7: fees: this month's due and any unpaid one. Pay goes to the host's own UPI ID (never through Aangan).
  const fees = (feesRes.data ?? null) as ParentFees | null;
  const L = labelsFrom((k, v) => tw(k as never, v as never));
  // S6d: the usual times (weekday times grouped) on the Days line; one-date changes listed under it.
  const baseStart = d.batch.base_start ?? d.batch.start;
  const baseEnd = d.batch.base_end ?? d.batch.end;
  const split = !!d.batch.day_times && d.days.some((n) => !!d.batch.day_times?.[String(n)]);
  const daysText = split ? batchWhen(d.days, baseStart, baseEnd, L, d.batch.day_times) : dayText(d.days, L);
  const when = [split ? "" : timeRange(baseStart, baseEnd), d.batch.new_from ? tw("fromDay", { date: dayDate(d.batch.new_from, locale) }) : ""].filter(Boolean).join(" · ");
  // S8: cancelled dates in the same list, by date ("Cancelled · Sat 12 Dec"); S10b: extra classes; S13c: second classes.
  const changes = [
    ...(d.changes ?? []).map((c) => ({
      date: c.date,
      text: t("timeChange", { date: dayDate(c.date, locale), time: timeRange(c.start, c.end), usual: timeRange(c.usual_start, c.usual_end) }),
    })),
    ...(d.cancels ?? []).map((date) => ({ date, text: t("cancelledOn", { date: dayDate(date, locale) }) })),
    ...(d.extras ?? []).map((x) => ({ date: x.date, text: t("extraOn", { date: dayDate(x.date, locale), time: timeRange(x.start, x.end) }) })),
    ...(d.slots ?? []).map((x) => ({ date: x.date, text: ts("on", { nth: ts(nthKey(x.n)), date: dayDate(x.date, locale), time: timeRange(x.start, x.end) }) })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  // S13c: two classes on one day = two lines, each with its time.
  const rows: ParentRow[] = d.rows.map(({ start, end, n, ...r }) => {
    if (!start || !end) return r;
    const on = { date: dayDate(r.date, locale), time: timeRange(start, end) };
    return { ...r, label: n ? ts("on", { nth: ts(nthKey(n)), ...on }) : `${on.date}, ${on.time}` };
  });

  const now = indiaMinutes();
  const expected = d.cancelled_today !== true && (expectedOn(d.days, d.joined_on, d.today) || (d.extra_today === true && d.joined_on <= d.today));
  const kid: Kid = {
    id: enrollment,
    child: d.child,
    age_band: "",
    batch: d.batch.name,
    page: d.business,
    host,
    code: d.page_code,
    days: d.days,
    joined_on: d.joined_on,
    start: d.batch.start,
    end: d.batch.end,
    usual_start: baseStart,
    usual_end: baseEnd,
    expected,
    new: null,
    notices: d.notices,
    fees: [],
  };
  const mine = week.filter((l) => l.thing === enrollment);
  const today = mine.find((l) => l.day === d.today && !l.off);
  const next = nextOf(mine, enrollment);
  // Today's class, else the next one. A cancelled class today is said in words, above whatever comes next.
  const over = today ? td("today", { time: timeRange(today.start, today.end) }) : next ? td("nextWhen", { when: nextWhen(next, d.today, locale, twk("tomorrow")), time: timeRange(next.start) }) : null;
  const name = d.child?.trim() || td("yourChild");

  return (
    <>
      <TopBar title={t("title")} start={<BackLink href={back} label={t("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-32">
        <div className="space-y-2.5" data-testid="class-now">
          <header className="space-y-3 rounded-sheet bg-lead p-4 text-white shadow-lead">
            <div className="space-y-0.5">
              {over && <p className="break-words text-small font-bold text-lead-sub" data-testid="class-next">{over}</p>}
              <h1 className={`break-words font-display leading-tight font-bold text-white ${d.batch.name.length <= 16 ? "text-display" : "text-h1"}`} data-testid="class-name">{d.batch.name}</h1>
              {d.child && <p className="break-words text-body font-semibold text-white" data-testid="class-child">{t("child", { name: d.child })}</p>}
              <p className="break-words text-body text-lead-sub">{host ? `${d.business}${DOT}${host}` : d.business}</p>
              <p className="break-words text-body text-lead-sub" data-testid="class-days">
                {t("days", { days: daysText })}
                {when ? `${DOT}${when}` : ""}
              </p>
            </div>
            <KidAction kid={kid} day={{ today: d.today, parent: d.parent_first_name }} week={mine} locale={locale} name={name} onDark page after={<AlertsSlot mode={pushMode()} publicKey={vapidPublicKey()} who="parent" host={host} child={d.child} />} />
          </header>
          {changes.length > 0 && (
            <ul className="space-y-1.5">
              {changes.map((c) => (
                <li key={c.text} className="break-words rounded-chip bg-wait px-3 py-1.5 text-small font-semibold text-warn-ink" data-testid="class-time-change">{c.text}</li>
              ))}
            </ul>
          )}
          <Notes enrollment={enrollment} notices={d.notices} host={host} times={{ start: d.batch.start, end: d.batch.end }} today={d.today} now={now} expected={expected} locale={locale} />
          {/* S10e Part A: message the host from the class (number fetched on tap, never in the page). */}
          {d.page_code && <ContactButton code={d.page_code} label={host ? tp("whatsapp", { name: host }) : tp("whatsappNoName")} quiet />}
        </div>

        {fees && fees.rows.length > 0 && (
          <Fees host={fees.host_first_name} items={feeItems(fees, { batch: d.batch.name, page: d.business, child: d.child }, locale, { fees: tf, roster: tr, pause: tpz })} month={`${d.today.slice(0, 7)}-01`} />
        )}
        <ProgressRow row={progress} enrollment={enrollment} />
        <RateRow row={rateRow} enrollment={enrollment} />

        <History rows={rows} today={d.today} host={host} locale={locale} />
        <RemoveFromClass enrollment={enrollment} batch={d.batch.name} />
        <StayFresh inMin={Math.max(toMinutes(staleAt(mine, d.today)) - now, 0)} />
      </main>
    </>
  );
}

export default withWords("app/(resident)/activities/[enrollment]/page", ParentClassPage);
