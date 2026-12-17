import "server-only";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";

/** The chosen page (S6c) when it is a service or made-at-home page; otherwise back to Your page. */
export async function chosenCatalogPage(next: string) {
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=${encodeURIComponent(next)}`);
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  if ((page.type !== "service" && page.type !== "made") || page.closed_at) redirect("/host");
  return { account, supabase, page, kind: page.type as "service" | "made" };
}
