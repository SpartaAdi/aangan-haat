/**
 * Per-student discount (S5). Stored as discount_pct (5/10/15/20) or discount_off (₹) + an optional reason; the final
 * fee is always computed when read. Mirrors public.fee_after_discount — the same cases are tested in both
 * (discount.test.ts and supabase/tests/database/s5_roster.test.sql). Host-only until S7.
 */
export const DISCOUNT_PCTS = [5, 10, 15, 20] as const;
export const REASON_KEYS = ["sibling", "early_joiner"] as const;
export const REASON_MAX = 40;

export type Discount = { pct: number | null; off: number | null; reason: string | null };

export function feeAfterDiscount(fee: number, pct: number | null, off: number | null): number {
  if (pct !== null) return Math.max(Math.round((fee * (100 - pct)) / 100), 0);
  if (off !== null) return Math.max(fee - off, 0);
  return fee;
}

export function discountValid(fee: number, d: Discount): boolean {
  if (d.pct !== null && d.off !== null) return false;
  if (d.pct !== null && !(DISCOUNT_PCTS as readonly number[]).includes(d.pct)) return false;
  if (d.off !== null && (!Number.isInteger(d.off) || d.off < 1 || d.off > fee)) return false;
  if (d.reason !== null && (d.reason.trim().length < 1 || d.reason.trim().length > REASON_MAX)) return false;
  return true;
}

export const hasDiscount = (d: { pct: number | null; off: number | null }) => d.pct !== null || d.off !== null;
