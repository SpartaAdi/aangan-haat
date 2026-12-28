/**
 * R4a · What a host typed on the last screens of set-up and hasn't sent yet: the lines about them, when they work, the
 * FSSAI number. It stands on this phone only, so Back, a closed app or a lost connection takes nothing away. Gone when the
 * page is sent, at sign-out, and after 7 days (src/lib/visit.ts).
 */
const KEY = "aangan.setupWords.v1";
export const WORDS_MS = 7 * 24 * 60 * 60 * 1000;
export type SetupWords = { bio?: string; when?: unknown; fssai?: string };

function all(): { page: string; at: number; words: SetupWords } | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { page?: unknown; at?: unknown; words?: unknown } | null;
    return v && typeof v.page === "string" && typeof v.at === "number" && v.words && typeof v.words === "object" ? { page: v.page, at: v.at, words: v.words as SetupWords } : null;
  } catch {
    return null;
  }
}
export const wordsFor = (page: string): SetupWords => {
  const v = all();
  return v?.page === page ? v.words : {};
};
export function keepWords(page: string, patch: SetupWords) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ page, at: Date.now(), words: { ...wordsFor(page), ...patch } }));
  } catch {
    /* it holds while the screen is open */
  }
}
export function forgetWords() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* nothing is stored where storage is off */
  }
}
export function tidyWords(now = Date.now()) {
  const v = all();
  if (v && now - v.at > WORDS_MS) forgetWords();
}
