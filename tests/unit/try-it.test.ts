import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// R5b: Aditya pressed "Try it · fresh start" on 31 Dec 2026. It worked, but its one message ("Ready …" or "NOBODY HAS
// SIGNED IN YET …") stayed silent, because the line that hides fifty table names hid everything after it too.
it("the neighbour test's fresh start says how it went", () => {
  const sql = readFileSync("supabase/try-it.sql", "utf8");
  const levels = [...sql.matchAll(/^set (?:local )?client_min_messages = (\w+);/gm)];
  expect(levels.at(-1)?.[1]).toBe("notice");
  for (const say of ["raise notice 'NOBODY HAS SIGNED IN YET", "raise notice 'Ready."]) expect(sql.indexOf(say), say).toBeGreaterThan(levels.at(-1)!.index);
  // GitHub shows a NOTICE as a line on the run's page.
  expect(readFileSync(".github/workflows/try-it.yml", "utf8")).toContain("NOTICE: */::notice::");
});
