import { describe, expect, it } from "vitest";
import { byDay, dayWord, lineHref, splitWeek, weekShows, type WeekLine } from "./rules";

const line = (x: Partial<WeekLine>): WeekLine => ({ day: "2026-12-30", start: "16:30", end: "17:30", kind: "class", n: null, thing: "e1", title: "Chess", child: "Riya", age_band: "5-7", off: null, away: null, ...x });

describe("S13f · This week", () => {
  it("shows only from 2 different things: one child in one class never, however many days", () => {
    expect(weekShows([])).toBe(false);
    expect(weekShows([line({}), line({ day: "2026-12-31" }), line({ day: "2027-01-01", kind: "extra" }), line({ day: "2027-01-01", kind: "slot", n: 2 })])).toBe(false);
    expect(weekShows([line({}), line({ thing: "e2" })])).toBe(true); // two children, or one child in two classes
    expect(weekShows([line({}), line({ thing: "t1", kind: "trial" })])).toBe(true);
  });
  it("groups by day, in order", () => {
    expect(byDay([line({}), line({ thing: "e2" }), line({ day: "2027-01-01" })]).map((d) => [d.day, d.lines.length])).toEqual([["2026-12-30", 2], ["2027-01-01", 1]]);
  });
  it("keeps 5 lines, the rest under See all; a day cut in two names its day again", () => {
    const { first, rest } = splitWeek(Array.from({ length: 7 }, (_, i) => line({ thing: `e${i}`, day: i < 4 ? "2026-12-30" : "2026-12-31" })));
    expect(first.flatMap((d) => d.lines)).toHaveLength(5);
    expect(rest.map((d) => [d.day, d.lines.length])).toEqual([["2026-12-31", 2]]);
    expect(splitWeek([line({})]).rest).toEqual([]);
  });
  it("Today and Tomorrow, across a month and year end", () => {
    expect(dayWord("2026-12-31", "2026-12-31")).toBe("today");
    expect(dayWord("2027-01-01", "2026-12-31")).toBe("tomorrow");
    expect(dayWord("2027-01-02", "2026-12-31")).toBeNull();
  });
  it("opens the class, the event, or the trial's own card on this page", () => {
    expect(lineHref(line({ kind: "slot" }))).toBe("/activities/e1");
    expect(lineHref(line({ kind: "event", thing: "v" }))).toBe("/event/v");
    expect(lineHref(line({ kind: "trial", thing: "t" }))).toBe("#trial-t");
  });
});
