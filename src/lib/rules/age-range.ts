/**
 * S10d Part F · a batch's age range: `from` (age_band, any band incl. adults) + optional `to` (a child band above it).
 * Pure helpers shared by the batch form, cards, the feed filter and trials.
 */
export const CHILD_ORDER = ["2-4", "5-7", "8-10", "11-13"] as const;

const idx = (b: string | null | undefined) => (b ? (CHILD_ORDER as readonly string[]).indexOf(b) : -1);

/** The stored upper end: a child band strictly above `from`, else null (same rule as private.band_to). */
export function normaliseTo(from: string, to: string | null | undefined): string | null {
  const f = idx(from);
  const t = idx(to);
  return f >= 0 && t > f ? (to as string) : null;
}

/** Every band the batch covers ("5-7" + "8-10" → ["5-7", "8-10"]; no range → [from]). */
export function bandsCovered(from: string, to: string | null | undefined): string[] {
  const end = normaliseTo(from, to);
  if (!end) return [from];
  return CHILD_ORDER.slice(idx(from), idx(end) + 1);
}

/** "5–10" (range) or "5–7" (one band), for the existing "Ages {band}" / "{band} yrs" keys. */
export function rangeText(from: string, to: string | null | undefined): string {
  const end = normaliseTo(from, to);
  if (!end) return from.replace("-", "–");
  return `${from.split("-")[0]}–${end.split("-")[1]}`;
}

/** Is this child's band inside the batch's range? (Adult batches: only "adults".) */
export function inRange(band: string, from: string, to: string | null | undefined): boolean {
  return bandsCovered(from, to).includes(band);
}
