import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import { WAITLIST_CONSENT_VERSION } from "../waitlist/rules";
import { CLASS_CONSENT_VERSION, TRIAL_CONSENT_VERSION } from "./child-versions";

const mark = (...s: string[]) => createHash("sha256").update(s.join("\n")).digest("hex").slice(0, 16);
const e = en.consentChild;
const h = hi.consentChild;

/** A saved yes must always lead back to the exact words. Changed words → a NEW version, never a new mark on an old one. */
describe("child consent sentences and their versions", () => {
  it.each([
    ["trial box", TRIAL_CONSENT_VERSION, "child-1", mark(e.box, h.box), "4986921f30e4c109"],
    ["waitlist box", WAITLIST_CONSENT_VERSION, "child-2", mark(e.boxWaitlist, h.boxWaitlist), "350c5f44694213fe"],
    ["class box", CLASS_CONSENT_VERSION, "child-5", mark(e.boxClass, e.boxClassNoName, h.boxClass, h.boxClassNoName), "3d2a6630e3f5dae9"],
  ])("%s: the words belong to its version", (_box, version, want, got, words) => {
    expect(version).toBe(want);
    expect(got).toBe(words);
  });
  it("the class box says when attendance goes, in both languages, and names the age group", () => {
    for (const s of [e.boxClass, e.boxClassNoName]) expect(s).toMatch(/age group.*Attendance is deleted 90 days after (\{child\}|my child) leaves the class\./);
    for (const s of [h.boxClass, h.boxClassNoName]) expect(s).toMatch(/उम्र का ग्रुप.*क्लास छोड़ने के 90 दिन बाद अटेंडेंस हटा दी जाएगी।/);
  });
});
