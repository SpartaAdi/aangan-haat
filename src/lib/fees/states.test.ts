import { describe, expect, it } from "vitest";
import { feeStates } from "./states";

const row = (enrollment: string, status: "due" | "paid" | "waived", parent_said_at: string | null = null, amount = 1500) => ({ enrollment, status, parent_said_at, amount });

describe("feeStates", () => {
  it("counts what isn't paid, says-paid included, and leaves paid and no-fee out", () => {
    const f = feeStates([row("a", "due"), row("b", "due", "2026-12-24T10:00:00Z"), row("c", "paid", "2026-12-20T10:00:00Z"), row("d", "waived")]);
    expect(f.open).toBe(2);
    expect([...f.states]).toEqual([["a", "due"], ["b", "said"], ["d", "waived"]]);
  });
  it("lists who says they've paid, the longest waiting first", () => {
    const f = feeStates([row("late", "due", "2026-12-24T10:00:00Z"), row("early", "due", "2026-12-22T10:00:00Z"), row("no", "due")]);
    expect(f.said.map((r) => r.enrollment)).toEqual(["early", "late"]);
  });
  it("₹0 is nothing to ask for: a free batch is neither counted nor marked as not paid", () => {
    const f = feeStates([row("free", "due", null, 0), row("a", "due")]);
    expect(f.open).toBe(1);
    expect([...f.states]).toEqual([["a", "due"]]);
  });
});
