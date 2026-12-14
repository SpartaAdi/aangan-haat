import { describe, expect, it } from "vitest";
import { bandsCovered, inRange, normaliseTo, rangeText } from "./age-range";

describe("S10d age range", () => {
  it("stores only a child band above the start", () => {
    expect(normaliseTo("5-7", "8-10")).toBe("8-10");
    expect(normaliseTo("5-7", "5-7")).toBeNull();
    expect(normaliseTo("8-10", "5-7")).toBeNull();
    expect(normaliseTo("adults", "11-13")).toBeNull();
    expect(normaliseTo("5-7", null)).toBeNull();
  });
  it("reads as one range", () => {
    expect(rangeText("5-7", "8-10")).toBe("5–10");
    expect(rangeText("2-4", "11-13")).toBe("2–13");
    expect(rangeText("5-7", null)).toBe("5–7");
  });
  it("covers every band between (feed filter = any overlap)", () => {
    expect(bandsCovered("5-7", "11-13")).toEqual(["5-7", "8-10", "11-13"]);
    expect(bandsCovered("adults", null)).toEqual(["adults"]);
  });
  it("warns only outside the range", () => {
    expect(inRange("8-10", "5-7", "8-10")).toBe(true);
    expect(inRange("11-13", "5-7", "8-10")).toBe(false);
    expect(inRange("5-7", "5-7", null)).toBe(true);
  });
});
