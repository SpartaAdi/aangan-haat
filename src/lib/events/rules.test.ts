import { describe, expect, it } from "vitest";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { canAskClubhouse, certificatePath, ENTRY_CONSENT_VERSION, ENTRY_PROBLEMS, EVENT_PATH, eventPath, eventWhen, kindWord, messagesFor, oneOf, RESULTS, RSVP_PROBLEMS, SAVE_PROBLEMS } from "./rules";
import { certificateLines } from "./certificate-draw";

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
  it("@critical the notice says exactly what the host sees, and only a competition's own form asks for a child's first name", () => {
    expect(en.event.notice).toBe("The host will see your first name, tower, number of people and mobile number.");
    const all = (o: unknown): string[] => (typeof o === "string" ? [o] : o && typeof o === "object" ? Object.values(o).flatMap(all) : []);
    const { entry, ...event } = en.event; // S13d2: "Enter your child", behind its own box (child-4)
    for (const s of [...all(event), ...all(en.events)]) expect(s, s).not.toMatch(/child's (first )?name(?! here by)/i);
    for (const s of [...all(entry), ...all(event), ...all(en.events)]) expect(s, s).not.toMatch(/verified|certified|trusted|\bsafe\b/i);
    expect(all(entry).join(" ")).not.toMatch(/surname|school|\bage\b|flat/i);
  });
});

describe("competitions (S13d2)", () => {
  it("@critical child-4 is exactly the sentence agreed, in both languages, and its own version", () => {
    expect(ENTRY_CONSENT_VERSION).toBe("child-4");
    expect(en.event.entry.box).toBe(
      "I'm this child's parent or guardian. I agree that {host} can see my child's first name for this competition, and record on Aangan that my child took part or came 1st, 2nd or 3rd. In the app, only {host} and I see this. I can take it back any time, and then it is deleted.",
    );
    expect(hi.event.entry.box).toBe(
      "मैं इस बच्चे का/की माता-पिता या अभिभावक हूँ। मैं सहमत हूँ कि {host} इस कॉम्पिटिशन के लिए मेरे बच्चे का पहला नाम देख सकते हैं, और Aangan पर लिख सकते हैं कि मेरे बच्चे ने हिस्सा लिया या पहला, दूसरा या तीसरा स्थान पाया। ऐप में यह सिर्फ़ मुझे और {host} को दिखेगा। मैं कभी भी इसे वापस ले सकता/सकती हूँ, तब यह डिलीट हो जाएगा।",
    );
  });
  it("every refusal and every result has its words, in both languages", () => {
    for (const m of [en, hi]) {
      expect(Object.keys(m.event.entry.problem).sort()).toEqual([...ENTRY_PROBLEMS].sort());
      expect(Object.keys(m.event.entry.result).sort()).toEqual([...RESULTS].sort());
      for (const r of RESULTS) expect(m.certificate[r]).toBeTruthy();
    }
  });
  it("@critical the certificate never sounds as if Aangan judged or checked it, and the families' message never says the place", () => {
    const words = Object.values(en.certificate).join(" ");
    expect(words).not.toMatch(/verified|certified|official|approved|authentic|winner|award|aangan|signature|seal/i);
    expect(en.events.res.ready).toBe("{child}'s certificate for {event} is ready: {link}");
    expect(hi.events.res.ready).not.toMatch(/पहला|दूसरा|तीसरा|स्थान/);
  });
  it("reads well in both languages: English says the result first, Hindi the event", () => {
    expect(certificateLines({ lang: "en", result: "", event: "" })).toEqual(["result", "event"]);
    expect(certificateLines({ lang: "hi", result: "", event: "" })).toEqual(["event", "result"]);
  });
  it("is called a competition only when the database says so; the certificate isn't an event's address", () => {
    expect([kindWord({ kind: "event" }), kindWord({ kind: "event", competition: true })]).toEqual(["event", "competition"]);
    expect(EVENT_PATH.test(certificatePath(id))).toBe(false);
  });
  it("asking for the clubhouse is for an open class or event page", () => {
    expect(canAskClubhouse([{ type: "class" }])).toBe(true);
    expect(canAskClubhouse([{ type: "food" }, { type: "event", closed_at: null }])).toBe(true);
    expect(canAskClubhouse([{ type: "food" }, { type: "class", closed_at: "2026-12-01" }])).toBe(false);
  });
});
