/**
 * What hosts run and what residents look for — DESIGN.md §5.3 / §5.4.
 * Keys only; every label lives in messages/*.json.
 */
export const INTERESTS = ["learn", "food", "services", "made", "events"] as const;
export type Interest = (typeof INTERESTS)[number];

export const KID_AGE_BANDS = ["2-4", "5-7", "8-10", "11-13"] as const;
export type KidAgeBand = (typeof KID_AGE_BANDS)[number];

export const AUDIENCE = ["2-4", "5-7", "8-10", "11-13", "adults"] as const;
export type AudienceBand = (typeof AUDIENCE)[number] | "everyone";

export const BUSINESS_TYPES = ["class", "food", "service", "made", "event"] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

export const CATEGORIES = {
  class: ["dance", "art_craft", "music", "tuition", "phonics", "abacus", "chess", "yoga_fitness", "coding", "languages", "public_speaking"],
  food: ["tiffin", "cakes_bakes", "snacks", "festive_sweets", "pickles", "healthy_meals"],
  service: ["tailoring", "mehendi", "beauty", "pet_sitting", "tutoring_1on1"],
  made: ["candles", "jewellery", "crafts_decor", "plants", "gifts"],
  event: ["playdate", "workshop", "birthday", "competition", "movie_story"],
} as const satisfies Record<BusinessType, readonly string[]>;
export type Category = (typeof CATEGORIES)[BusinessType][number];

/** Category colour/icon family used by ListingCard (design tokens). */
export const TYPE_TO_CARD_CATEGORY = {
  class: "learn",
  food: "food",
  service: "services",
  made: "made",
  event: "events",
} as const satisfies Record<BusinessType, Interest>;

/** Which word stands between the first name and the page's name: Hindi says "की डांस क्लास" and "के कैंडल". */
export const nameKind = (d: { type: BusinessType | null; category: string | null }) => (d.type === "food" ? "food" : (d.category ?? "other"));

/** Only classes and events ask "Who is it for?" with age bands; the rest default to everyone. */
export function asksAudience(type: BusinessType): boolean {
  return type === "class" || type === "event";
}

export function isCategory(type: BusinessType, category: string): boolean {
  return category === "other" || (CATEGORIES[type] as readonly string[]).includes(category);
}
