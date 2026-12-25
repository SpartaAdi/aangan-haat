import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { loadMyPageOf, loadMyPages, type MyPage } from "./load";

/** R2b · which of her pages an Excel is for: the one Fees and payments names (`p`), else the chosen page, as before. */
export async function exportPage(req: NextRequest, supabase: SupabaseClient, types: MyPage["type"][]): Promise<MyPage | null> {
  const p = (await req.formData().catch(() => null))?.get("p");
  if (typeof p === "string" && p) return (await loadMyPages(supabase)).find((x) => x.id === p && types.includes(x.type)) ?? null;
  return loadMyPageOf(supabase, types, true);
}
