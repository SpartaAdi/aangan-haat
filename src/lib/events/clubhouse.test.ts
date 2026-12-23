import { describe, expect, it } from "vitest";
import { clubhouseLines, joinLines, swapLines, type ClubhouseAsk, type ClubhouseWords } from "./clubhouse";

const EN: ClubhouseWords = { hello: "Hello!", what: "For: {what}", date: "Date: {date}", time: "Time: {time}", people: "People: about {people}", support: "", days: "", flat: "Flat: ___", thanks: "Thank you!" };
const HI: ClubhouseWords = { ...EN, hello: "नमस्ते!", what: "किसलिए: {what}", date: "तारीख़: {date}", time: "समय: {time}", people: "लोग: लगभग {people}", flat: "फ़्लैट: ___", thanks: "धन्यवाद!" };
const EMPTY: ClubhouseAsk = { what: "", date: "", from: "", until: "", people: "", camp: false };
const FULL: ClubhouseAsk = { what: "Annual day", date: "2027-01-09", from: "16:00", until: "18:30", people: "60", camp: false };

describe("clubhouse message", () => {
  it("leaves a blank for everything she hasn't answered, her flat always", () => {
    expect(joinLines(clubhouseLines(EMPTY, EN, "Meera", "en"))).toBe("Hello!\nFor: ___\nDate: ___\nTime: ___\nPeople: about ___\nFlat: ___\nThank you!\nMeera");
    expect(joinLines(clubhouseLines(FULL, EN, "Meera", "en"))).toBe("Hello!\nFor: Annual day\nDate: Sat, 9 Jan\nTime: 4–6:30 PM\nPeople: about 60\nFlat: ___\nThank you!\nMeera");
  });
  it("a camp shows its days, and one time alone stays a blank", () => {
    const lines = clubhouseLines({ ...FULL, camp: true, until: "" }, { ...EN, days: "9–12 Jan" }, "Meera", "en");
    expect(lines[2]).toBe("Date: 9–12 Jan");
    expect(lines[3]).toBe("Time: ___");
    // She picked another date: that day, not the camp's days.
    expect(clubhouseLines(FULL, { ...EN, days: "9–12 Jan" }, "Meera", "en")[2]).toBe("Date: Sat, 9 Jan");
  });
  it("real counts are one line, and no line at all without them", () => {
    expect(joinLines(clubhouseLines(FULL, { ...EN, support: "4 people have said they're coming, 2 are interested." }, "Meera", "en"))).toContain("60\n4 people have said they're coming, 2 are interested.\nFlat");
  });
  it("keeps what she changed: only the line of the changed answer moves", () => {
    const before = clubhouseLines(FULL, EN, "Meera", "en");
    const mine = joinLines(before).replace("Flat: ___", "Flat: my own").concat("\nPS: we need chairs");
    const after = clubhouseLines({ ...FULL, people: "80" }, EN, "Meera", "en");
    expect(swapLines(mine, before, after)).toBe(mine.replace("about 60", "about 80"));
    const hindi = swapLines(mine, before, clubhouseLines(FULL, HI, "Meera", "hi"));
    expect(hindi).toContain("Flat: my own");
    expect(hindi).toContain("PS: we need chairs");
    expect(hindi).toContain("लोग: लगभग 60");
  });
  it("text with $ or braces goes in exactly as typed", () => {
    expect(clubhouseLines({ ...FULL, what: "$& {date}" }, EN, "Meera", "en")[1]).toBe("For: $& {date}");
  });
});
