"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S12a · Delete my account (Q2: 7-day grace). The database closes every page at once and records the date; the
 * nightly job deletes the account when it comes. "Keep my account" cancels; closed pages stay closed.
 */
export async function requestDelete(): Promise<void> {
  if (!(await accountOrGuest())) redirect("/signin?next=/profile/delete");
  const { error } = await (await createSupabaseServer()).rpc("account_delete_request");
  revalidatePath("/", "layout");
  redirect(error ? `/profile/delete?e=${error.code === "55000" ? "admin" : "1"}` : "/profile/delete");
}

export async function keepAccount(): Promise<void> {
  if (!(await accountOrGuest())) redirect("/signin?next=/profile/delete");
  const { error } = await (await createSupabaseServer()).rpc("account_delete_cancel");
  revalidatePath("/", "layout");
  redirect(error ? "/profile/delete?e=keep" : "/profile/delete?kept=1");
}
