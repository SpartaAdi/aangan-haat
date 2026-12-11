"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { PAGE_COOKIE, loadMyPages } from "@/lib/host/load";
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
  if (!account) redirect("/signin?as=host");
  if (!UUID.test(id)) redirect("/host/pages");
  const pages = await loadMyPages(await createSupabaseServer());
  if (!pages.some((p) => p.id === id)) redirect("/host/pages");
  (await cookies()).set(PAGE_COOKIE, id, { ...(await cookieBase()), maxAge: YEAR });
  redirect(next);
}

/** S6c: delete a never-published draft with no students (the database checks; audit_log records it). Its photo files are queued for the photo job (S7c). */
export async function deleteDraft(id: string): Promise<void> {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host");
  if (!UUID.test(id)) redirect("/host/pages");
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("business_delete_draft", { p_business: id });
  const store = await cookies();
  if (!error && store.get(PAGE_COOKIE)?.value === id) store.delete(PAGE_COOKIE);
  redirect(error ? "/host/pages?failed=1" : "/host/pages?deleted=1");
}
