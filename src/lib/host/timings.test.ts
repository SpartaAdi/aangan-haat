import { describe, expect, it } from "vitest";
import { cleanTimings, dayText, EN_LABELS as L, TIME_OPTIONS, TIMING_EXAMPLES, timeRange, timingsLine, timingsValid } from "./timings";

describe("timings", () => {
  it("formats days the way people say them", () => {
    expect(dayText([1, 3, 5], L)).toBe("Mon, Wed, Fri");
    expect(dayText([1, 2, 3, 4, 5], L)).toBe("Weekdays");
    expect(dayText([7, 6], L)).toBe("Weekends");
    expect(dayText([1, 2, 3, 4, 5, 6, 7], L)).toBe("Every day");
    expect(dayText([1, 2, 3, 4, 5, 6], L)).toBe("Mon–Sat");
    expect(dayText([2, 3], L)).toBe("Tue, Wed");
  });
  it("formats time ranges compactly", () => {
    expect(timeRange("16:30", "17:30")).toBe("4:30–5:30 PM");
    expect(timeRange("11:00", "13:00")).toBe("11 AM–1 PM");
    expect(timeRange("12:00", "12:30")).toBe("12–12:30 PM");
    expect(timeRange("16:30", undefined, L.from)).toBe("from 4:30 PM");
  });
  it("builds the one line neighbours read", () => {
    expect(timingsLine({ mode: "times", days: [1, 3, 5], start: "16:30", end: "17:30" }, L)).toBe("Mon, Wed, Fri · 4:30–5:30 PM");
    expect(timingsLine({ mode: "appointment", days: [1, 2, 3, 4, 5, 6], start: "10:00", end: "18:00" }, L)).toBe("By appointment · Mon–Sat · 10 AM–6 PM");
    expect(timingsLine({ mode: "message", days: [], note: "Orders by 8 PM for the next day" }, L)).toBe("Message me to fix a time · Orders by 8 PM for the next day");
  });
  it("checks the same rules as the database", () => {
    expect(timingsValid({ mode: "times", days: [], start: "16:30" })).toBe(false); // no day
    expect(timingsValid({ mode: "times", days: [1] })).toBe(false); // no time
    expect(timingsValid({ mode: "times", days: [1], start: "17:00", end: "16:00" })).toBe(false); // ends before it starts
    expect(timingsValid({ mode: "times", days: [8], start: "17:00" })).toBe(false);
    expect(timingsValid({ mode: "message", days: [] })).toBe(true);
    expect(timingsValid({ mode: "appointment", days: [6, 7] })).toBe(true);
  });
  it("every example is valid and the time list runs 6 AM to 10 PM", () => {
    for (const list of Object.values(TIMING_EXAMPLES)) for (const t of list) expect(timingsValid(t)).toBe(true);
    expect(TIME_OPTIONS[0]).toBe("06:00");
    expect(TIME_OPTIONS.at(-1)).toBe("22:00");
  });
  it("tidies before saving", () => {
    expect(cleanTimings({ mode: "times", days: [5, 1, 1], start: "09:00", note: "  " })).toEqual({ mode: "times", days: [1, 5], start: "09:00" });
    expect(cleanTimings({ mode: "times", days: [1], end: "10:00" })).toEqual({ mode: "times", days: [1] });
  });
});
