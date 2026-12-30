import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { nextBatch, type Ahead, type BatchRow } from "./load";

const batch = (id: string) => ({ id, business_id: "b", name: id, days: [1], start_time: "17:00", end_time: "18:00", day_times: null, times_before: null }) as BatchRow;
const on = (days: Record<string, [string, string]>): Ahead => ({ on: Object.fromEntries(Object.entries(days).map(([d, t]) => [d, { t, usual: t }])), changes: [], cancels: [], extras: [] }) as unknown as Ahead;
const TODAY = "2026-12-30";
const at = (h: number, m = 0) => h * 60 + m;

/** R5a: Message opens on the class that comes next, so "No class today" never names the wrong one unasked. */
describe("nextBatch", () => {
  const two = [batch("evening"), batch("morning")];
  const day = new Map([["evening", on({ [TODAY]: ["17:00", "18:00"] })], ["morning", on({ [TODAY]: ["07:00", "08:00"], "2026-12-31": ["07:00", "08:00"] })]]);
  it.each([
    ["before both: the morning one", at(6), "morning"],
    ["while it is on: still that one", at(7, 59), "morning"],
    ["the minute it ends: the evening one", at(8), "evening"],
    ["after both: tomorrow's", at(18), "morning"],
  ])("%s", (_when, now, want) => expect(nextBatch(two, day, TODAY, now)).toBe(want));
  it("no class ahead: the first batch; no batch: none", () => {
    expect(nextBatch(two, new Map(), TODAY, at(9))).toBe("evening");
    expect(nextBatch([], new Map(), TODAY, at(9))).toBeUndefined();
  });
});
