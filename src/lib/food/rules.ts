/**
 * S11a · Food rules shared by the app. Pure, unit-tested (rules.test.ts).
 * Locked rule 9: Aangan lists and directs; an order is placed on WhatsApp, never inside the app.
 */
import { rupees, toPaise } from "@/lib/rules/money";

export { rupees, toPaise };

/** The fixed allergen chips; "none" = "None of these" and stands alone (same list as the menu_item check). */
export const ALLERGENS = ["milk", "egg", "gluten", "peanuts", "tree_nuts", "soy", "sesame", "mustard"] as const;
export type Allergen = (typeof ALLERGENS)[number] | "none";
export type VegMark = "veg" | "egg";

/** The Food Seller Declaration wording in force (Host Agreement §7A). Same as private.food_declaration_version(). */
export const DECLARATION_VERSION = "food-1";
export const DECLARATION_LINES = 6;

/** 14 digits, spaces allowed while typing. */
export function cleanFssai(input: string): string | null {
  const s = input.replace(/\s/g, "");
  return /^\d{14}$/.test(s) ? s : null;
}

export type OrderLine = { name: string; qty: number; price: number; unit?: string | null };

export function orderTotal(lines: OrderLine[]): number {
  return lines.reduce((t, l) => t + l.qty * l.price, 0);
}

export type OrderText = {
  hello: string;
  lines: OrderLine[];
  totalLabel: string;
  pickupLabel: string;
  pickup: string;
  fromLabel: string;
  /** e.g. "B2-102" or "Tower B2" — the resident's own, typed or from their profile. */
  from: string;
  note?: string;
  footer: string;
};

/**
 * The pre-filled WhatsApp order. Built on the phone from what the resident picked; nothing is stored on the server.
 * Labels come from messages/*.json so the message reads in the resident's language.
 */
export function orderMessage(o: OrderText): string {
  const items = o.lines.filter((l) => l.qty > 0).map((l) => `• ${l.qty} × ${l.name}${l.unit ? ` (${l.unit})` : ""} — ${rupees(l.qty * l.price)}`);
  return [
    o.hello,
    "",
    ...items,
    `${o.totalLabel}: ${rupees(orderTotal(o.lines))}`,
    `${o.pickupLabel}: ${o.pickup}`,
    `${o.fromLabel}: ${o.from}`,
    ...(o.note?.trim() ? [o.note.trim()] : []),
    "",
    o.footer,
  ].join("\n");
}

/** "B2-102" → { tower: "B2", flat: "102" }; anything else → null. */
export function splitFlat(input: string): { tower: string; flat: string } | null {
  const m = /^\s*([ABab])\s*(\d{1,2})\s*-?\s*(\d{2,4})\s*$/.exec(input);
  if (!m) return null;
  return { tower: `${m[1]!.toUpperCase()}${Number(m[2])}`, flat: m[3]! };
}

/** R1 · G.5: a new tiffin customer starts today or later, at most this many days ahead. */
export const SUB_AHEAD_DAYS = 60;
