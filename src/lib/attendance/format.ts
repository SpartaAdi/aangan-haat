/** Attendance display helpers (S6a). Pure; India time. */
import type { Locale } from "@/i18n/config";
import type { IsoDate } from "./rules";

const intl = (locale: Locale) => (locale === "hi" ? "hi-IN" : "en-IN");

/** "Sat, 5 Dec" */
export function dayDate(date: IsoDate, locale: Locale): string {
  return new Intl.DateTimeFormat(intl(locale), { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(`${date}T12:00:00+05:30`));
}

/** "5 Dec" (the WhatsApp message's {d MMM}) */
export function dayMonth(date: IsoDate, locale: Locale): string {
  return new Intl.DateTimeFormat(intl(locale), { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(`${date}T12:00:00+05:30`));
}

/** "Saturday" */
export function weekdayName(date: IsoDate, locale: Locale): string {
  return new Intl.DateTimeFormat(intl(locale), { weekday: "long", timeZone: "Asia/Kolkata" }).format(new Date(`${date}T12:00:00+05:30`));
}

/** The most recent date (today or before, ≤ 30 days back) that falls on one of the days. */
export function lastClassDay(days: number[], today: IsoDate): IsoDate {
  for (let i = 0; i <= 30; i++) {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - i);
    const js = d.getUTCDay();
    if (days.includes(js === 0 ? 7 : js)) return d.toISOString().slice(0, 10);
  }
  return today;
}

/** "12–15 Dec", "28 Dec–3 Jan", or "12 Dec" for one day (S6b leave notices). */
export function dateRange(from: IsoDate, to: IsoDate, locale: Locale): string {
  if (from === to) return dayMonth(from, locale);
  if (from.slice(0, 7) === to.slice(0, 7)) {
    const d = new Intl.DateTimeFormat(intl(locale), { day: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(`${from}T12:00:00+05:30`));
    return `${d}–${dayMonth(to, locale)}`;
  }
  return `${dayMonth(from, locale)}–${dayMonth(to, locale)}`;
}
