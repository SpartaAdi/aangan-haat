import { describe, expect, it } from "vitest";
import type { DayBatch, HostNotice } from "@/lib/attendance/load";
import { dayQueue, quietNow, splitNotices, todayRows, type TodayRow } from "./queue";

const T = "2026-12-25";
const row = (key: string, start: string, end: string, x: Partial<TodayRow> = {}): TodayRow => ({
  key, batch: key, name: key, page: "P", href: "", start, end, expected: 3, present: 0, absent: 0, cancelled: false, extra: false, changed: false, slot: null, ...x,
});
const at = (h: number, m = 0) => h * 60 + m;
const keys = (rows: TodayRow[]) => rows.map((r) => r.key);

describe("what to mark next", () => {
  const a = row("a", "16:00", "17:00");
  const b = row("b", "17:00", "18:00");
  const c = row("c", "18:00", "19:00");

  it("shows the next class, then the one running now, then the later ones", () => {
    expect(dayQueue([a, b, c], at(15))).toMatchObject({ lead: a, when: "next", heading: "later" });
    expect(dayQueue([a, b, c], at(16, 30))).toMatchObject({ lead: a, when: "now" });
    expect(keys(dayQueue([a, b, c], at(15)).later)).toEqual(["b", "c"]);
  });
  it("goes on to the next class when one is over, and keeps the unmarked one in the list as 'also today'", () => {
    const q = dayQueue([a, b, c], at(17, 10));
    expect(q).toMatchObject({ lead: b, when: "now", heading: "also" });
    expect(keys(q.later)).toEqual(["a", "c"]);
  });
  it("a class that has just ended stays on top for an hour, until the next one is 30 minutes away", () => {
    const late = row("late", "19:00", "20:00");
    expect(dayQueue([a, late], at(17, 20))).toMatchObject({ lead: a, when: "ended", heading: "later" });
    expect(dayQueue([a, late], at(18, 5))).toMatchObject({ lead: late, when: "next", heading: "also" });
    expect(dayQueue([a, b], at(16, 40)).lead).toBe(a);
  });
  it("in the evening the last unmarked class is still on top, and says that it is over", () => {
    expect(dayQueue([a, b, c], at(21))).toMatchObject({ lead: c, when: "ended" });
  });
  it("half marked is still to do; marked goes down the list", () => {
    const half = { ...a, present: 1, absent: 1 };
    const full = { ...b, present: 2, absent: 1 };
    expect(dayQueue([half, full], at(15)).lead).toBe(half);
    const q = dayQueue([full, c], at(15));
    expect(q).toMatchObject({ lead: c, marked: 1, heading: "marked" });
    expect(dayQueue([full], at(15))).toMatchObject({ lead: null, empty: null, marked: 1, heading: "marked" });
  });
  it("a cancelled class and one without students are never on top while there is something to mark", () => {
    const off = row("off", "09:00", "10:00", { cancelled: true });
    const nobody = row("nobody", "10:00", "11:00", { expected: 0 });
    const q = dayQueue([off, nobody, a], at(8));
    expect(q.lead).toBe(a);
    expect(keys(q.later)).toEqual(["off", "nobody"]);
    expect(dayQueue([off, nobody], at(8))).toMatchObject({ lead: null, empty: nobody, later: [off] });
    expect(dayQueue([off], at(8))).toMatchObject({ lead: null, empty: null, later: [off] });
    expect(dayQueue([], at(8))).toMatchObject({ lead: null, empty: null, later: [] });
  });
});

describe("today's classes and the parents' notes on them", () => {
  const batch = (id: string, x: Partial<DayBatch> = {}): DayBatch & { page: string } => ({
    id, name: id, days: [1], start: "16:00", end: "17:00", on_day: true, expected: 2, present: 0, absent: 0, page: "P", ...x,
  });
  const note = (id: string, b: string, from: string, to = from): HostNotice => ({
    id, kind: "leave", from, to, reason: null, seen: false, batch: b, batch_name: b, start: "16:00", child: "Om", parent: null, tail: null,
  });
  it("a second class is a line of its own with its own address; a batch that isn't on today has only that one", () => {
    const slot = { id: "s1", start: "18:00", end: "19:00", n: 2, picked: true, expected: 1, present: 0, absent: 0 };
    const rows = todayRows([batch("x", { slots: [slot] }), batch("y", { on_day: false }), batch("z", { on_day: false, slots: [{ ...slot, id: "s2" }] })], T);
    expect(rows.map((r) => [r.key, r.href, r.slot?.n ?? null])).toEqual([
      ["x", `/host/attendance/x/${T}`, null],
      ["s1", `/host/attendance/x/${T}/class/s1`, 2],
      ["s2", `/host/attendance/z/${T}/class/s2`, 2],
    ]);
  });
  it("puts today's note on its class; later leave, and a note without a class today, stay in the list", () => {
    const rows = todayRows([batch("x")], T);
    const r = splitNotices([note("n1", "x", T), note("n2", "x", "2026-12-27"), note("n3", "gone", "2026-12-24", "2026-12-28")], rows, T);
    expect(r.on.get("x")!.map((n) => n.id)).toEqual(["n1"]);
    expect(r.ahead.map((n) => n.id)).toEqual(["n2", "n3"]);
  });
});

describe("a quiet Today (the only time a tip may stand there)", () => {
  const quiet = (rows: TodayRow[], now: number) => quietNow(rows, dayQueue(rows, now), now);
  const five = row("five", "17:00", "18:00");

  it("no class today, or only one that is more than an hour away", () => {
    expect(quiet([], at(10))).toBe(true);
    expect(quiet([five], at(15, 59))).toBe(true);
    expect(quiet([five], at(16))).toBe(false); // within the hour
  });
  it("never while a class runs or waits for its marks, also when it is marked already", () => {
    expect(quiet([five], at(17, 30))).toBe(false);
    expect(quiet([five], at(18, 20))).toBe(false); // over, not marked
    const marked = row("five", "17:00", "18:00", { present: 3 });
    expect(quiet([marked], at(17, 30))).toBe(false);
    expect(quiet([marked], at(18, 20))).toBe(true);
  });
  it("a class that is off counts for nothing", () => {
    expect(quiet([row("off", "17:00", "18:00", { cancelled: true })], at(16, 30))).toBe(true);
  });
});
