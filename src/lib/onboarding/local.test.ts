import { describe, expect, it } from "vitest";
import { isDraftComplete, parseHostDraft, parseResident } from "./local";

describe("answers kept on the phone are validated before use", () => {
  it("resident: keeps only known towers, interests and age bands", () => {
    expect(parseResident({ tower: "B2", interests: ["food", "learn", "hack"], ages: ["5-7", "99"], noKids: false })).toEqual({
      tower: "B2",
      interests: ["food", "learn"],
      ages: ["5-7"],
      noKids: false,
    });
    expect(parseResident({ tower: "C9" }).tower).toBeNull();
    expect(parseResident({ ages: ["5-7"], noKids: true }).ages).toEqual([]);
    expect(parseResident(null)).toEqual({ tower: null, interests: [], ages: [], noKids: false });
  });
  it("host draft: rejects bad ids and categories that don't match the type", () => {
    const id = "6f1c2b6e-1d7a-4d8e-9a54-5b1f4c0b8f11";
    expect(parseHostDraft({ id: "x" })).toBeNull();
    const d = parseHostDraft({ id, type: "class", category: "tiffin", name: "A", location: "tower", tower: "B2", audience: ["everyone", "5-7"] })!;
    expect(d.category).toBeNull();
    expect(d.audience).toEqual(["everyone"]);
    expect(isDraftComplete(d)).toBe(false);
    const ok = parseHostDraft({ id, type: "class", category: "dance", name: "Dance class", location: "tower", tower: "B2", audience: ["5-7"] });
    expect(isDraftComplete(ok)).toBe(true);
    expect(isDraftComplete(parseHostDraft({ id, type: "class", category: "other", categoryOther: " ", name: "X", location: "clubhouse" }))).toBe(false);
  });
});
