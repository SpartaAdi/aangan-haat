import "server-only";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPageOf } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";

/** The chosen page (S6c) when it is a food page, else her first food page (R2a); none → My page. Signed-out → sign in first. */
export async function chosenFoodPage(next: string) {
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=${encodeURIComponent(next)}`);
  const supabase = await createSupabaseServer();
  const page = await loadMyPageOf(supabase, ["food"]);
  if (!page) redirect("/host");
  return { account, supabase, page };
}
