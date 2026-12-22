import { describe, expect, it } from "vitest";
import { byGroup, canMessage, isFamilyTag, offerText, type Family } from "./rules";

const f = (over: Partial<Family>): Family => ({ kind: "student", id: "x", group: "class", parent: null, phone: "9876543210", left: null, children: [], tags: [], own: false, wrong: false, ...over });

describe("families list (S13b run 2)", () => {
  it("groups in a fixed order, and leaves out an empty one", () => {
    const g = byGroup([f({ id: "1", group: "left" }), f({ id: "2" }), f({ id: "3", group: "asked" }), f({ id: "4" })]);
    expect(g.map((x) => [x.group, x.families.map((y) => y.id)])).toEqual([["asked", ["3"]], ["class", ["2", "4"]], ["left", ["1"]]]);
    expect(byGroup([])).toEqual([]);
  });
  it("Message: only with a number, never for her own child, a wrong number, or a family that left and asked not to be messaged", () => {
    expect(canMessage(f({}))).toBe(true);
    expect(canMessage(f({ phone: null }))).toBe(false);
    expect(canMessage(f({ own: true }))).toBe(false);
    expect(canMessage(f({ wrong: true }))).toBe(false);
    expect(canMessage(f({ tags: ["no_messages"] }))).toBe(true); // about the class itself
    expect(canMessage(f({ group: "left", tags: ["no_messages"] }))).toBe(false);
    expect(canMessage(f({ group: "left", tags: ["call_back"] }))).toBe(true);
  });
  it("only the four tags", () => {
    expect(isFamilyTag("no_messages")).toBe(true);
    expect(isFamilyTag("late payer")).toBe(false);
  });
});

describe("offer text", () => {
  it("message, discount, the stop line and her name; an empty line is left out", () => {
    expect(offerText({ text: " Come back! ", discount: " 10% off ", stop: "Just tell me.", me: "Priya" })).toBe("Come back!\n10% off\nJust tell me.\n— Priya");
    expect(offerText({ text: "Come back!", discount: "  ", stop: "Just tell me.", me: "Priya" })).toBe("Come back!\nJust tell me.\n— Priya");
  });
});
