import { describe, expect, it } from "vitest";
import { hasTrust, hostTitle, milestones, point, ratePath, sinceMonth } from "./rules";

describe("S13e · trust rules", () => {
  it("reads only 1–5 from a form", () => {
    expect(["1", "5", "0", "6", "", "4.5", null, "5 "].map(point)).toEqual([1, 5, null, null, null, null, null, null]);
  });

  it("lists a milestone with its real number, and leaves out the ones that aren't for this host", () => {
    const list = milestones({ classes: 140, families: 3, months: 0, fees: null, ratings: null });
    expect(list).toEqual([
      { key: "classes", goal: 10, n: 140, done: true },
      { key: "families", goal: 5, n: 3, done: false },
      { key: "months", goal: 3, n: 0, done: false },
    ]);
    expect(milestones(null)).toEqual([]);
  });

  it("names the host screen by what is on it, and hides it when that is nothing", () => {
    expect(hostTitle("class", { ratings: true, recommendations: false })).toBe("titleBoth");
    expect(hostTitle("class", { ratings: false, recommendations: true })).toBe("titleMilestones");
    expect(hostTitle("food", { ratings: true, recommendations: true })).toBe("titleRecs");
    expect(hostTitle("food", { ratings: true, recommendations: false })).toBeNull();
  });

  it("shows the first month in words, never a raw date", () => {
    expect(sinceMonth("2027-01", "en")).toBe("Jan 2027");
    expect(sinceMonth("2027-13", "en")).toBeNull();
  });

  it("shows the Profile row only with something in it", () => {
    expect(hasTrust(null)).toBe(false);
    expect(hasTrust({ ratings: [], recommendations: [], can_rate: [] })).toBe(false);
    expect(hasTrust({ ratings: [], recommendations: [], can_rate: [{ code: "abc234", page: "Kathak" }] })).toBe(true);
  });

  it("keeps the class to go back to in the address", () => {
    expect(ratePath("abc234")).toBe("/activities/rate/abc234");
    expect(ratePath("abc234", "e1")).toBe("/activities/rate/abc234?c=e1");
  });
});
