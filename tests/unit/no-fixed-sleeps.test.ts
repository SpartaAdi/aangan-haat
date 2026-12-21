import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * S-TEST guard: no new fixed sleep in the phone tests. A `waitForTimeout(` in tests/e2e must have an `// allowed:`
 * comment (with the reason) on its own line or the line above. Today there are two: the server's 6 s alert delay
 * (helpers.ts pushWindowPassed) and Supabase's 30 s SMS resend rule (phone-signin). Wait for the real event instead:
 * settled(), untilLive(), animationsDone(), watchRequests(), expect.poll, page.clock.
 */
export function unmarkedSleeps(files: Record<string, string>): string[] {
  const found: string[] = [];
  for (const [name, text] of Object.entries(files)) {
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      if (!/\bwaitForTimeout\s*\(/.test(line) || /^\s*(\/\/|\*)/.test(line)) return;
      const marked = /\/\/ allowed:/.test(line) || /\/\/ allowed:/.test(lines[i - 1] ?? "");
      if (!marked) found.push(`${name}:${i + 1}`);
    });
  }
  return found;
}

const DIR = join(process.cwd(), "tests/e2e");
const e2eFiles = () =>
  Object.fromEntries(
    readdirSync(DIR)
      .filter((f) => f.endsWith(".ts"))
      .map((f) => [f, readFileSync(join(DIR, f), "utf8")]),
  );

describe("no fixed sleeps in tests/e2e", () => {
  it("every waitForTimeout carries an // allowed: reason", () => {
    expect(unmarkedSleeps(e2eFiles())).toEqual([]);
  });
  it("at most 2 marked ones (S-TEST)", () => {
    const all = Object.values(e2eFiles()).join("\n").match(/\.waitForTimeout\s*\(/g) ?? [];
    expect(all.length).toBeLessThanOrEqual(2);
  });
  it("the guard itself catches an unmarked one and accepts a marked one", () => {
    expect(unmarkedSleeps({ "a.ts": "await page.waitForTimeout(500);" })).toEqual(["a.ts:1"]);
    expect(unmarkedSleeps({ "b.ts": "// allowed: server rule\nawait page.waitForTimeout(500);" })).toEqual([]);
    expect(unmarkedSleeps({ "c.ts": "await page.waitForTimeout(500); // allowed: server rule" })).toEqual([]);
    expect(unmarkedSleeps({ "d.ts": "// see waitForTimeout( in the docs" })).toEqual([]);
  });
});
