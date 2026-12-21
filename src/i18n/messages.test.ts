import { describe, expect, it } from "vitest";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import baseline from "@messages/en.baseline.json";

type Tree = { [k: string]: string | Tree };

function flatten(obj: Tree, prefix = ""): Record<string, string> {
  return Object.entries(obj).reduce<Record<string, string>>((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") acc[key] = v;
    else Object.assign(acc, flatten(v, key));
    return acc;
  }, {});
}

const EN = flatten(en);
const HI = flatten(hi);
// S12b: argument names only. A select/plural option body such as `service {Service}` is text, not an argument
// (the old regex read it as one, so a correct Hindi option body failed).
function placeholders(s: string): string[] {
  const names: string[] = [];
  let i = 0;
  const message = (): void => {
    while (i < s.length && s[i] !== "}") {
      if (s[i] === "{") argument();
      else i++;
    }
  };
  const argument = (): void => {
    i++; // {
    const start = i;
    while (i < s.length && s[i] !== "," && s[i] !== "}") i++;
    names.push(s.slice(start, i).trim());
    if (s[i] === "}") return void i++;
    i++; // ,
    const typeStart = i;
    while (i < s.length && s[i] !== "," && s[i] !== "}") i++;
    const type = s.slice(typeStart, i).trim();
    if (s[i] === "}") return void i++;
    i++; // ,
    if (!["plural", "select", "selectordinal"].includes(type)) {
      while (i < s.length && s[i] !== "}") i++;
      return void i++;
    }
    for (;;) {
      while (i < s.length && /\s/.test(s[i] ?? "")) i++;
      if (i >= s.length || s[i] === "}") return void i++;
      while (i < s.length && s[i] !== "{") i++; // option key (one, other, =0, offset:1 …)
      i++; // {
      message();
      i++; // }
    }
  };
  message();
  return names.sort();
}

describe("messages/en.json and messages/hi.json", () => {
  it("have exactly the same keys", () => {
    expect(Object.keys(HI).sort()).toEqual(Object.keys(EN).sort());
  });

  it("use the same placeholders in every string", () => {
    for (const key of Object.keys(EN)) {
      expect(placeholders(HI[key] ?? ""), key).toEqual(placeholders(EN[key] ?? ""));
    }
  });

  // S6b: scripted edits must never overwrite an existing key (S5 lesson). Every English text is recorded in
  // messages/en.baseline.json by scripts/i18n-add.mjs; a changed text fails here. Deliberate rewording: re-run
  // `node scripts/i18n-add.mjs --baseline` and say so in the commit.
  it("never change an existing English text unexpectedly", () => {
    const base = baseline as Record<string, string>;
    for (const [key, text] of Object.entries(base)) expect(EN[key], key).toBe(text);
  });

  it("have no empty strings", () => {
    for (const [key, value] of Object.entries({ ...EN, ...HI })) expect(value.trim(), key).not.toBe("");
  });

  it("Hindi UI strings are written in Devanagari (Hinglish allowed)", () => {
    const latinOnly = Object.entries(HI).filter(
      ([key, v]) => !key.startsWith("lang.") && !/[ऀ-ॿ]/.test(v) && /[a-z]{4,}/i.test(v.replace(/\{[^}]+\}/g, "")),
    );
    // A few product words stay in English by design (Services, Events, Free, Filters…).
    expect(latinOnly.length).toBeLessThan(Object.keys(HI).length * 0.15);
  });

  // S10e Part C5: the S10c leftovers read in Hindi (Devanagari). Brand words (WhatsApp, UPI, FSSAI…) stay as they are;
  // consent and legal texts are versioned documents and are not touched here.
  it("S10c leftovers: category names, Sign in, Free, Saved, Make-up, Cover, Live, Clubhouse are in Devanagari", () => {
    const leftovers = /(?<!-)\b(sign in|free|saved|make-up|cover|live|clubhouse)\b/i; // not "Smoke-free"
    const keys = Object.keys(HI).filter((k) => !/^(consent|legalDoc|concierge|devui|admin)\./.test(k));
    for (const k of keys) expect((HI[k] ?? "").replace(/\{[^}]*\}/g, ""), k).not.toMatch(leftovers);
    for (const k of Object.keys(HI).filter((k) => k.startsWith("categories.") || k.startsWith("hostCategories.")))
      expect(HI[k], k).toMatch(/[ऀ-ॿ]/);
  });

  it("never mention paywalls, upgrades or 'free for now' (CLAUDE.md rule 2)", () => {
    const banned = /upgrade|premium|free for now|subscription|trial ends|pro plan/i;
    for (const [key, v] of Object.entries({ ...EN, ...HI })) expect(v, key).not.toMatch(banned);
  });
});
