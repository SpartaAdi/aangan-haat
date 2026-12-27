"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { accountOrGuest } from "@/lib/auth/guard";
import { isClaimToken } from "@/lib/concierge/claim";
import { PAGE_COOKIE, loadMyPages } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";

export type ClaimOutcome = "claimed" | "mismatch" | "no_phone" | "asked" | "rejected" | "used" | "claimed_other" | "revoked" | "expired" | "invalid" | "failed";

/** The three answers on the claim screen. The database decides (phone match, single use, expiry). */
async function call(fn: "claim_accept" | "claim_ask_confirm" | "claim_reject", token: string): Promise<ClaimOutcome> {
  if (!isClaimToken(token)) return "invalid";
  if (!(await accountOrGuest())) return "failed";
  const supabase = await createSupabaseServer();
  const before = fn === "claim_accept" ? new Set((await loadMyPages(supabase)).map((p) => p.id)) : null;
  const { data, error } = await supabase.rpc(fn, { p_token: token });
  if (error) return "failed";
  const s = String(data);
  if (s === "claimed" && before) {
    // R4a: the page just taken over is the one set-up goes on with.
    const page = (await loadMyPages(supabase)).find((p) => !before.has(p.id));
    const secure = ((await headers()).get("x-forwarded-proto") ?? "").startsWith("https");
    if (page) (await cookies()).set(PAGE_COOKIE, page.id, { path: "/", sameSite: "lax", secure, httpOnly: true, maxAge: 60 * 60 * 24 * 365 });
  }
  if (s === "claimed" || s === "asked" || s === "rejected") revalidatePath("/host");
  return s === "claimed" && fn !== "claim_accept" ? "claimed_other" : (s as ClaimOutcome);
}

export async function claimAccept(token: string) {
  return call("claim_accept", token);
}
export async function claimAskConfirm(token: string) {
  return call("claim_ask_confirm", token);
}
export async function claimReject(token: string) {
  return call("claim_reject", token);
}
