import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * R5 guard (30 Dec 2026): PR #63 put 22 test pictures into the repo, in a folder called "undefined". A throwaway script
 * wrote to `${process.env.X}/name.png` while X wasn't set. Two things stop that now, besides .gitignore:
 * 1. nothing with such a name may be tracked by git;
 * 2. a script or test in the repo that builds a path from a setting asks first whether the setting is there.
 */
const BAD = /(^|\/)(undefined|null|NaN|\[object Object\])(\/|\.|$)/;
export const strayFiles = (files: string[]) => files.filter((f) => BAD.test(f));

/** `${process.env.X}/…` counts as asked when X was looked at in the 12 lines before it, or on the same line. */
export function unguardedPaths(files: Record<string, string>): string[] {
  const found: string[] = [];
  for (const [name, text] of Object.entries(files)) {
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      if (/^\s*(\/\/|\*|#)/.test(line)) return;
      for (const m of line.matchAll(/\$\{process\.env\.([A-Z_]+)\}\//g)) {
        const before = [...lines.slice(Math.max(0, i - 12), i), line.slice(0, m.index)].join("\n");
        if (!new RegExp(`(if|=|&&|\\?)[^\\n]*process\\.env\\.${m[1]}\\b`).test(before)) found.push(`${name}:${i + 1}`);
      }
    });
  }
  return found;
}

const read = (dir: string, end: RegExp): Record<string, string> =>
  Object.fromEntries(
    readdirSync(join(process.cwd(), dir), { recursive: true, encoding: "utf8" })
      .filter((f) => end.test(f))
      .map((f) => [`${dir}/${f}`, readFileSync(join(process.cwd(), dir, f), "utf8")]),
  );

describe("no folder called undefined", () => {
  it("git tracks none", () => {
    const files = execFileSync("git", ["ls-files"], { encoding: "utf8", maxBuffer: 1 << 26 }).split("\n");
    expect(files.length).toBeGreaterThan(500);
    expect(strayFiles(files)).toEqual([]);
  });
  it("tests and scripts ask whether the folder is set before they write into it", () => {
    // Two exceptions: GitHub's own name of the repository, inside an address, not a folder; and the examples below.
    const files = { ...read("tests/e2e", /\.ts$/), ...read("scripts", /\.mjs$/) };
    delete files["scripts/backup-store.mjs"];
    const found = unguardedPaths(files);
    expect(found).toEqual([]);
  });
  it("the guard itself catches both", () => {
    expect(strayFiles(["undefined/poster.png", "a/null/b.png", "src/undefined.ts", "src/lib/null-safe.ts", "docs/x.md"])).toEqual(["undefined/poster.png", "a/null/b.png", "src/undefined.ts"]);
    expect(unguardedPaths({ "a.ts": "await p.screenshot({ path: `${process.env.OUT}/x.png` });" })).toEqual(["a.ts:1"]);
    expect(unguardedPaths({ "b.ts": "if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/x.png` });" })).toEqual([]);
    expect(unguardedPaths({ "c.ts": "if (process.env.OUT) {\n  const p = 1;\n  await shot(`${process.env.OUT}/x.png`);\n}" })).toEqual([]);
  });
});
