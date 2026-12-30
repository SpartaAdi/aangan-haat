import { describe, expect, it } from "vitest";
import type { Notice } from "@/lib/attendance/notices";
import type { WeekLine } from "@/lib/week/rules";
import { childDays, feeLines, nextOf, noteToday, staleAt, type Kid, type MyDay } from "./rules";

const TODAY = "2026-12-28";
const kid = (id: string, child: string | null, more: Partial<Kid> = {}): Kid => ({
  id, child, age_band: "5-7", batch: `Batch ${id}`, page: "Meera's Kathak", host: "Meera", code: null, days: [1], joined_on: "2026-11-01",
  start: "17:00", end: "18:00", usual_start: "17:00", usual_end: "18:00", expected: true, new: null, notices: [], fees: [], ...more,
});
const line = (thing: string, day: string, start: string, more: Partial<WeekLine> = {}): WeekLine =>
  ({ kind: "class", thing, day, start, end: `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}${start.slice(2)}`, title: `Batch ${thing}`, off: false, away: false, ...more }) as WeekLine;
const day = (...kids: Kid[]): MyDay => ({ today: TODAY, asks: 0, parent: "Neha", kids });
const note = (kind: Notice["kind"], from = TODAY, to = from): Notice => ({ id: `${kind}${from}`, kind, from, to, reason: null, seen: false }) as unknown as Notice;

describe("the child's day", () => {
  it("nobody linked, or the read failed: no line at all", () => {
    expect(childDays([line("a", TODAY, "17:00")], day())).toEqual([]);
    expect(childDays([line("a", TODAY, "17:00")], null)).toEqual([]);
  });

  it("two children: a line each, the one with a class today first", () => {
    const out = childDays([line("b", TODAY, "18:00"), line("a", "2026-12-29", "17:00")], day(kid("a", "Riya"), kid("b", "Kabir")));
    expect(out.map((d) => [d.kid.child, d.now?.start ?? null, d.next?.day ?? null])).toEqual([["Kabir", "18:00", null], ["Riya", null, "2026-12-29"]]);
  });

  it("more than one class today: the next one, then how many more; the same child in two classes is one line", () => {
    const out = childDays([line("a", TODAY, "15:00"), line("a2", TODAY, "17:00"), line("a3", TODAY, "19:00")], day(kid("a", "Riya"), kid("a2", "riya "), kid("a3", "Riya")));
    expect(out).toHaveLength(1);
    expect([out[0]!.kid.id, out[0]!.now?.start, out[0]!.more]).toEqual(["a", "15:00", 2]);
  });

  it("children without a name are never put together, nor is another age group", () => {
    const week = [line("a", TODAY, "15:00"), line("b", TODAY, "17:00"), line("c", TODAY, "18:00"), line("d", TODAY, "19:00")];
    expect(childDays(week, day(kid("a", null), kid("b", null), kid("c", "Riya"), kid("d", "Riya", { age_band: "8-10" })))).toHaveLength(4);
  });

  it("a cancelled class leads only when nothing else is on; beside another it is still named", () => {
    const off = line("a", TODAY, "15:00", { off: "cancelled" });
    const alone = childDays([off], day(kid("a", "Riya")))[0]!;
    expect([alone.now?.off, alone.more, alone.off.length]).toEqual(["cancelled", 0, 0]);
    const both = childDays([off, line("a2", TODAY, "17:00")], day(kid("a", "Riya"), kid("a2", "Riya")))[0]!;
    expect([both.kid.id, both.now?.start, both.more, both.off.map((l) => l.start)]).toEqual(["a2", "17:00", 0, ["15:00"]]);
  });

  it("the next class skips a cancelled day and a day away; away all week says nothing", () => {
    const week = [line("a", "2026-12-29", "17:00", { off: "cancelled" }), line("a", "2026-12-30", "17:00", { away: "leave" }), line("a", "2026-12-31", "17:00")];
    expect(childDays(week, day(kid("a", "Riya")))[0]!.next?.day).toBe("2026-12-31");
    expect(childDays(week.slice(0, 2), day(kid("a", "Riya")))).toEqual([]);
    expect(nextOf(week, "a")?.day).toBe("2026-12-31");
    expect(nextOf(week, "b")).toBeNull();
  });

  it("a trial or an event of the week never turns into a child's line", () => {
    expect(childDays([line("a", TODAY, "17:00", { kind: "trial" } as Partial<WeekLine>)], day(kid("a", "Riya")))).toEqual([]);
  });
});

describe("notes and fees", () => {
  it("leave before absent before late, and only what covers today", () => {
    expect(noteToday(kid("a", "Riya", { notices: [note("late"), note("absent"), note("leave", "2026-12-27", "2026-12-30")] }), TODAY)?.kind).toBe("leave");
    expect(noteToday(kid("a", "Riya", { notices: [note("late"), note("absent")] }), TODAY)?.kind).toBe("absent");
    expect(noteToday(kid("a", "Riya", { notices: [note("late", "2026-12-27"), note("leave", "2026-12-29", "2026-12-30")] }), TODAY)).toBeNull();
  });

  it("row 16: a note stays with the child it was written for", () => {
    const [riya, kabir] = [kid("a", "Riya", { notices: [note("absent")] }), kid("b", "Kabir")];
    expect([noteToday(riya, TODAY)?.kind, noteToday(kabir, TODAY)]).toEqual(["absent", null]);
  });

  it("row 21: two unpaid months stay two lines, the oldest first, each with its own child", () => {
    const d = day(kid("a", "Riya", { fees: [{ period: "2026-11-01", amount: 1500 }, { period: "2026-12-01", amount: 1500 }] }), kid("b", "Kabir", { fees: [{ period: "2026-10-01", amount: 900 }] }));
    expect(feeLines(d).map((f) => [f.kid.child, f.period, f.amount])).toEqual([["Kabir", "2026-10-01", 900], ["Riya", "2026-11-01", 1500], ["Riya", "2026-12-01", 1500]]);
    expect(feeLines(null)).toEqual([]);
  });

  it("the screen reads again when the first class of today ends", () => {
    expect(staleAt([line("a", TODAY, "17:00"), line("b", TODAY, "15:00"), line("a", "2026-12-29", "09:00")], TODAY)).toBe("16:00");
    expect(staleAt([line("a", "2026-12-29", "09:00")], TODAY)).toBe("24:00");
  });
});
