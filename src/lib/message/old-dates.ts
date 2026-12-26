/**
 * ★8 · the dates in an earlier message that are over by now. Only the server reads them: no phone downloads this.
 */
import { addDays, type IsoDate } from "@/lib/attendance/rules";

const EN = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const ENS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** The start of each month's name, short or long, with and without the dot below. */
const HIS = [["जन"], ["फ़र", "फर"], ["मार्च"], ["अप्र"], ["मई"], ["जून"], ["जुल"], ["अग"], ["सित"], ["अक्"], ["नव"], ["दिस"]];
const month = (w: string): number => {
  const x = w.toLowerCase();
  return (ENS.indexOf(x.slice(0, 3)) + 1) || HIS.findIndex((s) => s.some((k) => x.startsWith(k))) + 1;
};
const DAY_MONTH = new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?((?:${EN})(?![a-z])|(?:${HIS.flat().join("|")}))`, "giu");
const MONTH_DAY = new RegExp(`(?<![a-z])(${EN})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:])(?!\\s*(?:am|pm))`, "giu");
/** 19/12, 19/12/26, 19-12-2026, 19.12.26. Without a year only the slash: "5-6" is a time. */
const DIGITS = /(?<![\d/.-])(\d{1,2})(?:\/(\d{1,2})(?:\/(?:20)?\d{2})?|-(\d{1,2})-(?:20)?\d{2}|\.(\d{1,2})\.(?:20)?\d{2})(?![\d/])/g;

/** One date that is over, and how the message writes it: while those letters stand in the box, the screen says so. */
export type OldDate = { date: IsoDate; said: string };

/** "Sat, 19 Dec", "19th December", "19 दिस॰", "19/12": each read as that day around when it was sent. The host decides. */
export function oldDates(body: string, sent: IsoDate, today: IsoDate): OldDate[] {
  const out: OldDate[] = [];
  const see = (said: string, day: number, m: number) => {
    if (m < 1 || m > 12 || day < 1 || day > 31) return;
    const iso = (y: number) => `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const y = Number(sent.slice(0, 4));
    // Written on 28 Dec about 3 Jan: next year's. Up to a month before it was sent: a look back.
    const date = iso(y) < addDays(sent, -30) ? iso(y + 1) : iso(y);
    const real = new Date(`${date}T00:00:00Z`);
    if (!Number.isNaN(real.getTime()) && real.toISOString().slice(0, 10) === date && date < today && !out.some((x) => x.said === said)) out.push({ date, said });
  };
  for (const m of body.matchAll(DAY_MONTH)) see(m[0], Number(m[1]), month(m[2]!));
  for (const m of body.matchAll(MONTH_DAY)) see(m[0], Number(m[2]), month(m[1]!));
  for (const m of body.matchAll(DIGITS)) see(m[0], Number(m[1]), Number(m[2] ?? m[3] ?? m[4]));
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
