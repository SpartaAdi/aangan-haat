"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { PAGE_COOKIE, loadMyPages } from "@/lib/host/load";
import { pushTrialChangesLater } from "@/lib/push/send";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;
const YEAR = 60 * 60 * 24 * 365;

async function cookieBase() {
  const h = await headers();
  const secure = h.get("x-forwarded-proto") === "https" || (h.get("origin") ?? "").startsWith("https://");
  return { path: "/", sameSite: "lax" as const, secure, httpOnly: true };
}

/** S6c: work on another of my pages. Only one of my own pages can be chosen (RLS lists only mine). */
export async function choosePage(id: string, next: "/host" | "/host/today" = "/host"): Promise<void> {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host");
  if (!UUID.test(id)) redirect("/host/pages");
  const pages = await loadMyPages(await createSupabaseServer());
  if (!pages.some((p) => p.id === id)) redirect("/host/pages");
  (await cookies()).set(PAGE_COOKIE, id, { ...(await cookieBase()), maxAge: YEAR });
  redirect(next);
}

/** S6c: delete a never-published draft with no students (the database checks; audit_log records it). Its photo files are queued for the photo job (S7c). */
export async function deleteDraft(id: string): Promise<void> {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host");
  if (!UUID.test(id)) redirect("/host/pages");
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("business_delete_draft", { p_business: id });
  const store = await cookies();
  if (!error && store.get(PAGE_COOKIE)?.value === id) store.delete(PAGE_COOKIE);
  redirect(error ? "/host/pages?failed=1" : "/host/pages?deleted=1");
}

/**
 * S7d: close a page — off Aangan, every batch ends today (students marked left), invite links stop. The database
 * checks owner / not paused / not already closed and writes audit_log (counts only). Parents of students are not
 * messaged; S13g1: someone with an accepted trial still to come is told the class is cancelled.
 */
export async function closePage(id: string): Promise<void> {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host");
  if (!UUID.test(id)) redirect("/host/pages");
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("business_close", { p_business: id });
  if (!error) pushTrialChangesLater(account.profile.id);
  const store = await cookies();
  // The closed page stops being the one host screens work on; the next open page takes over.
  if (!error && store.get(PAGE_COOKIE)?.value === id) store.delete(PAGE_COOKIE);
  redirect(error ? "/host/pages?closeFailed=1" : "/host/pages?closed=1");
}

/** S7d: open a closed page again (closed_at cleared; it stays a draft, batches stay ended; one Aangan paused comes back paused). Refused at 3 open pages, or while the account waits to be deleted. */
export async function reopenPage(id: string): Promise<void> {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host");
  if (!UUID.test(id)) redirect("/host/pages");
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("business_reopen", { p_business: id });
  if (error) redirect(error.code === "P0005" ? "/host/pages?reopenFull=1" : error.hint === "leaving" ? "/host/pages?leaving=1" : "/host/pages?reopenFailed=1");
  (await cookies()).set(PAGE_COOKIE, id, { ...(await cookieBase()), maxAge: YEAR });
  redirect("/host?reopened=1");
}
