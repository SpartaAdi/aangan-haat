/** Display helpers for batches (S5). Pure. */
import { dayText, timeRange, type TimingLabels } from "@/lib/host/timings";
import { formatINR } from "@/lib/rules/format";
import type { Locale } from "@/i18n/config";

/** S6d: ISO weekday ("1"–"7") → [start, end] for the days that run at another time than the batch's own. */
export type DayTimes = Record<string, [string, string]>;

/**
 * "Mon, Wed · 4:30–5:30 PM" in the viewer's language. S6d: with weekday times, one group per time, in day order:
 * "Mon–Wed 3:30–4 PM · Thu, Fri 6:30–7:30 PM". Overrides for days the batch doesn't run are ignored.
 */
export function batchWhen(days: number[], start: string, end: string, L: TimingLabels, dayTimes?: DayTimes | null): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  const groups = new Map<string, number[]>();
  for (const d of sorted) {
    const t = dayTimes?.[String(d)];
    const key = t ? `${t[0]}|${t[1]}` : `${start}|${end}`;
    const g = groups.get(key);
    if (g) g.push(d);
    else groups.set(key, [d]);
  }
  if (groups.size <= 1) {
    const [s, e] = (groups.keys().next().value ?? `${start}|${end}`).split("|");
    return [dayText(sorted, L), timeRange(s, e)].filter(Boolean).join(" · ");
  }
  return [...groups.entries()]
    .map(([key, ds]) => {
      const [s, e] = key.split("|");
      return `${dayText(ds, L)} ${timeRange(s, e)}`;
    })
    .join(" · ");
}

/** S6d: a batch's time on one ISO weekday (the weekday time, else the batch's own). */
export function timeOnDay(dow: number, start: string, end: string, dayTimes?: DayTimes | null): [string, string] {
  return dayTimes?.[String(dow)] ?? [start, end];
}

/** R2b: this week's old times while a new weekly time waits for its Monday (`batch.times_before`). */
export type TimesBefore = { until: string; days: DayTimes };
type Timed = { start_time: string; end_time: string; day_times?: DayTimes | null; times_before?: TimesBefore | null };

/** A batch's weekly time on one date. The same rule as private.usual_start / usual_end in the database. */
export function timeOnDate(date: string, b: Timed): [string, string] {
  const dow = String(new Date(`${date}T00:00:00Z`).getUTCDay() || 7);
  const before = b.times_before && date < b.times_before.until ? b.times_before.days[dow] : undefined;
  return before ?? b.day_times?.[dow] ?? [b.start_time, b.end_time];
}

/** The Monday a waiting weekly time starts on; null when nothing waits any more. */
export const newTimesFrom = (b: Timed, today: string): string | null => (b.times_before && b.times_before.until > today ? b.times_before.until : null);

/** "3 Dec" (India time) from a yyyy-mm-dd date. */
export function shortDate(isoDate: string, locale: Locale): string {
  const d = new Date(`${isoDate}T12:00:00+05:30`);
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(d);
}

/** "10% Sibling", "₹200 off · Early joiner", or null. `reasonText` turns a stored reason key into words. */
export function discountText(
  d: { discount_pct: number | null; discount_off: number | null; discount_reason: string | null },
  locale: Locale,
  offWord: string,
  reasonText: (r: string) => string,
): string | null {
  const why = d.discount_reason ? reasonText(d.discount_reason) : "";
  if (d.discount_pct !== null) return [`${d.discount_pct}%`, why].filter(Boolean).join(" ");
  if (d.discount_off !== null) return [`${formatINR(d.discount_off, locale)} ${offWord}`, why].filter(Boolean).join(" · ");
  return null;
}
