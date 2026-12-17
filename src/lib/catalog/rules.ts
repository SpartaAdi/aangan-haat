/**
 * S11b · Services + made-at-home rules shared by the app. Pure, unit-tested (rules.test.ts).
 * Locked rule 3: a resident's request goes to the host on WhatsApp; nothing is stored by Aangan.
 */
import { rupees } from "@/lib/food/rules";

/**
 * PRD "Still out of scope", refused on service and made-at-home pages (name, bio, "Other", item names). One list for
 * the screens and the server (private.service_blocked in supabase/migrations/20261225100000_s11b_services.sql);
 * rules.test.ts fails if they differ. Whole words only: "aromatherapy" passes, "therapy" doesn't.
 */
export const NO_GO_WORDS = [
  "day ?care", "creche", "crèche", "pre-?school", "play ?school", "medical", "clinic", "clinical", "physio", "physiotherapy",
  "physiotherapist", "therapy", "therapist", "medicines?", "supplements?", "alcohol", "liquor", "investments?", "mutual funds?",
  "loans?", "insurance", "to-?let", "flat for rent", "room for rent", "second-?hand", "pre-?owned",
] as const;

/** Food goes on a food page (FSSAI gate, locked rule 9): refused on made-at-home pages (name, "Other", item names). */
export const MADE_FOOD_WORDS = [
  "food", "foods", "pickles?", "achaar", "achar", "chutneys?", "jams?", "cakes?", "cupcakes?", "cookies?", "biscuits?", "brownies?",
  "muffins?", "bread", "chocolates?", "sweets?", "mithai", "ladoo", "laddoo", "laddu", "barfi", "halwa", "chikki", "namkeen",
  "snacks?", "mathri", "khakhra", "papad", "masala", "spices?", "ghee", "honey", "tiffin", "meals?",
] as const;

// Postgres \y is a word boundary on both sides; JS \b is ASCII-only, so "crèche" needs lookarounds on letters.
const words = (list: readonly string[]) => new RegExp(`(?<![\\p{L}\\p{N}_])(${list.join("|")})(?![\\p{L}\\p{N}_])`, "iu");
const NO_GO = words(NO_GO_WORDS);
const MADE_FOOD = words(MADE_FOOD_WORDS);

export function isNoGo(...texts: (string | null | undefined)[]): boolean {
  return texts.some((t) => !!t && NO_GO.test(t));
}

export function isMadeFood(...texts: (string | null | undefined)[]): boolean {
  return texts.some((t) => !!t && MADE_FOOD.test(t));
}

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
