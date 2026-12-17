/**
 * S13a Part 4 · "Help me set a price": pure arithmetic on the host's own numbers. Never a market rate, never what
 * neighbours charge, never a range from anyone else's data (principle 6). Nothing is stored.
 *   cost      = materials + other costs ÷ expected classes / items (other costs only when both are given)
 *   withTime  = cost + minutes ÷ 60 × her hourly value
 *   × classes a month (class pages, optional: a monthly fee for one student)
 * Rupees, rounded to whole rupees at the end.
 */
export type PriceInput = { materials: number | null; minutes: number | null; hourly: number | null; other: number | null; expected: number | null; times?: number | null };
export type PriceResult = { materials: number; other: number; time: number; cost: number; total: number; times: number };

const n = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

export function priceSum(p: PriceInput): PriceResult | null {
  if (p.materials === null && p.minutes === null) return null;
  const times = Math.max(1, Math.floor(n(p.times)) || 1);
  const other = n(p.expected) > 0 ? n(p.other) / n(p.expected) : 0;
  const time = (n(p.minutes) / 60) * n(p.hourly);
  const cost = n(p.materials) + other;
  return {
    materials: Math.round(n(p.materials)),
    other: Math.round(other),
    time: Math.round(time),
    cost: Math.round(cost * times),
    total: Math.round((cost + time) * times),
    times,
  };
}

/** Digits only, up to `max` digits, as a number (or null when empty). Shared by every field of the sheet. */
export function readAmount(raw: string, maxDigits = 6): number | null {
  const d = raw.replace(/\D/g, "").slice(0, maxDigits);
  return d ? Number(d) : null;
}
