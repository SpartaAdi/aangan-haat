/** Redesign R2b · one way to say "paid", for a class fee, a food order, a tiffin month and a job (SQL pay_mark / pay_undo). */
import type { PaidMethod } from "./format";

export type PayKind = "fee" | "food" | "tiffin" | "catalog";
export type PayHow = PaidMethod | "waived";
/** Where it was tapped: the only thing `fee_marked` says besides the way of paying (PLAN.md §14). */
export type PayFrom = "fees" | "today" | "card";

/** What a pay button needs. `amount` is the number the database counts in: rupees for a fee, paise for the others. */
export type Payable = { kind: PayKind; id: string; name: string; amount: number; money: string };

/** One line of Fees and payments: a student's month, an order, a tiffin month or a job, in words made on the server. */
export type PayItem = Payable & {
  /** The page it belongs to: its own UPI ID stands in `ask`. */
  page: string;
  state: "said" | "due" | "paid" | "waived";
  how: PaidMethod | null;
  facts: string;
  /** Why the amount isn't the usual one: a discount, classes × fee, a pause. */
  why: string;
  /** Whom a reminder goes to: the parent, the adult student or the customer. */
  to: string | null;
  /** The ready reminder. No phone = she picks the chat in WhatsApp. null = nobody left to ask. */
  ask: { text: string; phone: string | null } | null;
  /** Opens the student's card. null = an order or a job, or the parent took the details back. */
  student: string | null;
  /** A fee's month: "2026-12-01", and "December". */
  period?: string;
  month?: string;
  /** A class fee's batch, by name: Fees groups by it (F4, A10). */
  batch?: string;
  /**
   * F4 (A24) · the note she can send on WhatsApp once it is paid: "Received ₹1,500{how} for Kabir, January." The amount
   * and the month are this due's own (the database saves no other amount than the one on the line); `{how}` is filled
   * with the way it was saved. A note, never a receipt (Terms). null = nobody to send it to, or no fee.
   */
  note?: { text: string; phone: string } | null;
};

/** The note with the way it was paid: " by UPI", " in cash", or nothing for another way. */
export const noteText = (text: string, how: string) => text.replace("{how}", how && ` ${how}`);

export type PayResult = { ok: true; again?: boolean } | { ok: false; problem: "settled"; how: PayHow } | { ok: false; problem: "amount"; amount: number } | { ok: false; problem: "gone" | "failed" };

const UUID = /^[0-9a-f-]{36}$/i;
const KINDS: readonly string[] = ["fee", "food", "tiffin", "catalog"] satisfies PayKind[];
const HOWS: readonly string[] = ["upi", "cash", "other", "waived"] satisfies PayHow[];

/** What came from the phone, before it goes to the database (which checks the owner, the amount and the state again). */
export const payAsked = (kind: unknown, id: unknown, how: unknown): boolean =>
  typeof id === "string" && UUID.test(id) && KINDS.includes(kind as string) && HOWS.includes(how as string) && (how !== "waived" || kind === "fee");

/** The database's answer in the screen's words. Anything unexpected counts as "couldn't save". */
export function payAnswer(data: unknown): PayResult {
  const r = data as { ok?: boolean; again?: boolean; problem?: string; how?: string; amount?: number } | null;
  if (r?.ok) return r.again ? { ok: true, again: true } : { ok: true };
  if (r?.problem === "settled" && HOWS.includes(r.how ?? "")) return { ok: false, problem: "settled", how: r.how as PayHow };
  if (r?.problem === "amount" && typeof r.amount === "number") return { ok: false, problem: "amount", amount: r.amount };
  return { ok: false, problem: r?.problem === "gone" ? "gone" : "failed" };
}
