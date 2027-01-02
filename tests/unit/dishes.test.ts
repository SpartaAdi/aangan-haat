import { describe, expect, it } from "vitest";
import { dishWords } from "@/lib/discovery/dishes";

describe("F3 (A23) · the words a dish is looked for by", () => {
  it("rajma, as people spell it, in both scripts", () => {
    for (const q of ["rajma", "Rajma", "RAJMAH", "razma", "राजमा"]) {
      const w = dishWords(q);
      expect(w, q).toContain("rajma");
      expect(w, q).toContain("राजमा");
    }
  });
  it("two words look for both dishes", () => {
    const w = dishWords("rajma chawal");
    expect(w).toEqual(expect.arrayContaining(["rajma", "राजमा", "chawal", "rice", "चावल"]));
  });
  it("Hindi typed with or without the dot below finds the same line", () => {
    expect(dishWords("सब्ज़ी")).toEqual(expect.arrayContaining(["sabzi", "sabji", "सब्जी"]));
    expect(dishWords("सब्जी")).toEqual(expect.arrayContaining(["sabzi", "sabji", "सब्जी"]));
  });
  it("a two-word dish is found as a phrase", () => {
    expect(dishWords("gulab jamun for 10")).toEqual(expect.arrayContaining(["gulab jamun", "गुलाब जामुन", "gulab", "jamun"]));
  });
  it("a word on no list is looked for as typed", () => {
    expect(dishWords("Thepla")).toEqual(["thepla"]);
  });
  it("small words look for nothing: “ghar ka khana” must not find every kitchen", () => {
    expect(dishWords("ghar ka khana")).toEqual([]);
    expect(dishWords("dance class for kids")).toEqual(["dance", "kids"]);
    expect(dishWords("ab")).toEqual([]);
    expect(dishWords("")).toEqual([]);
    expect(dishWords("   ")).toEqual([]);
  });
  it("a word inside another word does not count (“chat” is not in “chatni”)", () => {
    expect(dishWords("chatni")).not.toContain("chaat");
    expect(dishWords("chatni")).toContain("chutney");
  });
  it("never more than 40 words, whatever is typed", () => {
    const w = dishWords("rajma chole dal chawal roti paratha paneer sabzi aloo gobi bhindi kadhi khichdi pulao");
    expect(w.length).toBeLessThanOrEqual(40);
    expect(w[0]).toBe("rajma");
  });
  it("no wildcard letters reach the database as anything but letters", () => {
    expect(dishWords("50% off_rajma")).toEqual(expect.arrayContaining(["rajma"]));
    expect(dishWords("50% off_rajma").join(" ")).not.toMatch(/[%_]/);
  });
});
