import { describe, expect, it } from "vitest";
import { dayChips } from "./day-chips";

const T = "2026-12-29";
describe("the days a date box offers", () => {
  it("today, tomorrow and the next five, over the new year", () => {
    expect(dayChips(T)).toEqual(["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"]);
  });
  it("starts at the first allowed day, stops at the last", () => {
    expect(dayChips(T, "2027-01-02", "2027-01-04")).toEqual(["2027-01-02", "2027-01-03", "2027-01-04"]);
  });
  it("a day in the past (joined on): today and backwards", () => {
    expect(dayChips(T, "2026-12-26", T)).toEqual([T, "2026-12-28", "2026-12-27", "2026-12-26"]);
    expect(dayChips(T, "2026-11-01", "2026-11-30")[0]).toBe("2026-11-30");
  });
  it("log an order from a week ago up to two months ahead: still today first", () => {
    expect(dayChips(T, "2026-12-22", "2027-02-27")[0]).toBe(T);
  });
});
