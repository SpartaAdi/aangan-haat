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
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]).sort();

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

  it("never mention paywalls, upgrades or 'free for now' (CLAUDE.md rule 2)", () => {
    const banned = /upgrade|premium|free for now|subscription|trial ends|pro plan/i;
    for (const [key, v] of Object.entries({ ...EN, ...HI })) expect(v, key).not.toMatch(banned);
  });
});
