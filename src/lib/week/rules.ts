import type { IsoDate } from "@/lib/attendance/rules";
import { addDays } from "@/lib/attendance/rules";

/** S13f · "This week" on My activities. Pure parts. The database (my_week) decides whose line it is and whether it shows. */
export type WeekLine = {
  day: IsoDate;
  start: string;
  end: string;
  kind: "class" | "extra" | "slot" | "trial" | "event";
  /** A second class's place that day (slot_nth). */
  n: number | null;
  /** What the line belongs to: one child in one class (enrolment id), one trial, or one event. */
  thing: string;
  title: string;
  child: string | null;
  /** Null for events. "adults" = for the person themselves. */
  age_band: string | null;
  off: "cancelled" | "paused" | null;
  away: "leave" | "absent" | null;
};

/** Lines before "See all". */
export const WEEK_FIRST = 5;

/** With one thing in the week the strip would only repeat its card. */
export const weekShows = (lines: WeekLine[]): boolean => new Set(lines.map((l) => l.thing)).size >= 2;

export type WeekDay = { day: IsoDate; lines: WeekLine[] };
/** Lines in order → one group per day. */
export function byDay(lines: WeekLine[]): WeekDay[] {
  const out: WeekDay[] = [];
  for (const l of lines) {
    const last = out[out.length - 1];
    if (last?.day === l.day) last.lines.push(l);
    else out.push({ day: l.day, lines: [l] });
  }
  return out;
}

export const splitWeek = (lines: WeekLine[]): { first: WeekDay[]; rest: WeekDay[] } => ({ first: byDay(lines.slice(0, WEEK_FIRST)), rest: byDay(lines.slice(WEEK_FIRST)) });

export const dayWord = (day: IsoDate, today: IsoDate): "today" | "tomorrow" | null => (day === today ? "today" : day === addDays(today, 1) ? "tomorrow" : null);

/** A trial has no screen of its own: its card is further down the same page. */
export const trialAnchor = (id: string): string => `trial-${id}`;
export const lineHref = (l: WeekLine): string => (l.kind === "trial" ? `#${trialAnchor(l.thing)}` : l.kind === "event" ? `/event/${l.thing}` : `/activities/${l.thing}`);
