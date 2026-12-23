import { BUSINESS_TYPES, CATEGORIES } from "@/lib/onboarding/catalog";

/** S13g2 · what an admin can add, and what must be written before it can be published (the database checks both again). */
export const IDEA_FIELDS = ["what", "need", "start"] as const;
export const KIT_FIELDS = ["prepare", "timeline", "run", "group", "safety"] as const;
export const NEEDED = {
  idea: ["summary", "what", "need", "start"],
  kit: ["summary", "prepare", "run", "safety"],
} as const satisfies Record<"idea" | "kit", readonly string[]>;
export type NeededField = (typeof NEEDED)[keyof typeof NEEDED][number];

const ALL = new Set<string>([...NEEDED.idea, ...NEEDED.kit]);
/** "what,start" (the database's answer, or ?m= in the address) → known field names only. */
export const neededFields = (list: string | null | undefined): NeededField[] => (list ?? "").split(",").filter((x): x is NeededField => ALL.has(x));

/** One menu: "idea:class:dance" … "kit:event:other". A kit is always an event. */
export const IDEA_CHOICES = [
  ...BUSINESS_TYPES.map((type) => ({ kind: "idea" as const, type, categories: [...CATEGORIES[type], "other"] })),
  { kind: "kit" as const, type: "event" as const, categories: [...CATEGORIES.event, "other"] },
];
export function parseChoice(value: string): { kind: "idea" | "kit"; type: string; category: string } | null {
  const [kind, type, category] = value.split(":");
  const hit = IDEA_CHOICES.find((c) => c.kind === kind && c.type === type);
  return hit && category && hit.categories.includes(category) ? { kind: hit.kind, type: hit.type, category } : null;
}
