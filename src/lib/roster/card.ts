/** Redesign R2b · what the student card and "Move to another batch" get from the server. Types only. */
import type { PayItem } from "@/lib/fees/pay";
import type { RosterBatch } from "@/app/host/students/StudentRow";
import type { RosterRow } from "./load";

export type StudentCardData = {
  row: RosterRow;
  batch: RosterBatch;
  /** The month of the line she tapped (or this month). null = nothing to pay: a trial, or a month without a fee. */
  fee: PayItem | null;
  /** The other months still to be paid, and one she has just marked here. */
  others: PayItem[];
  /** This month's classes with this child marked. */
  marks: { date: string; label: string; here: boolean }[];
  pause: { href: string; change: boolean; isNew: boolean } | null;
  discounts: boolean;
  /** R4b: Discounts was turned on and not opened yet. */
  discountsNew: boolean;
  /** Two children of one parent, neither with a discount: their names, for the one question about it. */
  sibling: { child: string; other: string } | null;
  /** Other batches on the same page. */
  canMove: boolean;
  /** "Namaste Neha," for the WhatsApp chat. */
  hello: string;
  daysOnly: string | null;
  joined: string;
  left: string | null;
};

export type MoveChoice = {
  id: string;
  name: string;
  when: string;
  live: number;
  capacity: number;
  /** What happens to the fee (SQL private.move_fee). */
  fee: "none" | "class" | "back" | "now" | "same" | "next";
  discountGoes: boolean;
  /** The ready message for the parent. */
  tell: string;
};
export type MoveList = { choices: MoveChoice[]; /** "1 January": when a new monthly fee starts. */ nextMonth: string };
export type MoveResult = { ok: true; enrollment: string } | { ok: false; problem: "there" | "failed" } | { ok: false; problem: "over"; live: number; capacity: number };
