import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SYNONYMS, type DemandTerm } from "@/lib/discovery/synonyms";
import { BUSINESS_TYPES, CATEGORIES } from "@/lib/onboarding/catalog";
import en from "@messages/en.json";
import { IDEA_CHOICES, NEEDED, neededFields, parseChoice } from "./admin";

const sql = readFileSync(path.join(process.cwd(), "supabase", "migrations", "20270110100000_s13g2_admin.sql"), "utf8");
const known = readFileSync(path.join(process.cwd(), "supabase", "migrations", "20261218100000_s9_discovery.sql"), "utf8");

describe("S13g2 · ideas an admin adds: the database and the app keep the same lists", () => {
  it("categories per type = the host catalogue plus Other", () => {
    for (const type of BUSINESS_TYPES) {
      const line = sql.match(new RegExp(`when '${type}' then array\\[([^\\]]+)\\]`))![1]!;
      expect(line.replace(/'/g, "").split(","), type).toEqual([...CATEGORIES[type], "other"]);
    }
  });

  const rows = [...sql.matchAll(/^ {4}\('([a-z_]+)', '([a-z]+)', '([a-z_0-9]+)', '([^']+)'\)/gm)].map(([, term, type, category, title]) => ({ term: term!, type: type!, category: category!, title: title! }));
  it("the fixed words: all 32, with our own label as the title", () => {
    const terms = known.slice(known.indexOf("private.demand_known_terms()"));
    const list = [...terms.slice(0, terms.indexOf("$$;")).matchAll(/'([a-z_]+)'/g)].map((m) => m[1]!);
    expect(rows.map((r) => r.term).sort()).toEqual([...new Set(list)].sort());
    expect(rows).toHaveLength(32);
    const labels = en.discover.terms as Record<string, string>;
    for (const r of rows) expect(r.title, r.term).toBe(labels[r.term]);
  });
  it("each fixed word gets the category search gives it; swimming and sports have none, so Class and Other", () => {
    for (const r of rows) {
      const found: readonly string[] = SYNONYMS[r.term as DemandTerm].categories;
      expect([r.term, r.type === "class" || r.category !== "other", r.category]).toEqual([r.term, true, found[0] ?? "other"]);
    }
    expect(rows.filter((r) => r.category === "other").map((r) => r.term).sort()).toEqual(["sports", "swimming"]);
  });
  it("what must be written before publishing", () => {
    expect(sql).toContain(`array['${NEEDED.kit.join("','")}'] else array['${NEEDED.idea.join("','")}'] end`);
  });
});

describe("S13g2 · the one menu", () => {
  it("takes only a listed choice; a kit is always an event", () => {
    expect(parseChoice("idea:class:dance")).toEqual({ kind: "idea", type: "class", category: "dance" });
    expect(parseChoice("kit:event:other")).toEqual({ kind: "kit", type: "event", category: "other" });
    for (const bad of ["", "kit:class:dance", "idea:class:tiffin", "idea:class", "idea:class:", "x:y:z"]) expect(parseChoice(bad), bad).toBeNull();
    expect(IDEA_CHOICES.filter((c) => c.kind === "kit")).toHaveLength(1);
  });
  it("shows known field names only, whatever the address says", () => {
    expect(neededFields("what,start")).toEqual(["what", "start"]);
    expect(neededFields("what,<b>,group")).toEqual(["what"]);
    expect(neededFields(undefined)).toEqual([]);
  });
});
