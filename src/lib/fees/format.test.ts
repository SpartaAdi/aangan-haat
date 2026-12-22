import { describe, expect, it } from "vitest";
import { type FeeRow, dueLine, fillTemplate, monthName, ledgerRow, monthStart, owed, shiftMonth, upiNote } from "./format";

const w = { off: "off", reason: (r: string) => (r === "sibling" ? "Sibling" : r), sessions: (n: number, fee: string) => `${n} classes × ${fee}`, paused: (from: string, to: string) => `Paused ${from.slice(8)}–${to.slice(8)}` };
const d = { base: 1500, amount: 1500, pct: null, off: null, reason: null, sessions: null };

describe("fees format (S7)", () => {
  it("monthStart accepts yyyy-mm only", () => {
    expect(monthStart("2026-12")).toBe("2026-12-01");
    expect(monthStart("2026-13")).toBeNull();
    expect(monthStart("x")).toBeNull();
    expect(monthStart(undefined)).toBeNull();
  });
  it("shiftMonth crosses years", () => {
    expect(shiftMonth("2026-01-01", -1)).toBe("2025-12-01");
    expect(shiftMonth("2026-12-01", 1)).toBe("2027-01-01");
  });
  it("monthName", () => {
    expect(monthName("2026-12-01", "en")).toBe("December 2026");
  });
  it("dueLine: plain, % discount, ₹ off, per class", () => {
    expect(dueLine(d, "en", w)).toBe("₹1,500");
    expect(dueLine({ ...d, amount: 1350, pct: 10, reason: "sibling" }, "en", w)).toBe("₹1,500 → ₹1,350 · 10% Sibling");
    expect(dueLine({ ...d, amount: 1300, off: 200 }, "en", w)).toBe("₹1,500 → ₹1,300 · ₹200 off");
    expect(dueLine({ ...d, base: 400, amount: 400, sessions: 2 }, "en", w)).toBe("2 classes × ₹200 = ₹400");
  });
  it("dueLine: a paused month shows the fee before, the fee now and the dates; a discount keeps its own line first (S13c)", () => {
    const pause = { from: "2026-12-08", to: "2026-12-16", before: 2000 };
    expect(dueLine({ ...d, base: 2000, amount: 1333, pause }, "en", w)).toBe("₹2,000 → ₹1,333 · Paused 08–16");
    expect(dueLine({ ...d, base: 2000, amount: 1200, pct: 10, reason: "sibling", pause: { ...pause, before: 1800 } }, "en", w)).toBe("₹2,000 → ₹1,800 · 10% Sibling → ₹1,200 · Paused 08–16");
  });
  it("fillTemplate drops missing parts cleanly", () => {
    expect(fillTemplate("Hi {parent}, {child}'s fee is {amount}.", { child: "Aarav", amount: "₹1,350" })).toBe("Hi , Aarav's fee is ₹1,350.");
  });
  it("upiNote", () => {
    expect(upiNote("Kathak", "2026-12-01", "Aarav")).toBe("Kathak Dec 2026 Aarav");
    expect(upiNote("Kathak", "2026-12-01", null)).toBe("Kathak Dec 2026");
  });
  it("owed: a waived month (No fee this month) is ₹0 — the Excel Amount column too; paid and unpaid keep the amount", () => {
    expect(owed({ amount: 1500, status: "waived" })).toBe(0);
    expect(owed({ amount: 1350, status: "due" })).toBe(1350);
    expect(owed({ amount: 1350, status: "paid" })).toBe(1350);
  });
  it("Excel line: a waived row exports Amount 0 and keeps the usual fee; Page only when given", () => {
    const r: FeeRow = {
      id: "x", enrollment: "e", batch: "Kathak", cycle: "monthly", child: "Aarav", parent: "Neha", phone: "9990000703", age_band: "5-7",
      base: 1500, amount: 1500, pct: null, off: null, reason: null, sessions: null, status: "waived", method: null,
      parent_said_at: null, marked_at: null, left: false,
    };
    const o = { locale: "en" as const, words: w, status: (x: FeeRow) => x.status };
    expect(ledgerRow(r, o)).toEqual({ batch: "Kathak", child: "Aarav", parent: "Neha", phone: "+91 99900 00703", fee: "₹1,500", amount: 0, status: "waived" });
    expect(ledgerRow({ ...r, status: "due" }, o).amount).toBe(1500);
    expect(ledgerRow(r, { ...o, page: "Kathak Studio" }).page).toBe("Kathak Studio");
  });
});
