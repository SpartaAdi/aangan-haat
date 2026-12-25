import "server-only";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPageOf } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";

/** The chosen page (S6c) when it is a service or made-at-home page, else her first such page (R2a); none → My page. */
export async function chosenCatalogPage(next: string) {
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=${encodeURIComponent(next)}`);
  const supabase = await createSupabaseServer();
  const page = await loadMyPageOf(supabase, ["service", "made"]);
  if (!page) redirect("/host");
  return { account, supabase, page, kind: page.type as "service" | "made" };
}
