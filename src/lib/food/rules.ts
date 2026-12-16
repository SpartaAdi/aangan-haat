/**
 * S11a · Food rules shared by the app. Pure, unit-tested (rules.test.ts).
 * Locked rule 9: Aangan lists and directs; an order is placed on WhatsApp, never inside the app.
 */

/**
 * V1: no meat, fish or infant food. One list for the S3b import and the server
 * (private.food_blocked in supabase/migrations/20261223100000_s11a_food.sql); rules.test.ts fails if they differ.
 */
export const FOOD_BLOCKED_WORDS = [
  "chicken", "mutton", "meat", "keema", "fish", "prawns?", "shrimp", "crab", "non[\\s-]?veg", "nonveg", "pork", "beef",
  "lamb", "seafood", "baby food", "infant", "cerelac", "weaning",
] as const;
const FOOD_BLOCKED = new RegExp(`\\b(${FOOD_BLOCKED_WORDS.join("|")})\\b`, "i");

export function isBlockedFood(...texts: (string | null | undefined)[]): boolean {
  return texts.some((t) => !!t && FOOD_BLOCKED.test(t));
}

/** The fixed allergen chips; "none" = "None of these" and stands alone (same list as the menu_item check). */
export const ALLERGENS = ["milk", "egg", "gluten", "peanuts", "tree_nuts", "soy", "sesame", "mustard"] as const;
export type Allergen = (typeof ALLERGENS)[number] | "none";
export type VegMark = "veg" | "egg";

/** The Food Seller Declaration wording in force (Host Agreement §7A). Same as private.food_declaration_version(). */
export const DECLARATION_VERSION = "food-1";
export const DECLARATION_LINES = 6;

/** "₹250" from paise; whole rupees drop the decimals. */
export function rupees(paise: number): string {
  const r = paise / 100;
  return `₹${r.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** Typed rupees → paise, or null. Accepts "250", "250.50", "₹ 1,200". */
export function toPaise(input: string): number | null {
  const s = input.replace(/[₹,\s]/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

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
