import { describe, expect, it } from "vitest";
import { CHILD_CONSENT_VERSION, childNameOk, slotShort, soonest, trialNoteOk, trialsBetween, bandText, type HostTrial } from "./rules";

describe("trial rules", () => {
  it("consent wording version is child-1 (the database accepts only known versions)", () => {
    expect(CHILD_CONSENT_VERSION).toBe("child-1");
  });
  it("words a slot as weekday + time", () => {
    // 17 Dec 2026 is a Thursday.
    expect(slotShort({ date: "2026-12-17", start: "16:30" }, "en")).toBe("Thu 4:30 PM");
    expect(slotShort({ date: "2026-12-17", start: "09:05" }, "hi")).toMatch(/9:05 AM$/);
  });
  it("picks the soonest slot across batches", () => {
    const s = soonest([
      { id: "a", name: "A", age_band: "5-7", slots: [{ date: "2026-12-18", start: "10:00", end: "11:00" }] },
      { id: "b", name: "B", age_band: "5-7", slots: [{ date: "2026-12-17", start: "18:00", end: "19:00" }, { date: "2026-12-19", start: "08:00", end: "09:00" }] },
    ]);
    expect(s).toEqual({ date: "2026-12-17", start: "18:00", end: "19:00", batch: "b" });
    expect(soonest([])).toBeNull();
  });
  it("checks a child's first name like the database", () => {
    expect(childNameOk(" Riya ")).toBe(true);
    expect(childNameOk("")).toBe(false);
    expect(childNameOk("Riya 2")).toBe(false);
    expect(childNameOk("x".repeat(31))).toBe(false);
  });
  it("refuses a phone number or a flat in the note", () => {
    expect(trialNoteOk("Comfortable clothes")).toBe(true);
    expect(trialNoteOk("")).toBe(true);
    expect(trialNoteOk("Call 98765 43210")).toBe(false); // 5 digits together, as the database checks
    expect(trialNoteOk("Call 9876543210")).toBe(false);
    expect(trialNoteOk("Come to B2-102")).toBe(false);
    expect(trialNoteOk("x".repeat(141))).toBe(false);
  });
  it("shows age bands with an en dash", () => {
    expect(bandText("5-7")).toBe("5–7");
  });
});

describe("S13g1 · how many people have a free trial in what she just changed", () => {
  const r = (batch_id: string, date: string, off: boolean, state: HostTrial["state"] = "accepted") => ({ batch_id, date, off, state }) as HostTrial;
  const rows = [r("a", "2026-12-28", true), r("a", "2026-12-29", false), r("b", "2026-12-28", true), r("a", "2026-12-28", true, "requested")];
  it("accepted trials only, in that class, on those days, on or off as asked", () => {
    expect(trialsBetween(rows, "a", "2026-12-28", "2026-12-28", true)).toBe(1);
    expect(trialsBetween(rows, "a", "2026-12-28", "2026-12-28", false)).toBe(0);
    expect(trialsBetween(rows, "a", "2026-12-29", "2026-12-29", false)).toBe(1);
    expect(trialsBetween(rows, null, "2026-12-27", "2026-12-31", true)).toBe(2);
    expect(trialsBetween(rows, null, "2026-12-29", "2026-12-31", true)).toBe(0);
  });
});
