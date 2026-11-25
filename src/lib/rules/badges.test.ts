import { describe, expect, it } from "vitest";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { assertFactualBadge, findBannedBadgeWords, isFactualBadge } from "./badges";

describe("badge wording guard (CLAUDE.md rule 8)", () => {
  it.each(["Verified host", "SAFE for kids", "Trusted by 50 families", "Top Rated", "Top-rated", "Bestseller", "FSSAI approved", "सत्यापित"])(
    "rejects %s",
    (text) => expect(isFactualBadge(text)).toBe(false),
  );

  it.each(["FSSAI reg. no. on file", "Society permission on file — 12 Oct 2026", "Host states: CCTV in class area — yes", "Safety notes inside"])(
    "allows %s",
    (text) => expect(isFactualBadge(text)).toBe(true),
  );

  it("names the words it found", () => {
    expect(findBannedBadgeWords("Verified & trusted")).toEqual(["verified", "trusted"]);
  });

  it("throws in tests so a banned badge can't ship", () => {
    expect(() => assertFactualBadge("Verified")).toThrow(/verified/);
  });

  it("every fact string in both languages is factual", () => {
    for (const text of [...Object.values(en.facts), ...Object.values(hi.facts)]) {
      expect(findBannedBadgeWords(text), text).toEqual([]);
    }
  });
});
