import { describe, expect, it } from "vitest";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { GUIDE_KEYS, GUIDE_MAX, guideDate, loadGuide, parseGuide, type GuideWords } from "./guide";

const words = (p: string) => Object.fromEntries(GUIDE_KEYS.map((k) => [k, `${p} ${k}`])) as GuideWords;
const row = { words: { en: words("en"), hi: words("hi") }, checked_on: "2026-12-23" };
// The one call loadGuide makes.
const db = (answer: unknown) => ({ rpc: async () => answer }) as unknown as Parameters<typeof loadGuide>[0];

describe("S13g2 Part C · the FSSAI guide is never empty", () => {
  it("takes a complete saved version", async () => {
    expect(await loadGuide(db({ data: row, error: null }))).toEqual({ guide: { words: row.words, checkedOn: "2026-12-23" }, failed: false });
  });
  it("nothing saved yet: the built-in words, not a failure", async () => {
    expect(await loadGuide(db({ data: null, error: null }))).toEqual({ guide: null, failed: false });
  });
  it("an error, a thrown error or half a guide: the built-in words, and the editor knows", async () => {
    const failed = { guide: null, failed: true };
    expect(await loadGuide(db({ data: null, error: { code: "PGRST202" } }))).toEqual(failed);
    expect(await loadGuide({ rpc: () => { throw new Error("offline"); } } as unknown as Parameters<typeof loadGuide>[0])).toEqual(failed);
    expect(await loadGuide(db({ data: { ...row, words: { en: row.words.en } }, error: null }))).toEqual(failed);
    expect(parseGuide({ ...row, words: { ...row.words, hi: { ...row.words.hi, guide3: "  " } } })).toBeNull();
    expect(parseGuide({ ...row, checked_on: null })).toBeNull();
  });
  it("the built-in words exist in both languages and fit the boxes", () => {
    for (const food of [en.food, hi.food]) for (const k of GUIDE_KEYS) {
      expect(food[k].trim().length, k).toBeGreaterThan(0);
      expect(food[k].length, k).toBeLessThanOrEqual(GUIDE_MAX);
    }
  });
  it("shows the date the way each language does", () => {
    expect(guideDate("2026-12-23", "en")).toBe("23 Dec 2026");
    expect(guideDate("2026-12-23", "hi")).toMatch(/23 .*2026/);
  });
});
