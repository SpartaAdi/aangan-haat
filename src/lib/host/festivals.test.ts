import { describe, expect, it } from "vitest";
import en from "@messages/en.json";
import { comingFestival, FESTIVALS } from "./festivals";

const DAY = 86_400_000;
const before = (day: string, n: number) => new Date(Date.parse(day) - n * DAY).toISOString().slice(0, 10);

describe("the festival list (R4b)", () => {
  it("speaks from 14 days before until the day before, never on the day itself", () => {
    // Diwali, 29 Oct 2027. Karwa Chauth on the 18th comes first in the days before it.
    expect(comingFestival("2027-10-19")).toBe("diwali");
    expect(comingFestival("2027-10-28")).toBe("diwali");
    expect(comingFestival("2027-10-29")).toBeNull();
    expect(comingFestival(before("2027-12-25", 14))).toBe("christmas");
    expect(comingFestival(before("2027-12-25", 15))).toBeNull();
  });
  it("two close together: the nearer one", () => {
    expect(comingFestival("2027-02-28")).toBe("shivratri");
    expect(comingFestival("2027-03-06")).toBe("eid");
  });
  it("a year without its official list says nothing", () => {
    expect(comingFestival("2026-12-30")).toBeNull();
    expect(comingFestival("2026-12-31")).toBe("sankranti");
    for (const day of ["2027-12-25", "2028-01-05", "2028-10-10"]) expect(comingFestival(day), day).toBeNull();
  });
  it("real days in order, each with a name in the app", () => {
    const days = Object.keys(FESTIVALS);
    expect(days).toEqual([...days].sort());
    for (const d of days) expect(new Date(d).toISOString().slice(0, 10)).toBe(d);
    for (const f of Object.values(FESTIVALS)) expect(en.extraTools.festival).toHaveProperty(f);
  });
});
