import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AUDIT_ACTIONS } from "./audit-actions";

const DIR = join(process.cwd(), "supabase/migrations");
const sql = readdirSync(DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(DIR, f), "utf8"))
  .join("\n")
  .replace(/\s+/g, " ");

/** Action literals inside private.audit*(…) calls and direct inserts into audit_log. */
function writtenActions(): Set<string> {
  const found = new Set<string>();
  const calls = [...sql.matchAll(/private\.audit(?:_user|_count)?\s*\(([^;]{0,240})/g), ...sql.matchAll(/insert into public\.audit_log([^;]{0,320})/g)];
  for (const [, body] of calls) for (const [, a] of body!.matchAll(/'([a-z_]+\.[a-z_]+)'/g)) found.add(a!);
  return found;
}

describe("S10c Part H · /admin/audit lists every action the database writes", () => {
  it("every action literal in a migration is in the filter list", () => {
    const missing = [...writtenActions()].filter((a) => !(AUDIT_ACTIONS as readonly string[]).includes(a));
    expect(missing, `add these to src/lib/admin/audit-actions.ts: ${missing.join(", ")}`).toEqual([]);
  });

  it("the built ones ('verification.' || decision, 'grievance.' || status) are covered", () => {
    expect(sql).toContain("'verification.' || p_decision");
    expect(sql).toContain("'grievance.' || p_status");
    for (const a of ["verification.approved", "verification.rejected", "grievance.acknowledged", "grievance.resolved", "mfa.enrolled"]) expect(AUDIT_ACTIONS).toContain(a);
    // Any other built action would slip past the literal check: fail so it's added here and to the list.
    const built = [...sql.matchAll(/'([a-z_]+)\.' \|\|/g)].map((m) => m[1]);
    expect([...new Set(built)].sort()).toEqual(["fssai", "grievance", "verification"]);
    for (const a of ["fssai.checked", "fssai.rejected"]) expect(AUDIT_ACTIONS).toContain(a);
  });

  it("the S10c actions are there", () => {
    for (const a of ["page.location_fixed", "demand.deleted", "fees.exported", "notice.sent", "photo.approved"]) expect(AUDIT_ACTIONS).toContain(a);
  });
});
