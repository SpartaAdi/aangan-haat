import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUSINESS_TYPES, CATEGORIES } from "@/lib/onboarding/catalog";
import { EMBLEMS, emblemFor, emblemSvg } from "./art";
import { FRAMES, RULES, SIGN_COLORS, SIGN_GOLD, SIGN_INK, signFit, signMonogram, signVariant, wordEm } from "./look";

/** WCAG 2 relative luminance and contrast. */
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("the sign's colours (A3)", () => {
  it.each(BUSINESS_TYPES)("white letters reach AA on %s", (type) => {
    expect(contrast(SIGN_INK, SIGN_COLORS[type])).toBeGreaterThanOrEqual(4.5);
  });
  it.each(BUSINESS_TYPES)("the marigold lines can be seen on %s (3:1 for drawings)", (type) => {
    expect(contrast(SIGN_GOLD, SIGN_COLORS[type])).toBeGreaterThanOrEqual(3);
  });
  it("the marigold is for lines only: as letters it would fail on the page's cream", () => {
    expect(contrast(SIGN_GOLD, "#FFF9F1")).toBeLessThan(3);
  });
  it("the style sheet paints the same five colours", () => {
    const css = readFileSync("src/components/aangan/sign/sign.css", "utf8").toLowerCase();
    for (const type of BUSINESS_TYPES) expect(css).toContain(`.sign--${type} { --sign-c: ${SIGN_COLORS[type].toLowerCase()}; }`);
    expect(css).toContain(`--sign-gold: ${SIGN_GOLD.toLowerCase()};`);
  });
  it("is not the button's violet: nothing on the board is pressable", () => {
    const css = readFileSync("src/components/aangan/sign/sign.css", "utf8");
    expect(css).not.toMatch(/cursor|:hover|:active|box-shadow/);
    expect(readFileSync("src/components/aangan/sign/Sign.tsx", "utf8")).not.toMatch(/pressable|<button|<a |onClick|href=/);
  });
});

describe("the drawings", () => {
  it("every kind of work of every type has a drawing", () => {
    for (const type of BUSINESS_TYPES) {
      for (const category of [...CATEGORIES[type], "other", null, "something_new"]) expect(EMBLEMS[emblemFor(type, category)].length).toBeGreaterThan(0);
    }
  });
  it("a kind without its own drawing gets the one of its family, never another family's", () => {
    expect(emblemFor("food", "other")).toBe("kadhai");
    expect(emblemFor("class", "coding")).toBe("book");
    expect(emblemFor("made", null)).toBe("diya");
    expect(emblemFor("food", "toString")).toBe("kadhai");
  });
  it("there are at least twelve, and each is only lines", () => {
    expect(Object.keys(EMBLEMS).length).toBeGreaterThanOrEqual(12);
    for (const paths of Object.values(EMBLEMS)) for (const d of paths) expect(d).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9 .,-]+$/);
  });
  it("as a picture it carries its colour and no words", () => {
    const svg = emblemSvg("tiffin", SIGN_GOLD);
    expect(svg).toContain(`stroke="${SIGN_GOLD}"`);
    expect(svg).not.toMatch(/<text|<image/);
  });
});

describe("telling two pages of one kind apart (correction 2)", () => {
  it("is steady for one code and covers every frame and rule", () => {
    expect(signVariant("k7m2p")).toEqual(signVariant("k7m2p"));
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const v = signVariant(`p${i.toString(36)}x${(i * 7919).toString(36)}`);
      expect(v.frame).toBeLessThan(FRAMES.length);
      expect(v.rule).toBeLessThan(RULES.length);
      seen.add(`${v.frame}-${v.rule}`);
    }
    expect(seen.size).toBe(FRAMES.length * RULES.length);
  });
  it("without a code it is the plain board", () => {
    expect(signVariant(null)).toEqual(signVariant(""));
  });
  it("two letters of the name for the small square", () => {
    expect(signMonogram("Nritya Kathak Classes")).toBe("NK");
    expect(signMonogram("  q ")).toBe("Q");
    expect(signMonogram("Stitch & Style")).toBe("SS");
    expect(signMonogram("मीरा की रसोई")).toBe("मीकी");
    expect(signMonogram("'Anu's' candles")).toBe("AC");
    expect(signMonogram("")).toBe("");
  });
});

describe("a name never breaks inside a word (A5)", () => {
  it("knows about how wide a word stands", () => {
    // Measured in Chromium, Baloo 2 at 800: the guess may be wider, never more than a little narrower.
    for (const [word, real] of [["Venkatalakshmi's", 8.06], ["Bharatanatyam", 7.08], ["WWWWWWWWWW", 8.67], ["Kathak", 3.24], ["मीरा", 1.67], ["रसोई", 2.01], ["क्लास", 2.39], ["टिफ़िन", 2.6], ["स्वादिष्ट", 3.03]] as const) {
      expect(wordEm(word)).toBeGreaterThanOrEqual(real * 0.97);
      expect(wordEm(word)).toBeLessThanOrEqual(real * 1.3);
    }
  });
  it("sizes by the widest word and steps down as the name grows", () => {
    expect(signFit("Q")).toEqual({ w: 1.06, max: 2 });
    expect(signFit("Taal Dance Studio").max).toBe(1.75);
    expect(signFit("x".repeat(60)).max).toBe(1.25);
    expect(signFit("Ab Venkatalakshmi's").w).toBeCloseTo(8.06 * 1.06, 1);
    expect(signFit("").w).toBeGreaterThan(0);
  });
});
