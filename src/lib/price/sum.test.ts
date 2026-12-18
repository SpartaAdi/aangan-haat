import { describe, expect, it } from "vitest";
import { priceSum, readAmount } from "./sum";

describe("S13a · price helper arithmetic", () => {
  it("the brief's example: ₹120 materials, 60 min at ₹200/hour, no other costs → cost ₹120, with time ₹320", () => {
    expect(priceSum({ materials: 120, minutes: 60, hourly: 200, other: 0, expected: null })).toEqual({ materials: 120, other: 0, time: 200, cost: 120, total: 320, times: 1 });
  });
  it("other costs are shared across the expected classes / items", () => {
    expect(priceSum({ materials: 50, minutes: 30, hourly: 300, other: 1000, expected: 20 })).toMatchObject({ other: 50, cost: 100, total: 250 });
  });
  it("other costs without an expected count are left out, never guessed", () => {
    expect(priceSum({ materials: 50, minutes: null, hourly: null, other: 1000, expected: null })).toMatchObject({ other: 0, cost: 50, total: 50 });
  });
  it("no hourly value → her time adds nothing (there is no preset value)", () => {
    expect(priceSum({ materials: 100, minutes: 90, hourly: null, other: null, expected: null })).toMatchObject({ time: 0, total: 100 });
  });
  it("classes a month multiplies for a monthly fee", () => {
    expect(priceSum({ materials: 120, minutes: 60, hourly: 200, other: 0, expected: null, times: 8 })).toMatchObject({ cost: 960, total: 2560, times: 8 });
  });
  it("nothing typed → no result", () => {
    expect(priceSum({ materials: null, minutes: null, hourly: 200, other: null, expected: null })).toBeNull();
  });
  it("reads digits only", () => {
    expect(readAmount("₹1,200")).toBe(1200);
    expect(readAmount("")).toBeNull();
    expect(readAmount("12345678", 6)).toBe(123456);
  });
});
