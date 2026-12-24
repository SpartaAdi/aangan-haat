import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORIES } from "@/lib/onboarding/catalog";
import { CONTENT_KINDS, CONTENT_RULES, contentNorm, contentProblem } from "./content";
import en from "@messages/en.json";
import hi from "@messages/hi.json";

const dir = join(process.cwd(), "supabase/migrations");
const newest = (needle: string) =>
  readdirSync(dir)
    .sort()
    .map((f) => readFileSync(join(dir, f), "utf8"))
    .filter((s) => s.includes(needle))
    .at(-1)!;

describe("page content rules (one list)", () => {
  it("are the same in the app and the database, letter for letter", () => {
    const sql = newest("function private.content_rule(p text)");
    for (const [name, pattern] of Object.entries(CONTENT_RULES)) expect(sql, name).toContain(`    when '${name}' then '${pattern}'\n`);
    expect(sql.match(/^ {4}when '/gm)).toHaveLength(Object.keys(CONTENT_RULES).length);
  });
  it("can be written out for a migration", () => {
    const out = execFileSync("node", ["--no-warnings", "scripts/content-rules-sql.mjs"], { encoding: "utf8" });
    expect(out).toContain(CONTENT_RULES.meat_ok);
  });
  it("name the food categories the database keeps on food pages", () => {
    const sql = newest("function private.category_problem(");
    const list = sql.slice(sql.indexOf("p_category in (") + 15).split(")")[0]!;
    expect(list.split(",").map((s) => s.trim().replaceAll("'", ""))).toEqual([...CATEGORIES.food]);
  });
  // The same rows the database test runs (supabase/tests/database/saudit2a_page_content.test.sql).
  const test = readFileSync(join(process.cwd(), "supabase/tests/database/saudit2a_page_content.test.sql"), "utf8");
  const rows = [...test.slice(test.indexOf("-- WORDS"), test.indexOf("-- END")).matchAll(/^ {2}\('(\w+)', '(.+)', (null|'\w+'), (null|'.+')\),?$/gm)];
  it("has the list of examples", () => expect(rows.length).toBeGreaterThan(95));
  it.each(rows.map((r) => [r[1]!, r[2]!.replaceAll("''", "'"), r[3]!, r[4]!]))("%s: %s → %s", (type, text, kind, word) => {
    const p = contentProblem(type, text);
    if (kind === "null") return expect(p).toBeNull();
    expect(p?.kind).toBe(kind.slice(1, -1));
    if (word !== "null") expect(p?.word).toBe(word.slice(1, -1));
  });
  it("looks at every text it is given, and nothing is fine", () => {
    expect(contentProblem("class", "Asha Art", null, undefined, "", "Order now")?.kind).toBe("class_food");
    expect(contentProblem("class")).toBeNull();
    expect(contentNorm("  B2\u200B\u2013\n102 ")).toBe("B2- 102");
  });
  it("has a sentence with the word for each kind, in both languages", () => {
    for (const k of CONTENT_KINDS) {
      expect(en.content[k], k).toContain("{word}");
      expect(hi.content[k], k).toContain("{word}");
    }
  });
});
