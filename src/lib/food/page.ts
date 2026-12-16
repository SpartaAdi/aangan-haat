import "server-only";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";

/** The chosen page (S6c) when it is a food page; otherwise back to Your page. Signed-out → sign in first. */
export async function chosenFoodPage(next: string) {
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=${encodeURIComponent(next)}`);
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  if (page.type !== "food" || page.closed_at) redirect("/host");
  return { account, supabase, page };
}
