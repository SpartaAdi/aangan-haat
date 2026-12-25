import type { FeeRow } from "./format";

/** What a student's row says about this month's fee. A paid one says nothing: only what is open or different shows. */
export type FeeState = "due" | "said" | "waived";

/** Still to be paid. ₹0 (a free batch, or a discount of the whole fee) is nothing to ask for. */
export const isOpen = (r: Pick<FeeRow, "status" | "amount">): boolean => r.status === "due" && r.amount > 0;

/** R2a · from the rows of the Fees screen: how many aren't paid yet, each student's state, and who says they've paid. */
export function feeStates<R extends Pick<FeeRow, "enrollment" | "status" | "parent_said_at" | "amount">>(rows: R[]): { open: number; states: Map<string, FeeState>; said: R[]; rows: number } {
  const states = new Map<string, FeeState>();
  for (const r of rows) if (r.status === "waived" || isOpen(r)) states.set(r.enrollment, r.status === "waived" ? "waived" : r.parent_said_at ? "said" : "due");
  const due = rows.filter(isOpen);
  return { open: due.length, rows: rows.length, states, said: due.filter((r) => r.parent_said_at).sort((a, b) => a.parent_said_at!.localeCompare(b.parent_said_at!)) };
}
