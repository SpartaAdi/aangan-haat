/**
 * Batches (S5): the form's pure rules. Name suggested from the style / category only (S6b), e.g. "Kathak".
 * Mirrors the checks in public.batch_save.
 */
export const AGE_BANDS = ["2-4", "5-7", "8-10", "11-13", "adults"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];
export const FEE_CYCLES = ["monthly", "per_session", "one_time"] as const;
export type FeeCycle = (typeof FEE_CYCLES)[number];
export const CAPACITY_CHIPS = [6, 8, 10, 12, 15] as const;
export const FEE_CHIPS = [1000, 1500, 2000, 2500] as const;
export const START_CHIPS = ["16:00", "16:30", "17:00", "18:00"] as const;
export const NAME_MAX = 60;
export const CAPACITY_MAX = 200;
export const FEE_MAX = 100000;

export type BatchDraft = {
  name: string;
  days: number[];
  start: string;
  end: string;
  age_band: AgeBand | "";
  /** S10d Part F: optional upper end of the age range (a child band above age_band); null/absent = one band. */
  age_band_to?: AgeBand | null;
  capacity: number | null;
  fee: number | null;
  cycle: FeeCycle;
};

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "4:30", "10:00" — short, no AM/PM (the name is a label, the full time is shown beside it). */
export function shortTime(hm: string): string {
  const [h, m] = hm.split(":").map(Number) as [number, number];
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")}`;
}

/** One hour later, capped at 22:00. */
export function plusHour(hm: string): string {
  const [h, m] = hm.split(":").map(Number) as [number, number];
  const t = Math.min(h * 60 + m + 60, 22 * 60);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export type DayWords = { days: string[]; weekdays: string; weekends: string; everyDay: string };

export function daysShort(days: number[], w: DayWords): string {
  const d = [...new Set(days)].sort((a, b) => a - b);
  if (d.length === 7) return w.everyDay;
  if (d.join() === "1,2,3,4,5") return w.weekdays;
  if (d.join() === "6,7") return w.weekends;
  return d.map((n) => w.days[n - 1] ?? "").join(" ");
}

/**
 * The suggested name is the style only ("Kathak"). Days and time are shown beside the name everywhere, and a name
 * that held them went stale when the batch changed (Aditya, 10 Dec, S6b test). The host can still type any name.
 */
export function suggestName(style: string): string {
  return style.trim().slice(0, NAME_MAX);
}

const DAY_PART = (p: string, w: DayWords) =>
  p === w.weekdays || p === w.weekends || p === w.everyDay || (p.split(" ").length > 0 && p.split(" ").every((x) => w.days.includes(x)));
const TIME_PART = /^(1[0-2]|[1-9]):[0-5]\d$/;

/**
 * A name the app made before S6b ("Kathak · Mon Wed · 4:30", "Yoga · Weekdays", "Chess · 7:00") → its style
 * ("Kathak"); a name the host typed (anything else) → null, never changed.
 */
export function oldAutoName(name: string, w: DayWords): string | null {
  const parts = name.split(" · ");
  if (parts.length < 2 || parts.length > 3 || !parts[0]!.trim()) return null;
  const rest = parts.slice(1);
  const ok =
    rest.length === 2 ? DAY_PART(rest[0]!, w) && TIME_PART.test(rest[1]!) : DAY_PART(rest[0]!, w) || TIME_PART.test(rest[0]!);
  return ok ? parts[0]!.trim() : null;
}

export type BatchProblem = "name" | "days" | "time" | "age" | "capacity" | "fee";

export function batchProblem(b: BatchDraft): BatchProblem | null {
  const n = b.name.trim();
  if (n.length < 1 || n.length > NAME_MAX || /\d{5}/.test(n) || /\b[ab]\s?\d{1,2}\s?[-/]\s?\d{2,4}\b/i.test(n)) return "name";
  if (!b.days.length || b.days.some((d) => !Number.isInteger(d) || d < 1 || d > 7)) return "days";
  if (!HM.test(b.start) || !HM.test(b.end) || b.end <= b.start) return "time";
  if (!b.age_band) return "age";
  if (b.capacity === null || !Number.isInteger(b.capacity) || b.capacity < 1 || b.capacity > CAPACITY_MAX) return "capacity";
  if (b.fee === null || !Number.isInteger(b.fee) || b.fee < 0 || b.fee > FEE_MAX) return "fee";
  return null;
}
