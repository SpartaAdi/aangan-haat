/**
 * S13e · Ratings, recommendations, facts and milestones (pure). Who may do what, and what may be shown, is decided in
 * the database (20270103100000_s13e_trust.sql); this file only reads its answers and the forms.
 */
export type Stars = { avg: number; n: number; learners: boolean };
/** Every key only when it may be shown: stars / recommends from 5, classes from 10. since = "YYYY-MM". */
export type PublicTrust = { since?: string; classes?: number; stars?: Stars; recommends?: number };

export const SCORES = ["teaching", "behaviour", "service"] as const;
export type Score = (typeof SCORES)[number];
export const POINTS = [1, 2, 3, 4, 5] as const;

export type RateState = "ok" | "off" | "gone" | "own" | "flat" | "link" | "marks";
export type MyRating = {
  business: string;
  page: string;
  host: string | null;
  state: RateState;
  mine: { overall: number } & Record<Score, number | null> | null;
};

export type MyTrust = {
  ratings: { business: string; code: string; page: string; overall: number; date: string; can_change: boolean }[];
  recommendations: { business: string; page: string; date: string }[];
  can_rate: { code: string; page: string }[];
};
export const hasTrust = (m: MyTrust | null): m is MyTrust => !!m && m.ratings.length + m.recommendations.length + m.can_rate.length > 0;

export type Average = { avg: number; n: number };
export type HostTrust = {
  page: string;
  type: string;
  /** null = the switch is Off, or not a class page. */
  ratings: ({ hidden: boolean; n?: number; avg?: number; learners?: boolean } & Partial<Record<Score, Average | null>>) | null;
  milestones: Record<MilestoneKey, number | null> | null;
  recommends: number | null;
};

export const MILESTONES = [
  { key: "classes", goal: 10 },
  { key: "families", goal: 5 },
  { key: "months", goal: 3 },
  { key: "fees", goal: 3 },
  { key: "ratings", goal: 5 },
] as const;
export type MilestoneKey = (typeof MILESTONES)[number]["key"];

/** The milestones to list: a null number means "not for this host" (all classes free, ratings Off) and is left out. */
export function milestones(m: HostTrust["milestones"]): { key: MilestoneKey; goal: number; n: number; done: boolean }[] {
  if (!m) return [];
  return MILESTONES.flatMap(({ key, goal }) => {
    const n = m[key];
    return typeof n === "number" ? [{ key, goal, n, done: n >= goal }] : [];
  });
}

export type Switches = { ratings: boolean; recommendations: boolean };
/** The host screen's name, or null when it would have nothing on it (a food page while recommendations are Off). */
export function hostTitle(type: string, s: Switches): "titleBoth" | "titleMilestones" | "titleRecs" | null {
  if (type === "class") return s.ratings ? "titleBoth" : "titleMilestones";
  return s.recommendations ? "titleRecs" : null;
}

/** A form's 1–5, or null for "No answer" and anything else. */
export function point(v: unknown): number | null {
  return typeof v === "string" && /^[1-5]$/.test(v) ? Number(v) : null;
}

/** "2027-01" → "Jan 2027". */
export function sinceMonth(ym: string, locale: string): string | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return null;
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));
}

export const ratePath = (code: string, enrollment?: string | null) => `/activities/rate/${code}${enrollment ? `?c=${enrollment}` : ""}`;

export const HIDE_REASONS = ["organised", "complaint", "legal"] as const;
export type HideReason = (typeof HIDE_REASONS)[number];
export type AdminRatings = Switches & {
  pages: Record<string, { n: number; avg: number | null; hidden: HideReason | null; days: { date: string; n: number }[] }>;
};
