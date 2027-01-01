import type { BusinessType } from "@/lib/onboarding/catalog";

/**
 * F2 · how a sign looks: its colour, which of the few frames and rules it gets, and how large its name may be.
 * Pure, so the page, the share picture and the poster all paint the same board.
 */

/** One colour per kind of work (DESIGN.md › The sign). White letters reach AA on all five; `look.test.ts` keeps them there. */
export const SIGN_COLORS: Record<BusinessType, string> = {
  class: "#4A22C4",
  food: "#A8480A",
  service: "#0B6B5C",
  made: "#A61E57",
  event: "#1D5FA8",
};
/** Lines and drawings only, never letters. */
export const SIGN_GOLD = "#FFB020";
export const SIGN_INK = "#FFFFFF";

export const FRAMES = ["solid", "double", "dashed", "dotted"] as const;
export type SignFrame = (typeof FRAMES)[number];

/** The small painted rule under the name: four shapes on a 64 × 8 board, filled. */
export const RULES = [
  "M3 1.5h58a2.5 2.5 0 0 1 0 5H3a2.5 2.5 0 0 1 0-5Z",
  "M4 0l4 4-4 4-4-4ZM13 2.5h38a1.5 1.5 0 0 1 0 3H13a1.5 1.5 0 0 1 0-3ZM60 0l4 4-4 4-4-4Z",
  "M4 .5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM18 .5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM32 .5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM46 .5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM60 .5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z",
  "M0 2h24v4H0ZM32 0l4 4-4 4-4-4ZM40 2h24v4H40Z",
] as const;

export type SignVariant = { frame: number; rule: number };

/**
 * Two pages of one kind get different boards. The choice hangs on the page's id, which is there from the first screen of
 * the set-up and never changes, so a sign stays the same through a new name and on an old poster.
 */
export function signVariant(seed: string | null | undefined): SignVariant {
  let h = 5381;
  for (const ch of seed ?? "") h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
  return { frame: h % FRAMES.length, rule: (h >>> 4) % RULES.length };
}

/** Up to two letters for the small square: the first letter of the first two words. */
export function signMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  const first = (w: string) => {
    const start = w.search(/[\p{L}\p{N}]/u);
    const cps = Array.from(w.slice(start));
    // A Devanagari letter keeps its vowel sign, so "मीरा" gives "मी", not a bare "म".
    return /[\u093e-\u094c]/.test(cps[1] ?? "") ? `${cps[0]}${cps[1]}` : (cps[0] ?? "");
  };
  return words.slice(0, 2).map(first).join("").toLocaleUpperCase();
}

// Letter widths of Baloo 2 at weight 800, in hundredths of an em, measured in Chromium. Space to "~", then U+0900 to U+097F
// (a vowel sign counts only what it adds).
const ASCII = [20, 30, 41, 71, 56, 80, 67, 22, 30, 30, 35, 54, 24, 35, 24, 34, 61, 39, 52, 52, 60, 52, 56, 48, 56, 56, 26, 27, 49, 51, 49, 50, 107, 63, 62, 57, 67, 55, 53, 66, 67, 30, 41, 61, 51, 80, 68, 70, 58, 70, 61, 55, 56, 66, 63, 86, 60, 57, 56, 30, 36, 32, 49, 51, 30, 54, 59, 49, 59, 55, 43, 56, 58, 28, 29, 55, 28, 85, 58, 59, 58, 59, 41, 49, 40, 58, 54, 79, 52, 55, 48, 34, 28, 34, 50];
const DEVA = [0, 0, 0, 23, 78, 78, 108, 55, 55, 50, 77, 83, 79, 57, 57, 57, 57, 108, 108, 108, 108, 84, 87, 62, 66, 67, 69, 76, 75, 83, 71, 54, 61, 56, 59, 80, 62, 69, 55, 69, 60, 60, 59, 85, 61, 65, 64, 65, 43, 43, 78, 80, 80, 60, 78, 60, 72, 53, 0, 30, 0, 54, 30, 30, 30, 0, 0, 0, 0, 0, 0, 0, 0, 30, 30, 30, 30, 0, 30, 30, 94, 0, 0, 0, 0, 0, 0, 0, 84, 87, 84, 79, 61, 61, 42, 71, 108, 108, 0, 0, 29, 42, 51, 50, 51, 51, 43, 29, 78, 78, 108, 108, 78, 78, 60, 75, 61, 44, 65, 62, 75, 54, 56, 61];

/** About how wide a word stands, in em of the name's type. It errs wide, so the name errs small. */
export function wordEm(word: string): number {
  const cps = Array.from(word);
  let w = 0;
  cps.forEach((ch, i) => {
    const c = ch.codePointAt(0) ?? 0;
    if (c >= 32 && c < 127) w += ASCII[c - 32] ?? 75;
    // A letter before a halant joins the next one as a half letter.
    else if (c >= 0x900 && c <= 0x97f) w += (DEVA[c - 0x900] ?? 75) * (cps[i + 1] === "\u094d" ? 0.7 : 1);
    else if ((c >= 0x300 && c < 0x370) || c === 0x200c || c === 0x200d || (c >= 0xfe00 && c <= 0xfe0f)) w += 0;
    else w += c > 0xffff ? 110 : 75;
  });
  return w / 100;
}

/**
 * A5 · a name never breaks inside a word. `w` is the widest word in em (with a little air), and `max` the largest size
 * in sign units, stepped down as the name grows so that 60 letters still stand in three or four lines.
 * The style sheet turns the two into `font-size: clamp(min, board width / w, max)`.
 */
export function signFit(name: string): { w: number; max: number } {
  const clean = name.trim();
  const widest = Math.max(1, ...clean.split(/\s+/).map(wordEm));
  const n = Array.from(clean).length;
  return { w: Math.round(widest * 106) / 100, max: n <= 14 ? 2 : n <= 24 ? 1.75 : n <= 40 ? 1.45 : 1.25 };
}
