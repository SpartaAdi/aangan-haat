"use server";

import { revalidatePath } from "next/cache";
import { accountOrGuest } from "@/lib/auth/guard";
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

/** Paid (UPI / cash / other), waived, or back to not paid. Only the page owner's dues (checked in SQL). */
export async function markDue(dueId: string, status: "paid" | "waived" | "due", method: "upi" | "cash" | "other" | null = null): Promise<boolean> {
  try {
    if (!UUID.test(dueId) || !["paid", "waived", "due"].includes(status)) return false;
    if ((status === "paid") !== (method !== null) || (method !== null && !["upi", "cash", "other"].includes(method))) return false;
    if (!(await accountOrGuest())) return false;
    const { error } = await (await createSupabaseServer()).rpc("due_mark", { p_due: dueId, p_status: status, p_method: method });
    if (error) return false;
    revalidatePath("/host/fees");
    return true;
  } catch {
    return false;
  }
}
