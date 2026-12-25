import { describe, expect, it } from "vitest";
import { classOn, nextClass, yourClasses, type ClassBatch } from "./classes";

// 2026-12-14 is a Monday (weekday 1).
const MON = "2026-12-14";
const b = (o: Partial<ClassBatch>): ClassBatch => ({ id: "b", name: "Chess", business_id: "p", days: [1, 3], start_time: "17:00", end_time: "18:00", day_times: null, ...o });
const none = () => [new Map(), new Map(), new Set<string>()] as const;

describe("S10d · next class of a batch", () => {
  it("today while the class hasn't ended, else the next weekly day", () => {
    expect(nextClass(b({}), MON, 16 * 60, ...none())).toEqual({ date: MON, start: "17:00", end: "18:00", extra: false });
    expect(nextClass(b({}), MON, 18 * 60, ...none())?.date).toBe("2026-12-16");
  });
  it("uses a weekday's own time and a one-date change", () => {
    expect(nextClass(b({ day_times: { "3": ["19:00", "20:00"] } }), MON, 19 * 60, ...none())).toMatchObject({ date: "2026-12-16", start: "19:00" });
    const changes = new Map([["2026-12-16", { batch_id: "b", session_date: "2026-12-16", start_time: "07:00", end_time: "08:00" }]]);
    expect(nextClass(b({}), MON, 19 * 60, new Map(), changes, new Set())).toMatchObject({ start: "07:00" });
  });
  it("skips a cancelled day; an extra class counts", () => {
    expect(nextClass(b({}), MON, 19 * 60, new Map(), new Map(), new Set(["2026-12-16"]))?.date).toBe("2026-12-21");
    const extras = new Map([["2026-12-15", { batch_id: "b", session_date: "2026-12-15", start_time: "10:00", end_time: "11:00" }]]);
    expect(nextClass(b({}), MON, 19 * 60, extras, new Map(), new Set())).toEqual({ date: "2026-12-15", start: "10:00", end: "11:00", extra: true });
  });
});

describe("S10d · Your classes order", () => {
  it("by next class time across pages, ties by name, nothing-in-60-days last", () => {
    const rows = yourClasses(
      [b({ id: "1", name: "Zumba", business_id: "p2", days: [2] }), b({ id: "2", name: "Abacus", days: [1], start_time: "17:00" }), b({ id: "3", name: "Art", days: [1] }), b({ id: "4", name: "Old", days: [5] })],
      MON,
      9 * 60,
      [],
      [],
      // Old: every Friday cancelled for 60+ days
      Array.from({ length: 10 }, (_, i) => ({ batch_id: "4", session_date: new Date(Date.UTC(2026, 11, 18 + i * 7)).toISOString().slice(0, 10) })),
    );
    expect(rows.map((r) => r.name)).toEqual(["Abacus", "Art", "Zumba", "Old"]);
    expect(rows.at(-1)?.next).toBeNull();
  });
});

describe("R2a · is there a class of this batch today (its Attendance button)", () => {
  const off = { date: MON, kind: "off" as const, start: "", end: "" };
  const extra = { date: MON, kind: "extra" as const, start: "10:00", end: "11:00" };
  it("a class day counts all day long, also after the class; a cancelled one doesn't; an extra or second class does", () => {
    expect(classOn([1, 3], [], MON)).toBe(true);
    expect(classOn([2], [], MON)).toBe(false);
    expect(classOn([1], [off], MON)).toBe(false);
    expect(classOn([2], [extra], MON)).toBe(true);
    expect(classOn([2], [{ ...extra, date: "2026-12-15" }], MON)).toBe(false);
  });
});
