import { describe, expect, it } from "vitest";
import { discountValid, feeAfterDiscount } from "./discount";

// Same cases as supabase/tests/database/s5_roster.test.sql (public.fee_after_discount).
describe("feeAfterDiscount mirrors SQL", () => {
  it.each([
    [1500, 10, null, 1350],
    [1500, 15, null, 1275],
    [999, 5, null, 949],
    [1250, 20, null, 1000],
    [1500, null, 200, 1300],
    [1500, null, null, 1500],
    [350, 5, null, 333],
  ])("fee %i, %s%%, ₹%s off → %i", (fee, pct, off, want) => {
    expect(feeAfterDiscount(fee, pct, off)).toBe(want);
  });
});

describe("discountValid", () => {
  it("chips only, one kind, ₹ off ≤ fee", () => {
    expect(discountValid(1500, { pct: 10, off: null, reason: "sibling" })).toBe(true);
    expect(discountValid(1500, { pct: 12, off: null, reason: null })).toBe(false);
    expect(discountValid(1500, { pct: 10, off: 100, reason: null })).toBe(false);
    expect(discountValid(1500, { pct: null, off: 1501, reason: null })).toBe(false);
    expect(discountValid(1500, { pct: null, off: 200, reason: "x".repeat(41) })).toBe(false);
  });
});
