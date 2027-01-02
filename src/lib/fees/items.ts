import "server-only";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { dateRange, dayMonth } from "@/lib/attendance/format";
import { firstName, indiaToday } from "@/lib/attendance/rules";
import type { CatalogJob } from "@/lib/catalog/load";
import type { FoodOrder, TiffinDue } from "@/lib/food/load";
import { rupees } from "@/lib/food/rules";
import { formatINR } from "@/lib/rules/format";
import { dueLine, fillTemplate, monthName, monthShort, monthWord, type DueWords, type FeeRow, type PaidMethod } from "./format";
import type { PayItem } from "./pay";
import { isOpen } from "./states";

/** "₹1,500 · Kathak": a line breaks after a dot, never before it. */
const dots = (parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ").replaceAll(" · ", "\u00a0· ");

export type FeePage = { id: string; name: string; upi: string | null };

/** The words of a fee's own line ("₹1,500 → ₹1,350 · 10% Sibling"), for the lists, the card and the reminder. */
export async function feeWords(): Promise<DueWords> {
  const [t, tr, tp, locale] = await Promise.all([getTranslations("fees"), getTranslations("roster"), getTranslations("feePause"), getLocale() as Promise<Locale>]);
  return {
    off: tr("offWord"),
    reason: (r) => (r === "sibling" || r === "early_joiner" ? tr(`reasons.${r}`) : r),
    sessions: (n, fee) => t("sessions", { n, fee }),
    paused: (from, to) => tp("paused", { dates: dateRange(from, to, locale) }),
  };
}

/**
 * R2b · class fees as lines of one page: what stands on Fees, on Today ("Neha says paid") and on the student's card.
 * The reminder names this page's batch and this page's own UPI ID, never another one's. `host` = her first name.
 */
export async function feeItems(rows: (FeeRow & { period?: string })[], page: FeePage, month: string, host: string, severalMonths = false): Promise<PayItem[]> {
  const [t, tr, tp, td, locale, words] = await Promise.all([getTranslations("fees"), getTranslations("roster"), getTranslations("pay"), getTranslations("myData"), getLocale() as Promise<Locale>, feeWords()]);
  const nameOf = (r: FeeRow) => r.child ?? r.parent ?? (r.phone ? t("noName", { tail: r.phone.slice(-4) }) : td("removedStudent"));
  // Two children with the same first name in one batch: the parent's name on the line tells them apart, so nobody marks
  // the wrong one. When no parent's name is known, the last digits of the number do.
  const seen = new Map<string, Set<string>>();
  for (const r of rows) seen.set(`${nameOf(r)}|${r.batch}`, (seen.get(`${nameOf(r)}|${r.batch}`) ?? new Set()).add(r.enrollment));
  return rows.map((r) => {
    const period = r.period ?? month;
    const money = formatINR(r.amount, locale);
    const line = dueLine(r, locale, words);
    const twins = (seen.get(`${nameOf(r)}|${r.batch}`)?.size ?? 0) > 1;
    const v = {
      parent: r.parent ?? "",
      child: r.child ?? "",
      batch: r.batch,
      month: monthShort(period, locale),
      amount: r.pause ? `${money} (${words.paused(r.pause.from, r.pause.to)})` : money,
      upi: page.upi ?? "",
      host: host || page.name,
    };
    const tpl = t.raw(r.parent ? (r.child ? "wa.withChild" : "wa.noChild") : r.child ? "wa.noParent" : "wa.nobody") as string;
    const text = [fillTemplate(tpl, v), page.upi ? fillTemplate(t.raw("wa.upi") as string, v) : null, fillTemplate(t.raw("wa.sign") as string, v)].filter(Boolean).join("\n");
    const none = r.status === "waived" || (r.status === "due" && !isOpen(r));
    // F4 (A24): the payment note, in the reminders' language. {how} stays open until it is known how it was paid.
    const note = [fillTemplate(t.raw(r.child ? "note.withChild" : "note.noChild") as string, { ...v, month: monthName(period, locale), amount: money, how: "{how}" }), host ? fillTemplate(t.raw("wa.sign") as string, v) : null].filter(Boolean).join("\n");
    const facts = [
      severalMonths ? monthName(period, locale) : null,
      none ? formatINR(0, locale) : money,
      r.status === "waived" && r.amount > 0 ? tp("usually", { amount: formatINR(r.amount, locale) }) : null,
      // Money arrives under the parent's name, so the line names the parent, as it always did.
      r.child && r.parent ? r.parent : twins && r.phone ? t("noName", { tail: r.phone.slice(-4) }) : null,
      r.batch,
      r.left ? tr("status.left") : null,
    ];
    return {
      kind: "fee",
      id: r.id,
      page: page.id,
      name: nameOf(r),
      amount: r.amount,
      money,
      state: none ? "waived" : r.status === "due" ? (r.parent_said_at ? "said" : "due") : r.status,
      how: r.method,
      facts: dots(facts),
      // Only when it adds something: not the same amount twice (S7b).
      why: line === money || (none && r.amount === r.base) ? "" : dots([line]),
      to: r.parent ?? r.child,
      ask: r.phone && !none && r.status === "due" ? { text, phone: r.phone } : null,
      // S12a (Q3): the parent took the details back → the fee's line stays, without a name, a number or a card.
      student: r.phone ? r.enrollment : null,
      period,
      month: monthWord(period, indiaToday(), locale),
      batch: r.batch,
      note: r.phone && !none ? { text: note, phone: r.phone } : null,
    } satisfies PayItem;
  });
}

/** R2b · "Neha says paid" on Today: who says so, and for whom, how much and which class. An earlier month is named. */
export async function saidItems(rows: (FeeRow & { period?: string })[], month: string, host = ""): Promise<(PayItem & { title: string })[]> {
  if (!rows.length) return [];
  const t = await getTranslations("queue");
  // The page's UPI ID isn't at hand here, so no reminder: the card brings it with the right one.
  const items = await feeItems(rows, { id: "", name: "", upi: null }, month, host);
  return items.map((i, k) => {
    const r = rows[k]!;
    return {
      ...i,
      ask: null,
      title: r.parent ? t("saysPaid", { name: firstName(r.parent) || r.parent }) : t("parentSaysPaid"),
      facts: dots([r.child, i.money, i.period !== month ? i.month : null, r.batch]),
    };
  });
}

type Order = Pick<FoodOrder, "id" | "name" | "tower" | "paid_method" | "total" | "lines"> & { on: string };

/**
 * R2b · orders, tiffin months and jobs as lines of one page. No number is stored with them, so the message opens
 * WhatsApp and she picks the chat; the tower stands here, the flat only in Orders.
 */
export async function saleItems(page: FeePage, orders: { food: FoodOrder[] } | { jobs: CatalogJob[] }, dues: TiffinDue[] = []): Promise<PayItem[]> {
  const [t, tc, locale] = await Promise.all([getTranslations("food"), getTranslations("catalog"), getLocale() as Promise<Locale>]);
  const food = "food" in orders;
  const ask = food ? t : tc;
  const list: Order[] = food ? orders.food.map((o) => ({ ...o, on: o.pickup_on })) : orders.jobs;
  const months = dues.map((d) => {
    const month = monthName(d.month, locale);
    const v = { name: d.name ?? "", page: page.name, month, total: rupees(d.amount) };
    const how = (d.paid_method ?? null) as PaidMethod | null;
    return {
      kind: "tiffin",
      id: d.id,
      page: page.id,
      name: d.name ?? t("removedCustomer"),
      amount: d.amount,
      money: v.total,
      state: how ? "paid" : "due",
      how,
      facts: dots([v.total, d.tower, t("dueLine", { plan: d.plan, month })]),
      why: "",
      to: d.name,
      ask: d.name && !how ? { text: page.upi ? t("dueAskText", { ...v, upi: page.upi }) : t("dueAskTextNoUpi", v), phone: null } : null,
      student: null,
      month,
    } satisfies PayItem;
  });
  const rows = list.map((o) => {
    const v = { name: o.name, page: page.name, date: dayMonth(o.on, locale), total: rupees(o.total) };
    return {
      kind: food ? "food" : "catalog",
      id: o.id,
      page: page.id,
      name: o.name,
      amount: o.total,
      money: v.total,
      state: o.paid_method ? "paid" : "due",
      how: o.paid_method,
      facts: dots([v.total, o.tower, v.date, o.lines.map((l) => `${l.qty}\u00a0×\u00a0${l.name}`).join(", ")]),
      why: "",
      to: o.name,
      ask: o.paid_method ? null : { text: page.upi ? ask("payAskText", { ...v, upi: page.upi }) : ask("payAskTextNoUpi", v), phone: null },
      student: null,
    } satisfies PayItem;
  });
  return [...months, ...rows];
}

export const hostFirstName = (full: string | null | undefined): string => firstName(full ?? "") ?? "";
