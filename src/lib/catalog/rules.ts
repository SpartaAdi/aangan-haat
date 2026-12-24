/**
 * S11b · Services + made-at-home rules shared by the app. Pure, unit-tested (rules.test.ts).
 * Locked rule 3: a resident's request goes to the host on WhatsApp; nothing is stored by Aangan.
 */
import { rupees } from "@/lib/food/rules";

export type CatalogKind = "service" | "made";
export type Serves = "home" | "visit";

/** Away until a date (inclusive): the request button is off up to and including that day (India date strings). */
export function isAway(awayUntil: string | null | undefined, today: string): boolean {
  return !!awayUntil && awayUntil >= today;
}

export type RequestLine = { name: string; qty: number; price: number; unit?: string | null };

export type RequestText = {
  hello: string;
  lines: RequestLine[];
  totalLabel: string;
  /** "Preferred date: Sat, 21 Dec" (services). */
  date?: string | null;
  dateLabel: string;
  /** "At your home" / "At my home" (services, when she offers both or one). */
  place?: string | null;
  placeLabel: string;
  fromLabel: string;
  from: string;
  note?: string | null;
  footer: string;
};

export function requestTotal(lines: RequestLine[]): number {
  return lines.reduce((t, l) => t + l.qty * l.price, 0);
}

/** The pre-filled WhatsApp request, built on the phone. Nothing is stored on the server. */
export function requestMessage(r: RequestText): string {
  const items = r.lines.filter((l) => l.qty > 0).map((l) => `• ${l.qty} × ${l.name}${l.unit ? ` (${l.unit})` : ""} — ${rupees(l.qty * l.price)}`);
  return [
    r.hello,
    "",
    ...items,
    `${r.totalLabel}: ${rupees(requestTotal(r.lines))}`,
    ...(r.date ? [`${r.dateLabel}: ${r.date}`] : []),
    ...(r.place ? [`${r.placeLabel}: ${r.place}`] : []),
    `${r.fromLabel}: ${r.from}`,
    ...(r.note?.trim() ? [r.note.trim()] : []),
    "",
    r.footer,
  ].join("\n");
}
