import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { timeRange } from "@/lib/host/time-range";

/** S13d2 · "Ask for the clubhouse": the ready message, line by line. Pure; it lives on her phone only. `camp`: still her camp's own days. */
export type ClubhouseAsk = { what: string; date: string; from: string; until: string; people: string; camp: boolean };
/** The message's own words in one language, with {what}, {date}, {time} and {people} still to fill in. `days`: her camp's "4–8 Jan". */
export type ClubhouseWords = { hello: string; what: string; date: string; time: string; people: string; support: string; days: string; flat: string; thanks: string };
export const BLANK = "___";

/** Always the same number of lines in the same order, so one changed answer changes one line. */
export function clubhouseLines(a: ClubhouseAsk, w: ClubhouseWords, me: string, locale: Locale): string[] {
  const put = (line: string, key: string, value: string) => line.replace(`{${key}}`, () => value.trim() || BLANK);
  const date = !a.date ? "" : a.camp && w.days ? w.days : dayDate(a.date, locale);
  const time = a.from && a.until ? timeRange(a.from, a.until) : "";
  return [w.hello, put(w.what, "what", a.what), put(w.date, "date", date), put(w.time, "time", time), put(w.people, "people", a.people), w.support, w.flat, w.thanks, me];
}

export const joinLines = (lines: string[]) => lines.filter(Boolean).join("\n");

/** She may have changed the text (her flat, a line of her own): swap only the lines whose answer changed. */
export function swapLines(text: string, before: string[], after: string[]): string {
  const at = text.split("\n");
  before.forEach((line, i) => {
    const now = after[i] ?? "";
    if (line === now || !line) return;
    const n = at.indexOf(line);
    if (n >= 0) at[n] = now;
  });
  return at.join("\n");
}
