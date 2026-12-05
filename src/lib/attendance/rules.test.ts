import { describe, expect, it } from "vitest";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import {
  absentText,
  addDays,
  busiestDay,
  counts,
  dateInWindow,
  dayState,
  daysOn,
  differsFromBatch,
  indiaMinutes,
  indiaToday,
  isExpected,
  nextMark,
  pickBatch,
  seatsLeftPerDay,
  weekday,
  windowDates,
  type Enrolment,
} from "./rules";

const ALL = [1, 2, 3, 4, 5, 6, 7];

describe("India time", () => {
  it("11:45 PM IST on Monday is still Monday (server clock in UTC says 18:15 Monday)", () => {
    const t = new Date("2026-12-07T18:15:00Z"); // Mon 7 Dec 2026, 23:45 IST
    expect(indiaToday(t)).toBe("2026-12-07");
    expect(weekday(indiaToday(t))).toBe(1);
    expect(indiaMinutes(t)).toBe(23 * 60 + 45);
  });
  it("00:10 IST on Tuesday is Tuesday even though UTC is still Monday", () => {
    const t = new Date("2026-12-07T18:40:00Z");
    expect(indiaToday(t)).toBe("2026-12-08");
    expect(weekday("2026-12-08")).toBe(2);
  });
  it("Sunday is 7", () => expect(weekday("2026-12-06")).toBe(7));
  it("dates cross months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("window: today and 30 days back, never the future", () => {
    expect(dateInWindow("2026-12-05", "2026-12-05")).toBe(true);
    expect(dateInWindow("2026-11-05", "2026-12-05")).toBe(true);
    expect(dateInWindow("2026-11-04", "2026-12-05")).toBe(false);
    expect(dateInWindow("2026-12-06", "2026-12-05")).toBe(false);
    expect(dateInWindow("2026-02-30", "2026-12-05")).toBe(false);
    expect(windowDates("2026-12-05")).toHaveLength(31);
    expect(windowDates("2026-12-05")[0]).toBe("2026-12-05");
  });
});

describe("who is expected (same cases as pgTAP s6a)", () => {
  const base: Enrolment = { status: "active", joined_on: "2026-10-26", left_on: null, patterns: [{ days: ALL, from: "2026-10-26" }] };
  const wed = "2026-12-02";
  const mon = "2026-12-07";
  it("expected on any batch day by default", () => expect(isExpected(base, wed, ALL)).toBe(true));
  it("joined later → not expected before joining", () => {
    expect(isExpected({ ...base, joined_on: "2026-11-30" }, "2026-11-25", ALL)).toBe(false);
    expect(isExpected({ ...base, joined_on: "2026-11-30" }, "2026-11-30", ALL)).toBe(true);
  });
  it("left earlier → not expected after; still expected before", () => {
    const left: Enrolment = { ...base, status: "left", left_on: "2026-11-25" };
    expect(isExpected(left, "2026-12-05", ALL)).toBe(false);
    expect(isExpected(left, "2026-11-25", ALL)).toBe(false);
    expect(isExpected(left, "2026-11-23", ALL)).toBe(true);
  });
  it("trial students are expected", () => expect(isExpected({ ...base, status: "trial" }, wed, ALL)).toBe(true));
  it("days changed mid-month: Mon only from 5 Dec → not on a later Wednesday, still on an earlier one", () => {
    const e: Enrolment = { ...base, patterns: [{ days: ALL, from: "2026-10-26" }, { days: [1], from: "2026-12-05" }] };
    expect(isExpected(e, "2026-12-09", ALL)).toBe(false);
    expect(isExpected(e, mon, ALL)).toBe(true);
    expect(isExpected(e, wed, ALL)).toBe(true);
    expect(daysOn(e.patterns, "2026-12-04")).toEqual(ALL);
    expect(daysOn(e.patterns, "2026-12-05")).toEqual([1]);
  });
  it("no pattern yet → the batch's days", () => expect(isExpected({ ...base, patterns: [] }, wed, [1, 3])).toBe(true));
});

