/**
 * Badge wording guard — CLAUDE.md rule 8, aangan-ui §0.1.
 * Badges and chips state facts only. These words imply an endorsement Aangan cannot give.
 */
export const BANNED_BADGE_WORDS = [
  "verified",
  "safe",
  "certified",
  "trusted",
  "approved",
  "compliant",
  "top rated",
  "top-rated",
  "bestseller",
  "best seller",
  "guaranteed",
  "guarantee",
  // Hindi equivalents
  "सत्यापित",
  "वेरिफाइड",
  "सुरक्षित",
  "प्रमाणित",
  "भरोसेमंद",
  "मंज़ूर",
  "मंजूर",
  "गारंटी",
  "बेस्टसेलर",
] as const;

/** Returns every banned word found in `text` (whole words, case-insensitive). */
export function findBannedBadgeWords(text: string): string[] {
  const lower = text.toLowerCase();
  return BANNED_BADGE_WORDS.filter((w) => {
    if (/[a-z]/.test(w)) {
      const re = new RegExp(`(^|[^a-z])${w.replace(/[-\s]/g, "[-\\s]")}($|[^a-z])`, "i");
      return re.test(lower);
    }
    return lower.includes(w);
  });
}

export function isFactualBadge(text: string): boolean {
  return findBannedBadgeWords(text).length === 0;
}

/** Throws outside production so a banned word can never slip into a build unnoticed. */
export function assertFactualBadge(text: string): void {
  const found = findBannedBadgeWords(text);
  if (found.length && process.env.NODE_ENV !== "production") {
    throw new Error(`Badge text uses banned word(s) ${found.join(", ")}: "${text}"`);
  }
}
