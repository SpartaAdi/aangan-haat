import { describe, expect, it } from "vitest";
import { batchProblem, oldAutoName, plusHour, shortTime, suggestName, type BatchDraft } from "./batch-name";
import { seatsLeft, isFull } from "./seats";

const W = { days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], weekdays: "Weekdays", weekends: "Weekends", everyDay: "Every day" };

describe("suggestName", () => {
  it("the style only — days and time are shown beside the name, never in it (S6b)", () => {
    expect(suggestName("Kathak")).toBe("Kathak");
    expect(suggestName("  Chess ")).toBe("Chess");
  });
});

describe("oldAutoName", () => {
  it("names the app made before S6b → the style", () => {
    expect(oldAutoName("Kathak · Mon Wed · 4:30", W)).toBe("Kathak");
    expect(oldAutoName("Dance · Mon Tue Wed · 3:30", W)).toBe("Dance");
    expect(oldAutoName("Yoga · Weekdays · 7:00", W)).toBe("Yoga");
    expect(oldAutoName("Tabla · Weekends", W)).toBe("Tabla");
    expect(oldAutoName("Chess · 12:00", W)).toBe("Chess");
  });
  it("names the host typed are never touched", () => {
    expect(oldAutoName("Kathak", W)).toBeNull();
    expect(oldAutoName("Kathak · Beginners", W)).toBeNull();
    expect(oldAutoName("Kathak · Mon Wed · Seniors", W)).toBeNull();
    expect(oldAutoName("Art · 4:30 PM", W)).toBeNull();
    expect(oldAutoName("Kathak · Mon Wed Fun · 4:30", W)).toBeNull();
  });
});

describe("time helpers", () => {
  it("short + one hour later", () => {
    expect(shortTime("16:30")).toBe("4:30");
    expect(plusHour("16:30")).toBe("17:30");
    expect(plusHour("21:30")).toBe("22:00");
  });
});

describe("batchProblem", () => {
  const ok: BatchDraft = { name: "Kathak · Mon Wed · 4:30", days: [1, 3], start: "16:30", end: "17:30", age_band: "5-7", capacity: 10, fee: 1500, cycle: "monthly" };
  it("valid", () => expect(batchProblem(ok)).toBeNull());
  it.each([
    [{ name: "" }, "name"],
    [{ name: "B2-102" }, "name"],
    [{ days: [] }, "days"],
    [{ end: "16:00" }, "time"],
    [{ age_band: "" }, "age"],
    [{ capacity: 0 }, "capacity"],
    [{ fee: null }, "fee"],
  ] as const)("%o → %s", (patch, want) => {
    expect(batchProblem({ ...ok, ...(patch as Partial<BatchDraft>) })).toBe(want);
  });
});

describe("seatsLeft", () => {
  it("never negative", () => {
    expect(seatsLeft(10, 6)).toBe(4);
    expect(seatsLeft(10, 11)).toBe(0);
    expect(isFull(10, 10)).toBe(true);
  });
});
