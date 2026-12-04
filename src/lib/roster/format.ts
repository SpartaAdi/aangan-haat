/** Display helpers for batches (S5). Pure. */
import { dayText, timeRange, type TimingLabels } from "@/lib/host/timings";
import { formatINR } from "@/lib/rules/format";
import type { Locale } from "@/i18n/config";

/** "Mon, Wed · 4:30–5:30 PM" in the viewer's language. */
export function batchWhen(days: number[], start: string, end: string, L: TimingLabels): string {
  return [dayText(days, L), timeRange(start, end)].filter(Boolean).join(" · ");
}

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
