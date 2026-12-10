import { describe, expect, it } from "vitest";
import { dueLine, fillTemplate, monthName, monthStart, shiftMonth, upiNote } from "./format";

const w = { off: "off", reason: (r: string) => (r === "sibling" ? "Sibling" : r), sessions: (n: number, fee: string) => `${n} classes × ${fee}` };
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
  it("fillTemplate drops missing parts cleanly", () => {
    expect(fillTemplate("Hi {parent}, {child}'s fee is {amount}.", { child: "Aarav", amount: "₹1,350" })).toBe("Hi , Aarav's fee is ₹1,350.");
  });
  it("upiNote", () => {
    expect(upiNote("Kathak", "2026-12-01", "Aarav")).toBe("Kathak Dec 2026 Aarav");
    expect(upiNote("Kathak", "2026-12-01", null)).toBe("Kathak Dec 2026");
  });
});
