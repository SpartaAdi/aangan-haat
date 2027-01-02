export type WordTree = { [key: string]: string | WordTree };

/**
 * The named groups out of all words: "common" takes the whole group, "consent.v3" only that part of "consent".
 * A group that isn't there is left out (tests/unit/words.test.ts proves every listed group exists in both languages).
 */
export function pickWords(all: WordTree, groups: readonly string[]): WordTree {
  const out: WordTree = {};
  for (const group of groups) {
    const parts = group.split(".");
    let from: WordTree = all;
    let to: WordTree = out;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]!;
      const value = from[part];
      if (value === undefined) break;
      if (i === parts.length - 1) {
        to[part] = value;
        break;
      }
      if (typeof value === "string") break;
      const existing = to[part];
      // A whole group already taken ("consent") holds its parts: nothing to add.
      if (existing !== undefined && existing === value) break;
      const next: WordTree = typeof existing === "object" ? existing : {};
      to[part] = next;
      to = next;
      from = value;
    }
  }
  return out;
}
