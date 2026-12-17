import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import { posterPrompts } from "./prompts";

const w = (messages: typeof en, locale: "en" | "hi") => {
  const t = createTranslator({ locale, messages, namespace: "prompts" });
  return { t: (k: string, v?: Record<string, string>) => t(k as never, v as never) };
};
const facts = { name: "Asha Chess", category: "Chess", place: "Tower B2", when: "Mon, Wed · 5–6 PM", price: "₹1,200" };

describe("S13a · poster prompts", () => {
  it("fills name, type, tower, when and price into all three", () => {
    const p = posterPrompts(facts, w(en, "en"));
    for (const text of Object.values(p)) {
      expect(text).toContain("Asha Chess");
      expect(text).toContain("Tower B2");
      expect(text).toContain("Mon, Wed · 5–6 PM");
      expect(text).toContain("₹1,200");
    }
  });
  it("never a flat number: a flat-shaped When line or name is dropped (en + hi)", () => {
    for (const words of [w(en, "en"), w(hi as unknown as typeof en, "hi")]) {
      const p = posterPrompts({ ...facts, name: "Asha Chess B2-102", when: "At B2-102, evenings" }, words);
      for (const text of Object.values(p)) {
        expect(text).not.toMatch(/\b[AB]\d{1,2}-\d{2,4}\b/);
        expect(text).not.toContain("evenings");
      }
    }
  });
  it("a phone number in the When line is dropped", () => {
    expect(posterPrompts({ ...facts, when: "Call 98110 12345" }, w(en, "en")).poster).not.toContain("98110");
  });
  it("no price or when → those parts are left out, not invented", () => {
    const p = posterPrompts({ ...facts, when: null, price: null }, w(en, "en"));
    expect(p.status).not.toContain("When:");
    expect(p.status).not.toContain("Price:");
  });
});
