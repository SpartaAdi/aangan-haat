import { beforeEach, describe, expect, it } from "vitest";
import { HOST_KEY, RESIDENT_KEY, afterSignInStep, isDraftComplete, loadResident, newHostDraft, parseHostDraft, parseResident } from "./local";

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

describe("R3a · one person's answers never reach the next account on the same phone", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(RESIDENT_KEY, JSON.stringify({ tower: "A5", interests: ["food"], ages: [], noKids: false }));
    window.localStorage.setItem(HOST_KEY, "{}");
  });
  it("they stay while sign-in still asks something, and go with its last step", () => {
    for (const to of [undefined, "/signin/name", "/signin/mobile", "/signin/finish"]) afterSignInStep(to);
    expect(loadResident().tower).toBe("A5");
    afterSignInStep("/saved?add=abc");
    expect(window.localStorage.getItem(RESIDENT_KEY)).toBeNull();
    expect(window.localStorage.getItem(HOST_KEY), "a host's draft goes only when it landed in the account").toBe("{}");
    afterSignInStep("/host");
    expect(window.localStorage.getItem(HOST_KEY)).toBeNull();
  });
  it("a host's new draft starts with the phone's tower, else with the account's", () => {
    expect(newHostDraft("B2").tower).toBe("A5");
    window.localStorage.clear();
    expect(newHostDraft("B2").tower).toBe("B2");
    expect(newHostDraft().tower).toBeNull();
  });
});
