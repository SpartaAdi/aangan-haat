import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * F4 (★ F3-e) · the phone tests that block a merge run in five parts on GitHub. "Merge gate" is the only check the
 * branch rule requires, so it must wait for every part: one part that failed, was cancelled or ran out of time keeps
 * it red. This reads the workflow itself and runs the gate's own lines.
 */
const yml = readFileSync(".github/workflows/ci.yml", "utf8");

/** The shell lines of a job's first `run: |`, as GitHub would run them. */
function runOf(job: string): string {
  const from = yml.indexOf(`\n  ${job}:\n`);
  expect(from, `job ${job}`).toBeGreaterThan(-1);
  const body = yml.slice(from).split("run: |\n")[1]!.split("\n");
  const indent = body[0]!.match(/^ */)![0].length;
  const lines: string[] = [];
  for (const l of body) {
    if (l.trim() && l.match(/^ */)![0].length < indent) break;
    lines.push(l.slice(indent));
  }
  return lines.join("\n");
}

const gate = (results: string) => spawnSync("bash", ["-c", runOf("merge-gate")], { env: { ...process.env, RESULTS: results }, encoding: "utf8" }).status;

describe("GitHub's test parts", () => {
  const totals = yml.match(/if \[ "\$suite" = full \]; then total=(\d+); else total=(\d+); fi/);
  const weights = yml.match(/if \[ "\$suite" = full \]; then weights=([\d:]+); else weights=([\d:]+); fi/);

  it("the merge-blocking tests run in five parts, and each part has its share", () => {
    expect(totals, "the line that sets the number of parts").not.toBeNull();
    expect(weights, "the line that says how many tests each part takes").not.toBeNull();
    const [full, blocking] = [Number(totals![1]), Number(totals![2])];
    expect(blocking).toBe(5);
    for (const [n, w] of [[full, weights![1]!], [blocking, weights![2]!]] as const) {
      const shares = w.split(":").map(Number);
      expect(shares.length, "one share per part: no part without tests, none left over").toBe(n);
      for (const s of shares) expect(s).toBeGreaterThan(0);
    }
  });

  it("no part can be missing: the parts GitHub starts and the parts Playwright cuts come from the same number", () => {
    expect(yml).toContain(`echo "parts=$(seq -s, 1 $total | sed 's/^/[/; s/$/]/')" >> "$GITHUB_OUTPUT"`);
    expect(yml).toContain("shard: ${{ fromJSON(needs.gate.outputs.parts) }}");
    expect(yml).toContain("--shard=${{ matrix.shard }}/${{ needs.gate.outputs.total }}");
    // A failed part doesn't stop the others, so the report names every failure; the gate still sees it (below).
    expect(yml).toContain("fail-fast: false");
  });

  it("“Merge gate” waits for the checks and for every phone-test part, whatever happened to them", () => {
    const job = yml.slice(yml.indexOf("\n  merge-gate:\n")).split("\n  backup-path:")[0]!;
    expect(job).toContain("if: always()");
    expect(job).toContain("needs: [gate, checks, e2e]");
    expect(job).toContain("RESULTS: ${{ join(needs.*.result, ' ') }}");
  });

  // GitHub gives the five parts one result together: "failure" when any part failed, "cancelled" when any part was
  // cancelled or ran into its time limit, "success" only when all five passed.
  it("green only when everything passed, or when only docs changed", () => {
    expect(gate("success success success")).toBe(0);
    expect(gate("success skipped skipped")).toBe(0);
  });

  it("red when one part failed, was cancelled or ran out of time", () => {
    expect(gate("success success failure"), "one of the five parts failed").toBe(1);
    expect(gate("success success cancelled"), "one part was cancelled or ran out of time").toBe(1);
    expect(gate("success failure success"), "lint, typecheck, unit or database rules failed").toBe(1);
    expect(gate("failure skipped skipped")).toBe(1);
  });
});
