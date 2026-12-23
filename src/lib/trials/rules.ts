/**
 * S10 · Free trials. Pure helpers (unit-tested). The database decides everything that matters (slots, seats, limits,
 * who sees the address); these only word and check what the screens show.
 */
import { timeRange } from "@/lib/host/time-range";

/** The consent wording version the screens show (messages/*.json › consentChild). Change the words → bump this, and
 * add the new version to private.child_consent_version_ok() in a migration. */
export const CHILD_CONSENT_VERSION = "child-1";

/** S13c: the trial whose Enrol was just refused as full (Trial requests › "Keep a waitlist?"). */
export const FULL_TRIAL_COOKIE = "aangan_full_trial";

/** S13g1: the holiday just saved on Message ("batch|all.from.to"), so that screen can say who has a trial in it. */
export const HOLIDAY_COOKIE = "aangan_holiday";

export type AgeBand = "2-4" | "5-7" | "8-10" | "11-13" | "adults";
export const CHILD_BANDS: AgeBand[] = ["2-4", "5-7", "8-10", "11-13"];

export type Slot = { date: string; start: string; end: string };
/** S10d Part F: age_band_to = upper end of the class's age range (null/absent = one band). */
export type TrialBatch = { id: string; name: string; age_band: AgeBand; age_band_to?: AgeBand | null; slots: Slot[] };
export type TrialSlots = { offers: boolean; batches: TrialBatch[] };

export type TrialState = "requested" | "accepted" | "declined" | "expired" | "cancelled" | "enrolled" | "ended";

export type MyTrial = {
  id: string;
  state: TrialState;
  page: string;
  code: string;
  host: string | null;
  batch: string;
  date: string;
  start: string;
  end: string;
  for_self: boolean;
  child: string | null;
  age_band: AgeBand;
  can_cancel: boolean;
  /** S13f: the host cancelled the class that day (S13g1: also before she answered). Absent from an older database. */
  off?: boolean;
  /** S13g1: off, and the page still takes trials: "Ask for another day". */
  again?: boolean;
  flat: string | null;
  note: string | null;
};

export type HostTrial = {
  id: string;
  state: "requested" | "accepted";
  /** S13g1: the class that day is cancelled (absent from an older database function). */
  off?: boolean;
  decide: boolean;
  page: string;
  batch: string;
  batch_id: string;
  /** S10d Part F: the class's range, beside the child's age group (absent from an older database function). */
  batch_band?: AgeBand;
  batch_band_to?: AgeBand | null;
  date: string;
  start: string;
  end: string;
  for_self: boolean;
  child: string | null;
  age_band: AgeBand;
  parent: string | null;
};

export type SavedChild = { name: string; age_band: AgeBand };

export type RequestProblem =
  | "no_phone" | "own" | "gone" | "slot" | "child" | "band" | "consent" | "max_open" | "daily" | "already" | "declined" | "failed" | "signed_out";

/** "Thu" in the viewer's language (India time). */
export function weekdayShort(date: string, locale: "en" | "hi"): string {
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { weekday: "short", timeZone: "Asia/Kolkata" }).format(new Date(`${date}T12:00:00+05:30`));
}

/** The button's "Thu 4:30 PM". */
export function slotShort(slot: Pick<Slot, "date" | "start">, locale: "en" | "hi"): string {
  return `${weekdayShort(slot.date, locale)} ${timeRange(slot.start)}`;
}

/** The soonest open slot across batches (dates are ISO, times HH:MM: string order is time order). */
export function soonest(batches: TrialBatch[]): (Slot & { batch: string }) | null {
  let best: (Slot & { batch: string }) | null = null;
  for (const b of batches)
    for (const s of b.slots)
      if (!best || s.date + s.start < best.date + best.start) best = { ...s, batch: b.id };
  return best;
}

/** S13g1: accepted trials in one class (null = every class) from one date to another, on or off as asked. */
export function trialsBetween(rows: HostTrial[], batch: string | null, from: string, to: string, off: boolean): number {
  return rows.filter((r) => r.state === "accepted" && (r.off === true) === off && (batch === null || r.batch_id === batch) && r.date >= from && r.date <= to).length;
}

/** Same rule as the database (private.name_ok + no digits): 1–30 letters, no phone, no flat. */
export function childNameOk(name: string): boolean {
  const n = name.trim();
  return n.length >= 1 && n.length <= 30 && !/\d/.test(n);
}

/** The "What to bring" note: ≤ 140, no phone number, no flat (same rule as business_trial_set). */
export function trialNoteOk(note: string): boolean {
  const n = note.trim();
  if (!n) return true;
  return n.length <= 140 && !/\d{5}/.test(n) && !/\b[ab]\s?\d{1,2}\s?[-/]\s?\d{2,4}\b/i.test(n);
}

/** "5–7" for display. */
export function bandText(band: string): string {
  return band.replace("-", "–");
}
