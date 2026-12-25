"use server";

import { revalidatePath } from "next/cache";
import { accountOrGuest } from "@/lib/auth/guard";
import { payAnswer, payAsked, type PayHow, type PayKind, type PayResult } from "@/lib/fees/pay";
import { isValidVpa } from "@/lib/rules/links";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * The host's own UPI ID on one of her class pages (S7c: Fees shows every class page, so the page comes with the call);
 * "" clears it. business_set_upi checks in SQL that the page is hers and a class page, and checks the format again.
 */
export async function saveUpi(pageId: string, upi: string): Promise<{ ok: boolean; problem?: "invalid" }> {
  try {
    if (typeof pageId !== "string" || !UUID.test(pageId)) return { ok: false };
    const v = typeof upi === "string" ? upi.trim() : "";
    if (v && !isValidVpa(v)) return { ok: false, problem: "invalid" };
    if (!(await accountOrGuest())) return { ok: false };
    const supabase = await createSupabaseServer();
    const { error } = await supabase.rpc("business_set_upi", { p_business: pageId, p_upi: v || null });
    if (error) return { ok: false, problem: error.code === "22023" && v ? "invalid" : undefined };
    revalidatePath("/host/fees");
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/** Every screen that shows whether something is paid. */
function settled(): void {
  for (const path of ["/host/fees", "/host/today", "/host/students", "/host/food/orders", "/host/catalog/jobs"]) revalidatePath(path);
  revalidatePath("/host/batches/[id]", "page");
}

async function payCall(fn: "pay_mark" | "pay_undo" | "due_mark", args: Record<string, unknown>): Promise<PayResult> {
  try {
    if (!(await accountOrGuest())) return { ok: false, problem: "failed" };
    const { data, error } = await (await createSupabaseServer()).rpc(fn, args);
    // The list is read again either way: when something else happened meanwhile, she sees what stands now.
    settled();
    return error ? { ok: false, problem: "failed" } : fn === "due_mark" ? { ok: true } : payAnswer(data);
  } catch {
    return { ok: false, problem: "failed" };
  }
}

/** Paid by UPI, cash or another way, or no fee this month. Only her own, only the amount she saw, never twice (SQL pay_mark). */
export async function pay(kind: PayKind, id: string, how: PayHow, amount: number): Promise<PayResult> {
  if (!payAsked(kind, id, how) || !Number.isInteger(amount) || amount < 0) return { ok: false, problem: "failed" };
  return payCall("pay_mark", { p_kind: kind, p_id: id, p_how: how, p_amount: amount });
}

/** Takes back exactly that mark; what the parent said before stays (SQL pay_undo). */
export async function unpay(kind: PayKind, id: string, how: PayHow): Promise<PayResult> {
  if (!payAsked(kind, id, how)) return { ok: false, problem: "failed" };
  return payCall("pay_undo", { p_kind: kind, p_id: id, p_how: how });
}

/**
 * "Mark as not paid", later. A class fee starts again as it did before R2b: the parent's "I've paid" goes too, so they
 * can say it again. An order, a tiffin month or a job has no such note.
 */
export async function reopen(kind: PayKind, id: string, how: PayHow): Promise<PayResult> {
  if (kind !== "fee") return unpay(kind, id, how);
  return payAsked(kind, id, how) ? payCall("due_mark", { p_due: id, p_status: "due", p_method: null }) : { ok: false, problem: "failed" };
}
