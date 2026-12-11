/**
 * S8 · Message tile: the pure rules (shared by the screen, the server action and the unit tests).
 * Kinds match host_message.kind (the "fee" kind is reserved: fee reminders stay on the Fees screen).
 */
import { addDays, weekday, type IsoDate } from "@/lib/attendance/rules";

export const MESSAGE_KINDS = ["cancel", "time", "holiday", "custom"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];
export const MESSAGE_MAX = 500;
/** A holiday covers at most 30 days, within the next 60. */
export const HOLIDAY_MAX_DAYS = 30;
export const AHEAD_DAYS = 60;

export const isMessageKind = (v: unknown): v is MessageKind => typeof v === "string" && (MESSAGE_KINDS as readonly string[]).includes(v);

/** null = fine; otherwise why the dates can't be a holiday. */
export function holidayProblem(from: IsoDate, to: IsoDate, today: IsoDate): null | "order" | "past" | "long" | "far" {
  if (!from || !to || to < from) return "order";
  if (from < today) return "past";
  if (to > addDays(today, AHEAD_DAYS)) return "far";
  if (to > addDays(from, HOLIDAY_MAX_DAYS - 1)) return "long";
  return null;
}

/** The class days (ISO weekdays `days`) from … to, inclusive. */
export function classDaysBetween(days: number[], from: IsoDate, to: IsoDate): IsoDate[] {
  const out: IsoDate[] = [];
  for (let d = from; d <= to && out.length <= HOLIDAY_MAX_DAYS; d = addDays(d, 1)) if (days.includes(weekday(d))) out.push(d);
  return out;
}

export type Recipient = { e: string; child: string | null; parent: string | null; tail: string; app: boolean };

/** How many parents a choice reaches: app parents (distinct accounts unknown here → one per child) vs WhatsApp numbers. */
export function reach(rows: Recipient[]): { app: number; whatsapp: number } {
  const wa = new Set(rows.filter((r) => !r.app).map((r) => `${r.parent ?? ""}·${r.tail}`));
  return { app: rows.filter((r) => r.app).length, whatsapp: wa.size };
}

/** Characters left in the preview (never below 0 on screen; Send is off past the limit). */
export const charsLeft = (text: string) => MESSAGE_MAX - text.trim().length;
