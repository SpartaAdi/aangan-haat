import { describe, expect, it } from "vitest";
import { formatCount, formatINR, humanDate, humanDuration } from "./format";

const start = new Date("2026-12-03T11:00:00Z"); // Thu 3 Dec, 4:30 PM IST
const end = new Date("2026-12-03T12:00:00Z"); // 5:30 PM IST

describe("formatINR", () => {
  it("uses Indian grouping and drops .00", () => {
    expect(formatINR(1500)).toBe("₹1,500");
    expect(formatINR(123456)).toBe("₹1,23,456");
    expect(formatINR(99.5)).toBe("₹99.50");
  });
});

describe("formatCount", () => {
  it("groups the Indian way", () => expect(formatCount(1234567)).toBe("12,34,567"));
});

describe("humanDuration", () => {
  it.each([
    [45, "45 min"],
    [60, "1 hr"],
    [90, "1 hr 30 min"],
  ])("%i → %s", (m, out) => expect(humanDuration(m)).toBe(out));
  it("uses the given units (Hindi)", () => expect(humanDuration(60, { hr: "घंटा", min: "मिनट" })).toBe("1 घंटा"));
});

describe("humanDate", () => {
  it("matches DESIGN.md: Thu, 3 Dec · 4:30–5:30 PM · 1 hr", () => {
    expect(humanDate(start, end)).toBe("Thu, 3 Dec · 4:30–5:30 PM · 1 hr");
  });
  it("shows a single time without an end", () => {
    expect(humanDate(start)).toBe("Thu, 3 Dec · 4:30 PM");
  });
  it("shows both periods when crossing noon", () => {
    const a = new Date("2026-12-03T06:00:00Z"); // 11:30 AM
    const b = new Date("2026-12-03T07:00:00Z"); // 12:30 PM
    expect(humanDate(a, b)).toBe("Thu, 3 Dec · 11:30 AM–12:30 PM · 1 hr");
  });
  it("always uses India time, never raw ISO", () => {
    expect(humanDate(start)).not.toMatch(/2026-12-03|T11/);
  });
  it("formats in Hindi", () => {
    const out = humanDate(start, end, { locale: "hi", units: { hr: "घंटा", min: "मिनट" } });
    expect(out).toContain("1 घंटा");
    expect(out).toMatch(/[ऀ-ॿ]/);
  });
});
