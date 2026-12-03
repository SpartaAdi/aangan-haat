import { describe, expect, it } from "vitest";
import { mobileFrom, nameOk, parseLine, showPhone } from "./phone";

describe("parseLine", () => {
  it.each([
    ["9876543210", "9876543210", null],
    ["+91 98765 43210", "9876543210", null],
    ["+91-98765-43210", "9876543210", null],
    ["098765 43210", "9876543210", null],
    ["91 9876543210", "9876543210", null],
    ["(+91) 98765.43210", "9876543210", null],
    ["Neha 98765 43210", "9876543210", "Neha"],
    ["Neha Sharma - 9876543210", "9876543210", "Neha Sharma"],
    ["9876543210, Sunita", "9876543210", "Sunita"],
    ["नेहा 98765 43210", "9876543210", "नेहा"],
    ["‪+91 98765 43210‬", "9876543210", null],
  ])("%s → %s (%s)", (line, phone, name) => {
    expect(parseLine(line)).toEqual({ kind: "ok", phone, name });
  });

  it.each([
    ["5876543210", "not_mobile"],
    ["98765 4321", "too_short"],
    ["98765432101", "too_long"],
    ["Neha", "no_number"],
    ["9876543210, 9123456789", "two_numbers"],
    ["+44 7911 123456", "not_mobile"],
    ["B2-102 9876543210", "bad_name"],
  ])("%s → invalid (%s)", (line, reason) => {
    expect(parseLine(line)).toEqual({ kind: "invalid", reason });
  });

  it("blank lines are skipped", () => {
    expect(parseLine("   ")).toEqual({ kind: "blank" });
  });
});

describe("helpers", () => {
  it("mobileFrom keeps 10 digits", () => {
    expect(mobileFrom("0919876543210")).toEqual({ ok: true, phone: "9876543210" });
  });
  it("nameOk refuses phones and flats", () => {
    expect(nameOk("Neha")).toBe(true);
    expect(nameOk("Neha 98765")).toBe(false);
    expect(nameOk("a2/101")).toBe(false);
    expect(nameOk("x".repeat(61))).toBe(false);
  });
  it("showPhone groups 5 + 5", () => {
    expect(showPhone("9876543210")).toBe("98765 43210");
  });
});
