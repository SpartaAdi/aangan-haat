import { describe, expect, it } from "vitest";
import { TOWERS, isTower, towersInBlock } from "./society";

describe("Tulip Violet towers", () => {
  it("has 30 towers: A1–A6 and B1–B24", () => {
    expect(TOWERS).toHaveLength(30);
    expect(towersInBlock("A")).toEqual(["A1", "A2", "A3", "A4", "A5", "A6"]);
    expect(towersInBlock("B").at(-1)).toBe("B24");
  });
  it("rejects towers that don't exist", () => {
    expect(isTower("A7")).toBe(false);
    expect(isTower("B25")).toBe(false);
    expect(isTower("B2")).toBe(true);
  });
});
