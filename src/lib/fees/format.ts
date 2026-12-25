/** Fees (S7): pure display helpers. India time; amounts in whole rupees. */
import type { Locale } from "@/i18n/config";
import { formatINR } from "@/lib/rules/format";

export type DueStatus = "due" | "paid" | "waived";
export type PaidMethod = "upi" | "cash" | "other";

/** One due as the host's Fees screen gets it (SQL fees_month). */
export type FeeRow = {
  id: string;
  enrollment: string;
  batch: string;
  cycle: "monthly" | "per_session" | "one_time";
  child: string | null;
  parent: string | null;
  phone: string | null;
  age_band: string;
  base: number;
  amount: number;
  pct: number | null;
  off: number | null;
  reason: string | null;
  sessions: number | null;
  status: DueStatus;
  method: PaidMethod | null;
  parent_said_at: string | null;
  marked_at: string | null;
  left: boolean;
  /** S13c: part of the month paused (a monthly fee). `before` = the fee after any discount, before the pause. */
  pause?: { from: string; to: string; before: number };
};

export type FeesMonth = { month: string; upi: string | null; collected: number; pending: number; waived: number; rows: FeeRow[] };

/** One due as the parent gets it (SQL my_fees). */
export type ParentDue = Pick<FeeRow, "id" | "base" | "amount" | "pct" | "off" | "reason" | "sessions" | "status" | "method" | "parent_said_at" | "marked_at" | "pause"> & {
  period: string;
};
export type ParentFees = { upi: string | null; host_first_name: string | null; rows: ParentDue[] };

const MONTH = /^(\d{4})-(\d{2})$/;

/** "2026-12" → "2026-12-01"; anything else → null. */
export function monthStart(m: string | undefined | null): string | null {
  const x = m ? MONTH.exec(m) : null;
  if (!x) return null;
  const mm = Number(x[2]);
  return mm >= 1 && mm <= 12 ? `${x[1]}-${x[2]}-01` : null;
}

/** "2026-12-01" + n months → "2026-11-01" etc. */
export function shiftMonth(period: string, n: number): string {
  const [y, m] = period.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

/** "December 2026" / "दिसंबर 2026" */
export function monthName(period: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${period.slice(0, 7)}-01T00:00:00Z`),
  );
}

/** "December" in the running year, "November 2025" in another one. */
export function monthWord(period: string, today: string, locale: Locale): string {
  if (period.slice(0, 4) !== today.slice(0, 4)) return monthName(period, locale);
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { month: "long", timeZone: "UTC" }).format(new Date(`${period.slice(0, 7)}-01T00:00:00Z`));
}

/** "Dec 2026" — short, for the UPI note and the reminder. */
export function monthShort(period: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${period.slice(0, 7)}-01T00:00:00Z`),
  );
}

export type DueWords = { off: string; reason: (r: string) => string; sessions: (n: number, fee: string) => string; paused: (from: string, to: string) => string };

/**
 * "₹1,500 → ₹1,350 · 10% Sibling" with a discount, "₹1,500" without; per class: "2 classes × ₹200 = ₹400".
 * A discount is shown only to the host and to that student's own parent.
 */
export function dueLine(d: Pick<FeeRow, "base" | "amount" | "pct" | "off" | "reason" | "sessions" | "pause">, locale: Locale, w: DueWords): string {
  // S13c: "₹2,000 → ₹1,333 · Paused 8–16 Dec" (after a discount: its own line first).
  if (d.pause) {
    const { pause, ...rest } = d;
    return `${dueLine({ ...rest, amount: pause.before }, locale, w)} → ${formatINR(d.amount, locale)} · ${w.paused(pause.from, pause.to)}`;
  }
  const why = d.reason ? w.reason(d.reason) : "";
  const disc = d.pct !== null ? [`${d.pct}%`, why].filter(Boolean).join(" ") : d.off !== null ? [`${formatINR(d.off, locale)} ${w.off}`, why].filter(Boolean).join(" · ") : null;
  const base =
    d.sessions !== null && d.sessions > 0 ? `${w.sessions(d.sessions, formatINR(Math.round(d.base / d.sessions), locale))} = ${formatINR(d.base, locale)}` : formatINR(d.base, locale);
  return disc && d.amount !== d.base ? `${base} → ${formatINR(d.amount, locale)} · ${disc}` : base;
}

/** WhatsApp reminder, filled from a translated template ({parent} {child} {batch} {month} {amount} {upi} {host}). */
export function fillTemplate(tpl: string, v: Record<string, string>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "").replace(/[ \t]+/g, " ").trim();
}

/** The UPI note the host sees in her bank app: "Kathak Dec 2026 Aarav" (≤ 50 characters, cut by upiLink). */
export function upiNote(batch: string, period: string, child: string | null): string {
  return [batch, monthShort(period, "en"), child ?? ""].filter(Boolean).join(" ");
}

/**
 * What is actually owed for a due: ₹0 for "No fee this month" (waived), else the amount. The Fees screen, the
 * parent's card and the Excel Amount column all show this; the usual fee stays in the Fee line (S7c bug fix).
 */
export function owed(d: Pick<FeeRow, "amount" | "status">): number {
  return d.status === "waived" ? 0 : d.amount;
}

/** One Excel line per due (S7). Amount = what is owed (₹0 when waived); Fee keeps the usual fee. Page only with 2+ pages. */
export function ledgerRow(
  r: FeeRow,
  o: { locale: Locale; words: DueWords; status: (r: FeeRow) => string; page?: string },
): Record<string, string | number> {
  return {
    ...(o.page !== undefined ? { page: o.page } : {}),
    batch: r.batch,
    child: r.child ?? "",
    parent: r.parent ?? "",
    phone: r.phone ? `+91 ${r.phone.slice(0, 5)} ${r.phone.slice(5)}` : "",
    fee: dueLine(r, o.locale, o.words),
    amount: owed(r),
    status: o.status(r),
  };
}
