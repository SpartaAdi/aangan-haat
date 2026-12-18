/**
 * S13a Part 2–3 · "How it's going": turns host_insights (one SQL read, every number from her own records) into cards
 * and the monthly summary text. Pure, so each card is unit-tested with fixed fixtures (src/lib/insights/cards.test.ts).
 * Small-numbers rule: no percentage when the base is under 5 — the raw count instead ("3 of 4").
 * No ratings, no comparison with other hosts, no society-wide number, no earnings or tax wording.
 */
export type InsightKey = "students" | "attendance" | "trials" | "fees" | "orders" | "jobs" | "top" | "unpaid" | "tiffin";
export type InsightCard = {
  key: InsightKey;
  value: number;
  prev?: number;
  base?: number;
  joined?: number;
  count?: number;
  item?: string;
  /** V2b (Q1): this "unpaid" card counts what Payments lists (last 30 days), not the month. */
  last30?: boolean;
};
export type Insights = {
  type: "class" | "food" | "service" | "made" | "event";
  /** First day of the month shown (YYYY-MM-DD), and of the month before. */
  month: string;
  prev: string;
  /** The day "now" means: today for this month, the last day for a past month. */
  upto: string;
  empty: boolean;
  cards: InsightCard[];
};
export type CardView = { key: InsightKey; number: string; sentence: string; compare?: string };

type Vars = Record<string, string | number>;
export type Words = {
  t: (key: string, vars?: Vars) => string;
  /** Whole rupees, Indian grouping: 1200 → "₹1,200". */
  inr: (rupees: number) => string;
  /** "December" / "दिसंबर". */
  month: (iso: string) => string;
};

export const SMALL_BASE = 5;
/** A whole-number percentage, or null when the base is too small to mean anything (under 5) or zero. */
export function pct(n: number, base: number): number | null {
  return base >= SMALL_BASE ? Math.round((n * 100) / base) : null;
}

export const MAX_CARDS = 4;

export function cardViews(d: Insights, w: Words, current: boolean): CardView[] {
  const { t } = w;
  const month = w.month(d.month);
  const prevMonth = w.month(d.prev);
  const when = current ? "now" : "past";
  const kind = d.type === "made" ? "made" : d.type === "service" ? "service" : "food";
  const out: CardView[] = [];
  for (const c of d.cards) {
    switch (c.key) {
      case "students":
        out.push({ key: c.key, number: String(c.value), sentence: t("students", { when, month }), compare: t("studentsOn", { n: c.prev ?? 0, month }) });
        break;
      case "attendance": {
        const base = c.base ?? 0;
        const p = pct(c.value, base);
        if (base === 0) out.push({ key: c.key, number: "0", sentence: t("attendanceNone", { when, month }) });
        else if (p === null) out.push({ key: c.key, number: t("nOfBase", { n: c.value, base }), sentence: t("attendanceSmall", { when, month }) });
        else out.push({ key: c.key, number: `${p}%`, sentence: t("attendance", { when, month }), compare: t("attendanceOf", { n: c.value, base }) });
        break;
      }
      case "trials": {
        const joined = c.joined ?? 0;
        const p = pct(joined, c.value);
        out.push({
          key: c.key,
          number: String(c.value),
          sentence: t("trials", { when, month }),
          compare: c.value === 0 ? undefined : p === null ? t("trialsJoined", { n: joined }) : t("trialsJoinedPct", { n: joined, pct: p }),
        });
        break;
      }
      case "fees":
        out.push({ key: c.key, number: w.inr(c.value), sentence: t("fees", { when, month }), compare: t("feesOf", { due: w.inr(c.base ?? 0) }) });
        break;
      case "orders":
      case "jobs":
        out.push({
          key: c.key,
          number: String(c.value),
          sentence: t("orders", { kind: c.key === "orders" ? "food" : kind, when, month }),
          compare: t("ordersPrev", { n: c.prev ?? 0, month: prevMonth }),
        });
        break;
      case "top":
        out.push({ key: c.key, number: c.item ?? "", sentence: t("top", { kind, when, month, n: c.value }) });
        break;
      case "unpaid":
        out.push({
          key: c.key,
          number: w.inr(Math.round(c.value / 100)),
          sentence: c.last30 ? t("unpaid30", { n: c.count ?? 0 }) : t("unpaid", { kind, n: c.count ?? 0, when, month }),
        });
        break;
      case "tiffin":
        out.push({ key: c.key, number: String(c.value), sentence: t("tiffin", { when, month }) });
        break;
    }
  }
  return out.slice(0, MAX_CARDS);
}

/**
 * V2b (Q1, Aditya 18 Dec 2026): "Unpaid" means one thing on every screen that shows it now: what the Payments screen
 * lists (food_unpaid / catalog_unpaid: not marked paid, last 30 days; for food also the unpaid tiffin dues). The Today
 * tile already counts exactly those rows, so the current "How it's going" card takes them too (amounts in paise).
 * The monthly summary keeps the month's own figure from host_insights, labelled as that month.
 */
export function withPaymentsUnpaid(d: Insights, paise: number[]): Insights {
  return {
    ...d,
    cards: d.cards.map((c) => (c.key === "unpaid" ? { key: "unpaid", value: paise.reduce((a, b) => a + b, 0), count: paise.length, last30: true } : c)),
  };
}

/** The monthly summary as one plain message (Copy / Share to WhatsApp). Same numbers as the cards, nothing added. */
export function summaryText(page: string, d: Insights, w: Words): string {
  const lines = cardViews(d, w, false).map((v) => `• ${v.sentence}: ${v.number}${v.compare ? ` (${v.compare})` : ""}`);
  return [w.t("summaryHead", { page, month: w.month(d.month) }), ...lines].join("\n");
}

/** Days 1–7 of the month (India time): the summary card shows. */
export function summaryDue(todayIso: string): boolean {
  return Number(todayIso.slice(8, 10)) <= 7;
}

/** The month before `todayIso`'s month, as YYYY-MM-01. */
export function lastMonth(todayIso: string): string {
  const y = Number(todayIso.slice(0, 4));
  const m = Number(todayIso.slice(5, 7));
  return m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
}
