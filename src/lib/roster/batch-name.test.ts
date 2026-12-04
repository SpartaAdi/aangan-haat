import { describe, expect, it } from "vitest";
import { batchProblem, plusHour, shortTime, suggestName, type BatchDraft } from "./batch-name";
import { seatsLeft, isFull } from "./seats";

const W = { days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], weekdays: "Weekdays", weekends: "Weekends", everyDay: "Every day" };

describe("suggestName", () => {
  it("Aditya's test 1", () => {
    expect(suggestName("Kathak", [3, 1], "16:30", W)).toBe("Kathak · Mon Wed · 4:30");
  });
  it("shortcuts and partial picks", () => {
    expect(suggestName("Yoga", [1, 2, 3, 4, 5], "07:00", W)).toBe("Yoga · Weekdays · 7:00");
    expect(suggestName("Chess", [], "", W)).toBe("Chess");
    expect(suggestName("Tabla", [6, 7], "12:00", W)).toBe("Tabla · Weekends · 12:00");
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
