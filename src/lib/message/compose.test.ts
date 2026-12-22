import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import { charsLeft, classDaysBetween, holidayProblem, isMessageKind, MESSAGE_MAX, reach } from "./compose";

describe("Message tile rules (S8)", () => {
  it("only the four template kinds; fee stays on the Fees screen", () => {
    for (const k of ["cancel", "time", "holiday", "custom"]) expect(isMessageKind(k)).toBe(true);
    expect(isMessageKind("fee")).toBe(false);
  });
  it("holiday dates: in order, from today, ≤ 30 days, within 60", () => {
    const today = "2026-12-11";
    expect(holidayProblem("2026-12-20", "2026-12-24", today)).toBeNull();
    expect(holidayProblem("2026-12-24", "2026-12-20", today)).toBe("order");
    expect(holidayProblem("2026-12-10", "2026-12-12", today)).toBe("past");
    expect(holidayProblem("2026-12-11", "2027-01-09", today)).toBeNull(); // 30 days
    expect(holidayProblem("2026-12-11", "2027-01-10", today)).toBe("long"); // 31 days
    expect(holidayProblem("2027-02-01", "2027-02-10", today)).toBe("far");
  });
  it("class days between two dates (Sat 12 Dec … Fri 18 Dec, Mon/Wed/Sat class)", () => {
    expect(classDaysBetween([1, 3, 6], "2026-12-12", "2026-12-18")).toEqual(["2026-12-12", "2026-12-14", "2026-12-16"]);
  });
  it("reach: siblings on one WhatsApp number count once", () => {
    expect(
      reach([
        { e: "1", child: "Aarav", parent: "Neha", tail: "0093", app: true },
        { e: "2", child: "Kabir", parent: "Kavita", tail: "0095", app: false },
        { e: "3", child: "Esha", parent: "Kavita", tail: "0095", app: false },
      ]),
    ).toEqual({ app: 1, whatsapp: 1 });
  });
  it("500 characters", () => {
    expect(charsLeft("x".repeat(MESSAGE_MAX))).toBe(0);
    expect(charsLeft("x".repeat(MESSAGE_MAX + 1))).toBe(-1);
  });
  for (const [lang, m] of [["en", en], ["hi", hi]] as const) {
    it(`${lang}: every template has no flat number, phone or child placeholder`, () => {
      const tpl = (m as unknown as { message: { tpl: Record<string, string> } }).message.tpl;
      expect(Object.keys(tpl).sort()).toEqual(["back", "cancel", "cancelStill", "extra", "holiday", "holidayAll", "holidayOne", "on", "slotOff", "time"]);
      for (const v of Object.values(tpl)) {
        expect(v).not.toMatch(/\{(child|flat|phone|tower)\}/);
        expect(v).toContain("{page}");
      }
    });
  }
});
