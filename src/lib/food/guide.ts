import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * S13g2 Part C · the FSSAI guide's words. An admin saves all 16 lines at /admin/guide and every save is a new version;
 * hosts see the newest. Nothing saved yet, or it can't be read or is incomplete → null, and the app shows its built-in
 * words (messages › food.guide1 …): the guide is never empty. The FoSCoS link, the 14-digit rule and the Food Seller
 * Declaration are not part of it.
 */
export const GUIDE_STEPS = ["guide1", "guide2", "guide3", "guide4", "guide5", "guide6"] as const;
export const GUIDE_FACTS = ["guideFact1", "guideFact2"] as const;
export const GUIDE_KEYS = [...GUIDE_STEPS, ...GUIDE_FACTS] as const;
export const GUIDE_MAX = 300;
export type GuideKey = (typeof GUIDE_KEYS)[number];
export type GuideWords = Record<GuideKey, string>;
export type SavedGuide = { words: Record<"en" | "hi", GuideWords>; checkedOn: string };

/** Anything → a complete guide, or null. */
export function parseGuide(data: unknown): SavedGuide | null {
  const d = data as { words?: Record<string, Record<string, unknown>>; checked_on?: unknown } | null;
  if (!d || typeof d !== "object" || typeof d.checked_on !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.checked_on)) return null;
  const whole = (["en", "hi"] as const).every((l) => GUIDE_KEYS.every((k) => typeof d.words?.[l]?.[k] === "string" && (d.words[l][k] as string).trim() !== ""));
  return whole ? { words: d.words as SavedGuide["words"], checkedOn: d.checked_on } : null;
}

/** `failed` = the read itself went wrong (the editor must not offer the built-in words over a saved version). */
export async function loadGuide(supabase: Pick<SupabaseClient, "rpc">): Promise<{ guide: SavedGuide | null; failed: boolean }> {
  try {
    const { data, error } = await supabase.rpc("guide_latest", { p_guide: "fssai" });
    if (error) return { guide: null, failed: true };
    const guide = parseGuide(data);
    return { guide, failed: data !== null && !guide };
  } catch {
    return { guide: null, failed: true };
  }
}

export const guideDate = (day: string, locale: string) =>
  new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
