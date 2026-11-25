/**
 * Formatting — ARCHITECTURE.md §6 `humanDate()` and money. Pure, unit-tested.
 * Dates are always humanised ("Thu, 4 Dec · 4:30–5:30 PM · 1 hr"), never raw ISO.
 */
import type { Locale } from "@/i18n/config";

const TZ = "Asia/Kolkata";
const intlLocale = (locale: Locale) => (locale === "hi" ? "hi-IN" : "en-IN");

/** ₹1,500 · ₹1,23,456 · ₹99.50 — Indian digit grouping. */
export function formatINR(amount: number, locale: Locale = "en"): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** 12,34,567 — counts use Indian grouping too. */
export function formatCount(n: number, locale: Locale = "en"): string {
  return new Intl.NumberFormat(intlLocale(locale)).format(n);
}

function timeParts(d: Date, locale: Locale) {
  const parts = new Intl.DateTimeFormat(intlLocale(locale), {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: TZ,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { hm: `${get("hour")}:${get("minute")}`, period: get("dayPeriod").toUpperCase().replace(/\./g, "") };
}

export interface DurationUnits {
  hr: string;
  min: string;
}

const EN_UNITS: DurationUnits = { hr: "hr", min: "min" };

export function humanDuration(minutes: number, units: DurationUnits = EN_UNITS): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} ${units.min}`;
  if (m === 0) return `${h} ${units.hr}`;
  return `${h} ${units.hr} ${m} ${units.min}`;
}

/**
 * "Thu, 4 Dec · 4:30–5:30 PM · 1 hr" (with end) or "Thu, 4 Dec · 4:30 PM" (without).
 * Times shown in India time regardless of the phone's timezone.
 */
export function humanDate(
  start: Date,
  end?: Date,
  opts: { locale?: Locale; units?: DurationUnits } = {},
): string {
  const locale = opts.locale ?? "en";
  const day = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: TZ,
  }).format(start);
  const a = timeParts(start, locale);
  if (!end) return `${day} · ${a.hm} ${a.period}`;
  const b = timeParts(end, locale);
  const range = a.period === b.period ? `${a.hm}–${b.hm} ${b.period}` : `${a.hm} ${a.period}–${b.hm} ${b.period}`;
  const mins = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
  return `${day} · ${range} · ${humanDuration(mins, opts.units)}`;
}
