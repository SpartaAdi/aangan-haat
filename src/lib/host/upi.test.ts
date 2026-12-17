import { describe, expect, it } from "vitest";
import { sameUpiFor } from "./upi";

const row = (id: string, name: string, upi: string | null, closed: string | null = null) => ({ id, name, upi_id: upi, closed_at: closed, updated_at: "2026-12-17" });

describe("S13a · same UPI ID across pages", () => {
  it("offers another of her pages' UPI ID, never the page's own", () => {
    expect(sameUpiFor([row("a", "Chess", "priya@okicici"), row("b", "Priya's Kitchen", null)], "b")).toEqual({ upi: "priya@okicici", page: "Chess" });
    expect(sameUpiFor([row("a", "Chess", "priya@okicici")], "a")).toBeNull();
  });
  it("skips closed pages and pages without a UPI ID; first (most recently edited) wins", () => {
    expect(sameUpiFor([row("a", "Old", "old@ybl", "2026-12-01"), row("c", "Art", null), row("d", "Dance", "d@okaxis"), row("e", "Yoga", "e@okaxis")], "b")).toEqual({ upi: "d@okaxis", page: "Dance" });
    expect(sameUpiFor([], "b")).toBeNull();
  });
});
