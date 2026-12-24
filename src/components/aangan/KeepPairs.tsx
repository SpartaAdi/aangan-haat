/**
 * Hindi "he/she" pairs (का/की, सकता/सकती) stay on one line: a browser may break a line after the slash. Only how the
 * sentence is drawn changes; its characters, copied text and screen-reader text stay exactly those of the message, so
 * a consent sentence keeps its version (lib/consent/child-versions). At most 12 letters a side, so nothing long that
 * someone typed can be pushed off the screen. (No lookbehind in the pattern: iPhones before iOS 16.4 can't read it.)
 */
const PAIR = /(^|\s)([\u0900-\u097f]{1,12}\/[\u0900-\u097f]{1,12})(?=[\s,]|$)/;

export function KeepPairs({ text }: { text: string }) {
  // split() with two groups: [words, space, pair, words, space, pair, …, words].
  const parts = text.split(PAIR);
  return parts.map((part, i) =>
    i % 3 === 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : i % 3 === 0 ? part + (parts[i + 1] ?? "") : null,
  );
}
