import { describe, expect, it } from "vitest";
import { CROSSED_MIDNIGHT, istDay, midnightProblem } from "../../tests/e2e/midnight";

// S-RLS Part 5 · acceptance 6: a date-sensitive phone test that fails after India's date changed says
// "crossed midnight in India: re-run" (shown here with a faked clock; the e2e helper uses the same function).
const at = (iso: string) => Date.parse(iso);

describe("crossed midnight in India", () => {
  it("India's date is UTC + 5:30", () => {
    expect(istDay(at("2026-12-19T18:29:59Z"))).toBe("2026-12-19"); // 23:59:59 IST
    expect(istDay(at("2026-12-19T18:30:00Z"))).toBe("2026-12-20"); // 00:00:00 IST
  });

  it("same India day: no message, the test's own error stands", () => {
    expect(midnightProblem("2026-12-19", at("2026-12-19T18:29:59Z"))).toBeNull();
  });

  it("set up at 23:59 IST, failed at 00:01 IST: says re-run", () => {
    const m = midnightProblem("2026-12-19", at("2026-12-19T18:31:00Z"));
    expect(m).toContain(CROSSED_MIDNIGHT);
    expect(m).toMatch(/^crossed midnight in India: re-run/);
    expect(m).toContain("set up on 2026-12-19, now 2026-12-20");
  });

  it("a file that never set up 'today' gets no message", () => {
    expect(midnightProblem(null, at("2026-12-19T18:31:00Z"))).toBeNull();
  });
});
