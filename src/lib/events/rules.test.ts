import { describe, expect, it } from "vitest";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { EVENT_PATH, eventPath, eventWhen, messagesFor, oneOf, RSVP_PROBLEMS, SAVE_PROBLEMS } from "./rules";

const id = "0b0e7a52-6d1b-4a57-9d43-3f3a1a6f2b11";

describe("events (S13d1)", () => {
  it("says when in words, never a raw date", () => {
    expect(eventWhen({ start_date: "2027-01-09", end_date: "2027-01-09", start: "16:00", end: "18:00" }, "en")).toBe("Sat, 9 Jan · 4–6 PM");
    expect(eventWhen({ start_date: "2027-01-11", end_date: "2027-01-15", start: "10:00", end: "13:00" }, "en")).toBe("11–15 Jan · 10 AM–1 PM");
  });
  it("only an event's own address is accepted as the way back after adding a mobile", () => {
    expect(EVENT_PATH.test(eventPath(id))).toBe(true);
    for (const bad of [`${eventPath(id)}?x=1`, "/event/1", `//evil.example${eventPath(id)}`, `${eventPath(id)}/edit`]) expect(EVENT_PATH.test(bad)).toBe(false);
  });
  it("a cancelled event has only the cancel message; one that is over has none", () => {
    expect(messagesFor({ status: "on", over: false })).toEqual(["reminder", "change"]);
    expect(messagesFor({ status: "cancelled", over: false })).toEqual(["cancel"]);
    expect(messagesFor({ status: "on", over: true })).toEqual([]);
  });
  it("every refusal the database can give has its words, in both languages", () => {
    for (const m of [en, hi]) {
      expect(Object.keys(m.events.problem).sort()).toEqual([...SAVE_PROBLEMS].sort());
      expect(Object.keys(m.event.problem).sort()).toEqual([...RSVP_PROBLEMS].sort());
    }
    expect(oneOf(RSVP_PROBLEMS, "constructor")).toBeNull();
  });
  it("@critical the notice says exactly what the host sees, and no event line asks for a child's name", () => {
    expect(en.event.notice).toBe("The host will see your first name, tower, number of people and mobile number.");
    const all = (o: unknown): string[] => (typeof o === "string" ? [o] : o && typeof o === "object" ? Object.values(o).flatMap(all) : []);
    for (const s of [...all(en.event), ...all(en.events)]) expect(s, s).not.toMatch(/child's (first )?name|verified|certified|trusted|\bsafe\b/i);
  });
});
