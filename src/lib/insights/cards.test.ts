import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import { cardViews, lastMonth, pct, summaryDue, summaryText, withPaymentsUnpaid, type Insights, type Words } from "./cards";

const words = (messages: typeof en, locale: "en" | "hi"): Words => {
  const t = createTranslator({ locale, messages, namespace: "insights" });
  return {
    t: (k, v) => t(k as never, v as never),
    inr: (r) => `₹${r.toLocaleString("en-IN")}`,
    month: (iso) => new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)),
  };
};
const W = words(en, "en");
const base = { month: "2026-11-01", prev: "2026-10-01", upto: "2026-11-30", empty: false } as const;

// The same fixtures as supabase/tests/database/s13a_host_helpers.test.sql, so each card is traceable end to end.
const classData: Insights = {
  ...base,
  type: "class",
  cards: [
    { key: "students", value: 2, prev: 2 },
    { key: "attendance", value: 3, base: 4 },
    { key: "trials", value: 2, joined: 1 },
    { key: "fees", value: 1000, base: 2000 },
  ],
};

describe("S13a · insight cards", () => {
  it("small-numbers rule: no % under a base of 5", () => {
    expect(pct(3, 4)).toBeNull();
    expect(pct(4, 5)).toBe(80);
    expect(pct(0, 0)).toBeNull();
  });
  it("students: count + on the 1st", () => {
    expect(cardViews(classData, W, false)[0]).toEqual({ key: "students", number: "2", sentence: "Students at the end of November", compare: "2 on 1 November" });
    expect(cardViews(classData, W, true)[0]!.sentence).toBe("Students now");
  });
  it("attendance under 5 marked: the raw count, never a %", () => {
    const v = cardViews(classData, W, true)[1]!;
    expect(v.number).toBe("3 of 4");
    expect(v.number).not.toContain("%");
  });
  it("attendance with 5+ marked: % plus the counts it came from", () => {
    const v = cardViews({ ...classData, cards: [{ key: "attendance", value: 18, base: 20 }] }, W, true)[0]!;
    expect(v).toMatchObject({ number: "90%", compare: "18 present of 20 marked" });
  });
  it("attendance with nothing marked says so, with no %", () => {
    expect(cardViews({ ...classData, cards: [{ key: "attendance", value: 0, base: 0 }] }, W, true)[0]).toMatchObject({ number: "0", sentence: "No attendance marked yet this month" });
  });
  it("trials → joined (no % under 5)", () => {
    expect(cardViews(classData, W, true)[2]).toMatchObject({ number: "2", compare: "1 joined" });
    expect(cardViews({ ...classData, cards: [{ key: "trials", value: 6, joined: 3 }] }, W, true)[0]!.compare).toBe("3 joined (50%)");
  });
  it("fees: what she marked paid, labelled exactly that, of what's due", () => {
    expect(cardViews(classData, W, true)[3]).toEqual({ key: "fees", number: "₹1,000", sentence: "Fees you marked paid this month", compare: "of ₹2,000 due" });
  });
  it("food: orders vs last month, most ordered, not marked paid, tiffin", () => {
    const food: Insights = {
      ...base,
      type: "food",
      cards: [
        { key: "orders", value: 3, prev: 1 },
        { key: "top", item: "Rajma chawal", value: 3 },
        { key: "unpaid", value: 32000, count: 2 },
        { key: "tiffin", value: 1 },
      ],
    };
    const v = cardViews(food, W, false);
    expect(v[0]).toMatchObject({ number: "3", sentence: "Orders in November", compare: "October: 1" });
    expect(v[1]).toMatchObject({ number: "Rajma chawal", sentence: "Most ordered in November · 3" });
    expect(v[2]).toMatchObject({ number: "₹320", sentence: "Not marked paid, from November · 2 orders" });
    expect(v[3]).toMatchObject({ number: "1", sentence: "Tiffin subscribers at the end of November" });
  });
  it("V2b Q1: the current unpaid card takes what Payments lists (last 30 days); other cards and the summary stay", () => {
    const food: Insights = { ...base, type: "food", cards: [{ key: "orders", value: 3, prev: 1 }, { key: "unpaid", value: 32000, count: 2 }] };
    // Payments: two orders (₹300, ₹100) + one tiffin due (₹3,000), in paise.
    const now = withPaymentsUnpaid(food, [30000, 10000, 300000]);
    expect(now.cards[0]).toEqual(food.cards[0]);
    expect(now.cards[1]).toEqual({ key: "unpaid", value: 340000, count: 3, last30: true });
    expect(cardViews(now, W, true)[1]).toMatchObject({ number: "₹3,400", sentence: "Not marked paid, last 30 days · 3 on Payments" });
    expect(cardViews(withPaymentsUnpaid(food, []), W, true)[1]).toMatchObject({ number: "₹0", sentence: "Not marked paid, last 30 days · 0 on Payments" });
    // A page without an unpaid card (class) is left alone.
    expect(withPaymentsUnpaid(classData, [100])).toEqual(classData);
    // The monthly summary is built from host_insights as before: the month's own figure.
    expect(cardViews(food, W, false)[1]!.sentence).toBe("Not marked paid, from November · 2 orders");
  });
  it("service: jobs wording", () => {
    const svc: Insights = { ...base, type: "service", cards: [{ key: "jobs", value: 2, prev: 0 }, { key: "top", item: "Blouse stitching", value: 2 }, { key: "unpaid", value: 90000, count: 1 }] };
    const v = cardViews(svc, W, true);
    expect(v.map((x) => x.sentence)).toEqual(["Jobs this month so far", "Most asked for this month · 2", "Not marked paid yet · 1 job"]);
    expect(v[2]!.number).toBe("₹900");
  });
  it("made: orders wording", () => {
    const made: Insights = { ...base, type: "made", cards: [{ key: "jobs", value: 1, prev: 4 }] };
    expect(cardViews(made, W, true)[0]!.sentence).toBe("Orders this month so far");
  });
  it("never more than 4 cards", () => {
    const many: Insights = { ...classData, cards: [...classData.cards, { key: "tiffin", value: 1 }] };
    expect(cardViews(many, W, true)).toHaveLength(4);
  });
  it("monthly summary: same numbers, no earnings or tax words, en + hi", () => {
    const text = summaryText("Asha Chess", classData, W);
    expect(text.split("\n")).toEqual([
      "Asha Chess · November",
      "• Students at the end of November: 2 (2 on 1 November)",
      "• Marked present in November: 3 of 4",
      "• Free trials asked for in November: 2 (1 joined)",
      "• Fees you marked paid for November: ₹1,000 (of ₹2,000 due)",
    ]);
    const hiText = summaryText("Asha Chess", classData, words(hi as unknown as typeof en, "hi"));
    for (const t of [text, hiText]) expect(t).not.toMatch(/earn|income|profit|tax|कमाई|टैक्स|आय/i);
    expect(hiText).toContain("नवंबर");
  });
  it("summary shows on days 1–7 only; last month rolls over the year", () => {
    expect(summaryDue("2027-01-01")).toBe(true);
    expect(summaryDue("2027-01-07")).toBe(true);
    expect(summaryDue("2027-01-08")).toBe(false);
    expect(lastMonth("2027-01-03")).toBe("2026-12-01");
    expect(lastMonth("2026-12-17")).toBe("2026-11-01");
  });
});
