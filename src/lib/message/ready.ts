/**
 * Redesign R2b (part 2) · the ready messages and the rules around them. Pure: the screen shows a message before it is
 * sent, and the server writes the same words when it saves, so what a parent gets always says what was really saved.
 */
import { dayDate } from "@/lib/attendance/format";
import { addDays, type IsoDate } from "@/lib/attendance/rules";
import { timeRange } from "@/lib/host/time-range";
import type { Locale } from "@/i18n/config";
import type { MessageKind } from "./compose";

/** What one step does. own = only a message. on, back, xoff and soff take one change back. */
export const SAYS = ["own", "no", "hol", "on", "back", "xoff", "soff", "day", "week", "extra"] as const;
export type Say = (typeof SAYS)[number];
export const isSay = (v: unknown): v is Say => typeof v === "string" && (SAYS as readonly string[]).includes(v);

/** The kind the parent's Updates and phone alert show it as. */
export const KIND: Record<Say, MessageKind> = { own: "custom", no: "cancel", hol: "holiday", on: "custom", back: "time", xoff: "cancel", soff: "custom", day: "time", week: "time", extra: "custom" };

export type Times = [start: string, end: string];
export type ReadyFacts = {
  batch: string;
  page: string;
  date?: IsoDate;
  /** What that day's class would be without the change. */
  usual?: Times;
  time?: Times;
  /** No class: a second class for the whole batch that is still on. */
  still?: Times | null;
  from?: IsoDate;
  to?: IsoDate;
  /** Holiday of every batch of the page. */
  all?: boolean;
  /** Every week: "Tue, Fri · 6–7 PM", and whether that is simply what it was. */
  when?: string;
  stays?: boolean;
};
type Tpl = (key: never, values?: never) => string;

/** The words of a ready message. `t` = the "message" words. */
export function readyText(t: unknown, locale: Locale, say: Exclude<Say, "own">, f: ReadyFacts): string {
  const tpl = (key: string, v: Record<string, string> = {}) => (t as Tpl)(`tpl.${key}` as never, { batch: f.batch, page: f.page, date: f.date ? dayDate(f.date, locale) : "", ...v } as never);
  const range = (x?: Times | null) => (x ? timeRange(...x) : "");
  switch (say) {
    case "no":
      return f.still ? tpl("cancelStill", { usual: range(f.usual), time: range(f.still) }) : tpl("cancel");
    case "xoff":
      return tpl("cancel");
    case "soff":
      return tpl("slotOff", { time: range(f.time) });
    case "on":
      return tpl("on", { time: range(f.usual) });
    case "back":
      return tpl("back", { time: range(f.usual) });
    case "day":
      return f.time && f.usual && f.time.join() === f.usual.join() ? tpl("back", { time: range(f.usual) }) : tpl("time", { time: range(f.time), usual: range(f.usual) });
    case "week":
      return f.stays ? tpl("weekStays", { when: f.when ?? "" }) : tpl("week", { from: f.from ? dayDate(f.from, locale) : "", when: f.when ?? "" });
    case "extra":
      return tpl("extra", { time: range(f.time) });
    case "hol": {
      const v = { from: f.from ? dayDate(f.from, locale) : "", to: f.to ? dayDate(f.to, locale) : "" };
      if (f.from === f.to) return tpl("holidayOne", { date: v.from });
      return tpl(f.all ? "holidayAll" : "holiday", v);
    }
  }
}

/** The Monday "Every week" starts on: always the next one, on a Monday too. */
export function nextMonday(today: IsoDate): IsoDate {
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay() || 7;
  return addDays(today, 8 - dow);
}
