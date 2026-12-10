import { describe, expect, it } from "vitest";
import { EN_LABELS } from "@/lib/host/timings";
import { batchWhen, timeOnDay } from "./format";

describe("batchWhen (S6d weekday times)", () => {
  it("one time for every day: as before", () => {
    expect(batchWhen([1, 2, 3, 4, 5], "15:30", "16:00", EN_LABELS)).toBe("Weekdays · 3:30–4 PM");
    expect(batchWhen([1, 2, 3, 4, 5], "15:30", "16:00", EN_LABELS, null)).toBe("Weekdays · 3:30–4 PM");
  });
  it("Mon–Wed at the batch's time, Thu–Fri later: one group per time, in day order", () => {
    expect(batchWhen([1, 2, 3, 4, 5], "15:30", "16:00", EN_LABELS, { "4": ["18:30", "19:30"], "5": ["18:30", "19:30"] })).toBe(
      "Mon–Wed 3:30–4 PM · Thu, Fri 6:30–7:30 PM",
    );
  });
  it("an override that covers every day is just that time", () => {
    expect(batchWhen([6, 7], "10:00", "11:00", EN_LABELS, { "6": ["09:00", "10:00"], "7": ["09:00", "10:00"] })).toBe("Weekends · 9–10 AM");
  });
  it("ignores a weekday time for a day the batch doesn't run", () => {
    expect(batchWhen([1, 3], "16:00", "17:00", EN_LABELS, { "5": ["18:00", "19:00"] })).toBe("Mon, Wed · 4–5 PM");
  });
  it("three different times", () => {
    expect(batchWhen([1, 2, 3], "16:00", "17:00", EN_LABELS, { "2": ["17:00", "18:00"], "3": ["18:00", "19:00"] })).toBe("Mon 4–5 PM · Tue 5–6 PM · Wed 6–7 PM");
  });
  it("timeOnDay: the weekday time, else the batch's", () => {
    expect(timeOnDay(4, "15:30", "16:00", { "4": ["18:30", "19:30"] })).toEqual(["18:30", "19:30"]);
    expect(timeOnDay(1, "15:30", "16:00", { "4": ["18:30", "19:30"] })).toEqual(["15:30", "16:00"]);
  });
});
