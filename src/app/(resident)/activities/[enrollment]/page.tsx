import { ArrowLeft } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { ProgressRow } from "@/components/aangan/ProgressRow";
import { RateRow } from "@/components/aangan/trust/RateRow";
import type { Locale } from "@/i18n/config";
import type { Notice, ParentRow } from "@/lib/attendance/notices";
import { indiaMinutes } from "@/lib/attendance/rules";
import { nthKey } from "@/lib/attendance/slots";
import { accountOrGuest } from "@/lib/auth/guard";
import { dateRange, dayDate } from "@/lib/attendance/format";
import { dayText, labelsFrom, timeRange } from "@/lib/host/timings";
import { batchWhen, type DayTimes } from "@/lib/roster/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { ParentClass } from "./ParentClass";
import { pushMode, vapidPublicKey } from "@/lib/push/config";
import { ParentFees } from "./ParentFees";
import { RemoveFromClass } from "./RemoveFromClass";
import { dueLine, monthName, owed, upiNote, type ParentFees as ParentFeesData } from "@/lib/fees/format";
import { formatINR } from "@/lib/rules/format";
import { isValidVpa, upiLink } from "@/lib/rules/links";
import { loadProgressRow } from "@/lib/levels/load";
import { loadRatingRow } from "@/lib/trust/load";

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
 * S6b · A parent's class screen (/activities/<enrolment>): one-tap notices to the host, and their own child's
 * attendance for the last 90 days. Only the confirmed parent of a trial / active enrolment gets anything; everyone
 * else gets "not found" — nothing about the child or the class.
 */
export default async function ParentClassPage({ params }: { params: Promise<{ enrollment: string }> }) {
  const { enrollment } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(enrollment)) notFound();
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?next=/activities/${enrollment}`);
  const supabase = await createSupabaseServer();
  const [{ data, error }, feesRes, rateRow, progress, t, tw, tf, tr, ts, tpz, locale] = await Promise.all([
    supabase.rpc("my_attendance", { p_enrollment: enrollment }),
    supabase.rpc("my_fees", { p_enrollment: enrollment }),
    loadRatingRow(enrollment),
    loadProgressRow(enrollment),
    getTranslations("parentClass"),
    getTranslations("when"),
    getTranslations("fees"),
    getTranslations("roster"),
    getTranslations("slot"),
    getTranslations("feePause"),
    getLocale() as Promise<Locale>,
  ]);
  if (error || !data) notFound();
  // S7: fees — this month's due and any unpaid one. Pay goes to the host's own UPI ID (never through Aangan).
  const fees = (feesRes.data ?? null) as ParentFeesData | null;
  const hostName = fees?.host_first_name ?? null;
  const feeWords = {
    off: tr("offWord"),
    reason: (r: string) => (r === "sibling" || r === "early_joiner" ? tr(`reasons.${r}`) : r),
    sessions: (n: number, fee: string) => tf("sessions", { n, fee }),
    paused: (from: string, to: string) => tpz("paused", { dates: dateRange(from, to, locale) }),
  };
  const d = data as Raw;
  const L = labelsFrom((k, v) => tw(k as never, v as never));
  // S6d: the usual times (weekday times grouped) on the Days line; one-date changes listed under it.
  const baseStart = d.batch.base_start ?? d.batch.start;
  const baseEnd = d.batch.base_end ?? d.batch.end;
  const split = !!d.batch.day_times && d.days.some((n) => !!d.batch.day_times?.[String(n)]);
  // S8: cancelled dates in the same list, by date ("Cancelled · Sat 12 Dec"); S10b: extra classes too.
  const changeLines = [
    ...(d.changes ?? []).map((c) => ({
      date: c.date,
      text: t("timeChange", { date: dayDate(c.date, locale), time: timeRange(c.start, c.end), usual: timeRange(c.usual_start, c.usual_end) }),
    })),
    ...(d.cancels ?? []).map((date) => ({ date, text: t("cancelledOn", { date: dayDate(date, locale) }) })),
    // S10b: "Extra class · Sat 14 Dec, 5–6 PM".
    ...(d.extras ?? []).map((x) => ({ date: x.date, text: t("extraOn", { date: dayDate(x.date, locale), time: timeRange(x.start, x.end) }) })),
    // S13c: "2nd class · Sat 26 Dec, 6–7 PM".
    ...(d.slots ?? []).map((x) => ({ date: x.date, text: ts("on", { nth: ts(nthKey(x.n)), date: dayDate(x.date, locale), time: timeRange(x.start, x.end) }) })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((c) => c.text);

  // S13c: two classes on one day = two lines, each with its time (worded here, so the screen's own code stays the same size).
  const rows: ParentRow[] = d.rows.map(({ start, end, n, ...r }) => {
    if (!start || !end) return r;
    const on = { date: dayDate(r.date, locale), time: timeRange(start, end) };
    return { ...r, label: n ? ts("on", { nth: ts(nthKey(n)), ...on }) : `${on.date}, ${on.time}` };
  });

  return (
    <>
      <TopBar
        title={t("title")}
        start={
          <Link href="/activities" prefetch={false} aria-label={t("back")} className="pressable -ml-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink" data-testid="back">
            <ArrowLeft className="size-6" aria-hidden />
          </Link>
        }
      />
      <ParentClass
        enrollment={enrollment}
        batch={d.batch.name}
        business={d.business}
        when={[split ? "" : timeRange(baseStart, baseEnd), d.batch.new_from ? tw("fromDay", { date: dayDate(d.batch.new_from, locale) }) : ""].filter(Boolean).join(" · ")}
        start={d.batch.start}
        end={d.batch.end}
        daysText={split ? batchWhen(d.days, baseStart, baseEnd, L, d.batch.day_times) : dayText(d.days, L)}
        changes={changeLines}
        cancelledToday={d.cancelled_today === true}
        extraToday={d.extra_today === true}
        days={d.days}
        joinedOn={d.joined_on}
        host={d.host_first_name}
        parent={d.parent_first_name}
        child={d.child}
        pageCode={d.page_code}
        today={d.today}
        nowMin={indiaMinutes()}
        notices={d.notices}
        rows={rows}
        locale={locale}
        alerts={{ mode: pushMode(), publicKey: vapidPublicKey() }}
        fees={
          <>
            {fees && fees.rows.length > 0 ? (
              <ParentFees
                host={hostName}
                items={fees.rows.map((r) => {
                  // The UPI ID shows only where the Pay button does (an unpaid due > 0 of her own linked child).
                  const upi = fees.upi && r.status === "due" && r.amount > 0 && isValidVpa(fees.upi) ? fees.upi : null;
                  return {
                    id: r.id,
                    month: monthName(r.period, locale),
                    line: dueLine(r, locale, feeWords),
                    // "No fee this month" shows ₹0; the small line keeps the usual fee (as on the host's Fees screen).
                    amount: formatINR(owed(r), locale),
                    status: r.status,
                    method: r.method,
                    said: r.parent_said_at !== null,
                    pay: upi ? upiLink({ vpa: upi, name: hostName ?? d.business, amount: r.amount, note: upiNote(d.batch.name, r.period, d.child) }) : null,
                    upi,
                  };
                })}
              />
            ) : null}
            <ProgressRow row={progress} enrollment={enrollment} />
            <RateRow row={rateRow} enrollment={enrollment} />
          </>
        }
        footer={<RemoveFromClass enrollment={enrollment} batch={d.batch.name} />}
      />
    </>
  );
}
