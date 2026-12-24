import { describe, expect, it } from "vitest";
import { isAway, requestMessage, requestTotal } from "./rules";

describe("away and request", () => {
  it("away covers its own date, then clears", () => {
    expect(isAway("2026-12-20", "2026-12-20")).toBe(true);
    expect(isAway("2026-12-20", "2026-12-21")).toBe(false);
    expect(isAway(null, "2026-12-21")).toBe(false);
  });
  it("builds the WhatsApp text with items, total, date, place and flat", () => {
    const lines = [
      { name: "Blouse stitching", qty: 2, price: 45000, unit: "per blouse" },
      { name: "Hem", qty: 0, price: 15000 },
    ];
    expect(requestTotal(lines)).toBe(90000);
    const text = requestMessage({
      hello: "Hi Riya, a request from Aangan for Riya Tailoring:",
      lines,
      totalLabel: "Total",
      date: "Sat, 21 Dec",
      dateLabel: "Preferred date",
      place: "At my home",
      placeLabel: "Where",
      fromLabel: "From",
      from: "B14-1203",
      footer: "Sent from Aangan",
    });
    expect(text).toContain("• 2 × Blouse stitching (per blouse) — ₹900");
    expect(text).not.toContain("Hem");
    expect(text).toContain("Total: ₹900");
    expect(text).toContain("Preferred date: Sat, 21 Dec");
    expect(text).toContain("Where: At my home");
    expect(text).toContain("From: B14-1203");
  });
});