describe("seats per day", () => {
  const s = (days: number[], status = "active") => ({ status, days });
  it("busiest day decides", () => {
    // Mon: 2 · Tue: 2 · Wed: 1
    const st = [s([1, 3]), s([1]), s([2]), s([2])];
    expect(busiestDay(st)).toBe(2);
    expect(seatsLeftPerDay(3, st)).toBe(1);
  });
  it("3 students Mon only of 9 in a Mon Wed Fri batch of 10 → Mon 9 → 1 seat left (phone test 11)", () => {
    const st = [...Array.from({ length: 6 }, () => s([1, 3, 5])), s([1]), s([1]), s([1])];
    expect(seatsLeftPerDay(10, st)).toBe(1);
  });
  it("never negative", () => expect(seatsLeftPerDay(2, [s([1]), s([1]), s([1])])).toBe(0));
  it("left students don't count; trial do", () => expect(busiestDay([s([1], "left"), s([1], "trial")])).toBe(1));
  it("empty batch = all seats", () => expect(seatsLeftPerDay(10, [])).toBe(10));
  it("roster note only when the days differ", () => {
    expect(differsFromBatch([1], [1, 3, 5])).toBe(true);
    expect(differsFromBatch([5, 3, 1], [1, 3, 5])).toBe(false);
  });
});

describe("which batch opens", () => {
  const b = (id: string, start: string, end: string, on_day = true) => ({ id, start, end, on_day });
  const day = [b("morning", "07:00", "08:00"), b("kathak", "16:30", "17:30"), b("evening", "18:00", "19:00"), b("sat", "10:00", "11:00", false)];
  const at = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
  it("running now, from 30 min before start", () => expect(pickBatch(day, at("16:00"))?.id).toBe("kathak"));
  it("running now, until 60 min after end", () => expect(pickBatch(day, at("18:30"))?.id).toBe("evening"));
  it("two running → the later-starting one", () => expect(pickBatch(day, at("17:45"))?.id).toBe("evening"));
  it("nothing running → the next one today", () => expect(pickBatch(day, at("12:00"))?.id).toBe("kathak"));
  it("after the last → the last one today", () => expect(pickBatch(day, at("22:00"))?.id).toBe("evening"));
  it("still within 60 min after the end at 8:59", () => expect(pickBatch(day, at("08:59"))?.id).toBe("morning"));
  it("no batch today → null (picker)", () => expect(pickBatch([b("sat", "10:00", "11:00", false)], at("10:00"))).toBeNull());
});

describe("marking", () => {
  it("first tap on an unmarked row = Absent, then Absent ↔ Present", () => {
    expect(nextMark(null)).toBe("absent");
    expect(nextMark("absent")).toBe("present");
    expect(nextMark("present")).toBe("absent");
  });
  it("counter", () => {
    expect(counts([{ status: "present" }, { status: "absent" }, { status: null }])).toEqual({ present: 1, absent: 1, unmarked: 1 });
  });
  it("Today status", () => {
    expect(dayState({ expected: 9, present: 0, absent: 0 })).toBe("not");
    expect(dayState({ expected: 9, present: 8, absent: 1 })).toBe("done");
    expect(dayState({ expected: 9, present: 4, absent: 1 })).toBe("partial");
  });
});

describe("WhatsApp message for an absent child", () => {
  const v = { parentName: "Neha Gupta", child: "Aarav", batch: "Kathak · Mon Wed Fri · 4:30", dateText: "7 Dec", isToday: true, hostFirstName: "Priya" };
  it("English, as in the brief", () => {
    expect(absentText(en.attendance.wa, v)).toBe("Namaste Neha, Aarav wasn't at Kathak · Mon Wed Fri · 4:30 today (7 Dec). All OK? — Priya");
  });
  it("no child name → 'your child'; no parent name → plain Namaste", () => {
    expect(absentText(en.attendance.wa, { ...v, parentName: null, child: null })).toBe(
      "Namaste, your child wasn't at Kathak · Mon Wed Fri · 4:30 today (7 Dec). All OK? — Priya",
    );
  });
  it("a past day says 'on 5 Dec', not 'today'", () => {
    expect(absentText(en.attendance.wa, { ...v, isToday: false, dateText: "5 Dec" })).toContain("wasn't at Kathak · Mon Wed Fri · 4:30 on 5 Dec.");
  });
  it("Hindi", () => {
    expect(absentText(hi.attendance.wa, { ...v, dateText: "7 दिस॰" })).toBe("नमस्ते Neha जी, Aarav आज (7 दिस॰) Kathak · Mon Wed Fri · 4:30 में नहीं थे। सब ठीक है? — Priya");
    expect(absentText(hi.attendance.wa, { ...v, child: null, parentName: null })).toContain("नमस्ते, आपके बच्चे आज");
  });
  it("never carries the reason or any other child", () => {
    const text = absentText(en.attendance.wa, v);
    expect(text).not.toMatch(/sick|travel|other|bimar|बीमार/i);
  });
});
