import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import { DECLARATION_LINES, DECLARATION_VERSION } from "./rules";

/** R5a: every seller's tick leads back to the exact words. Changed words → a NEW version, never a new mark on "food-1". */
it.each([
  ["en", en.food, "0bd613d065463994"],
  ["hi", hi.food, "9eede5c4ec333a71"],
] as const)("the six lines of the Food Seller Declaration are the words of food-1 (%s)", (_locale, m, want) => {
  expect(DECLARATION_VERSION).toBe("food-1");
  const lines = Array.from({ length: DECLARATION_LINES }, (_, i) => m[`decl${i + 1}` as "decl1"]);
  expect(createHash("sha256").update(lines.join("\n")).digest("hex").slice(0, 16)).toBe(want);
});
