/**
 * R3b · "Your child's day": one line per child for Home, My classes and the class page. Pure parts. Whose child it is
 * and what stands there is decided in the database: my_week() for the lines (the same source as the quiet line on host
 * Today, so the two can't differ) and my_day() for the notes, the fees and the page.
 */
import type { Notice } from "@/lib/attendance/notices";
import type { IsoDate } from "@/lib/attendance/rules";
import type { DayTimes } from "@/lib/roster/format";
import type { WeekLine } from "@/lib/week/rules";

/** One child in one class, for the parent who confirmed them. Never a flat, a phone number or a UPI ID. */
export type Kid = {
  /** Enrolment. */
  id: string;
  child: string | null;
  age_band: string;
  batch: string;
  page: string;
  host: string | null;
  /** Only while the page is live: WhatsApp to the host. */
  code: string | null;
  days: number[];
  joined_on: IsoDate;
  start: string;
  end: string;
  usual_start: string;
  usual_end: string;
  /** Comes today by their own days or an extra class, and it isn't cancelled. */
  expected: boolean;
  /** A new weekly time that waits for its Monday. */
  new: { from: IsoDate; start: string; end: string; day_times: DayTimes | null } | null;
  notices: Notice[];
  /** Due and not "I've paid", oldest first, each month apart. */
  fees: { period: IsoDate; amount: number }[];
  /** Only when asked for (My classes). */
  month?: { present: number; marked: number; unmarked: number };
};
export type MyDay = { today: IsoDate; asks: number; parent: string | null; kids: Kid[] };

export type ChildDay = {
  key: string;
  kid: Kid;
  /** The next class today; a cancelled one only when nothing else is on. */
  now: WeekLine | null;
  /** Classes today after that one. */
  more: number;
  /** Cancelled today beside a class that does happen. */
  off: WeekLine[];
  /** The first class after today they are expected at. */
  next: WeekLine | null;
};

const ofChild = (l: WeekLine) => l.kind === "class" || l.kind === "extra" || l.kind === "slot";

/**
 * The same first name and age group is the same child in two classes. A child without a name is never put together with
 * another one: a line may then stand twice, but never under a brother or sister.
 */
const childKey = (k: Kid) => (k.age_band === "adults" ? "me" : k.child?.trim() ? `${k.child.trim().toLowerCase()} ${k.age_band}` : k.id);

/** Children with a class today first (the earliest on top), then those whose next class comes later. */
export function childDays(week: WeekLine[], day: MyDay | null): ChildDay[] {
  if (!day) return [];
  const kids = new Map(day.kids.map((k) => [k.id, k]));
  const groups = new Map<string, WeekLine[]>();
  for (const l of week) {
    const kid = ofChild(l) ? kids.get(l.thing) : undefined;
    if (kid) groups.set(childKey(kid), [...(groups.get(childKey(kid)) ?? []), l]);
  }
  const out: ChildDay[] = [];
  for (const [key, lines] of groups) {
    const today = lines.filter((l) => l.day === day.today);
    const on = today.filter((l) => !l.off);
    const now = on[0] ?? today[0] ?? null;
    const next = lines.find((l) => l.day > day.today && !l.off && !l.away) ?? null;
    const lead = now ?? next;
    if (!lead) continue; // Away or cancelled all week: nothing to say here. The class page has it.
    out.push({ key, kid: kids.get(lead.thing)!, now, more: Math.max(on.length - 1, 0), off: on.length ? today.filter((l) => l.off) : [], next });
  }
  return out.sort((a, b) => Number(!a.now) - Number(!b.now));
}

/** The note that covers today, if any: leave before absent before late. Late and absent speak of today's own class. */
export function noteToday(kid: Kid, today: IsoDate): Notice | null {
  const on = kid.notices.filter((n) => n.from <= today && n.to >= today);
  return on.find((n) => n.kind === "leave") ?? on.find((n) => n.kind === "absent") ?? on.find((n) => n.kind === "late") ?? null;
}

/** Fees that are due, one line per child, class and month, the oldest first. */
export type FeeLine = { kid: Kid; period: IsoDate; amount: number };
export const feeLines = (day: MyDay | null): FeeLine[] =>
  (day?.kids ?? []).flatMap((kid) => kid.fees.map((f) => ({ kid, ...f }))).sort((a, b) => a.period.localeCompare(b.period));

/** When what stands on the screen stops being true: the first class of today that ends, else midnight ("Tomorrow" is then today). */
export const staleAt = (week: WeekLine[], today: IsoDate): string =>
  week.filter((l) => ofChild(l) && l.day === today).map((l) => l.end).sort()[0] ?? "24:00";

/** The next class of one enrolment, for its row on My classes. */
export const nextOf = (week: WeekLine[], id: string): WeekLine | null => week.find((l) => l.thing === id && ofChild(l) && !l.off && !l.away) ?? null;
