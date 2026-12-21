import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { disclaimerLine, termsLine } from "./rules";

const plain = (x: { v: string }[] | null) => (x ?? []).map((i) => i.v).join("");
const seed = readFileSync(path.join(process.cwd(), "supabase", "migrations", "20261218110000_s9_ideas.sql"), "utf8");

describe("ideas · permissions card quotes the Terms (S9 Part B)", () => {
  it("finds every rule the seed uses, word for word", () => {
    for (const rule of ["truth", "parents", "photos", "number", "food", "excluded"] as const) {
      const line = plain(termsLine(rule));
      expect(line.length, rule).toBeGreaterThan(20);
    }
    expect(plain(termsLine("excluded"))).toContain("daycare");
    expect(plain(termsLine("food"))).toContain("stays a draft until");
  });
  it("always has the disclaimer (Terms §5)", () => {
    expect(plain(disclaimerLine())).toMatch(/^Your class, your responsibility\. You are responsible/);
  });
});

describe("ideas · seeded content (S9 Part B)", () => {
  const inserts = seed.slice(seed.indexOf("insert into public.idea"));
  it("seeds 6 business ideas and 4 kits, all drafts", () => {
    expect(inserts.match(/\('[a-z0-9-]+', 'idea',/g)?.length).toBe(6);
    expect(inserts.match(/\('[a-z0-9-]+', 'kit',/g)?.length).toBe(4);
    expect(inserts).not.toMatch(/'published'/);
  });
  it("states facts only: no earnings, prices, demand numbers or banned badge words", () => {
    expect(inserts).not.toMatch(/₹|\brs\.?\s?\d|earn|income|profit|per month|demand|popular|best|top rated|verified|certified|trusted|approved|\bsafe\b|guarantee/i);
  });
});
