"use server";

import { revalidatePath } from "next/cache";
import { accountOrGuest } from "@/lib/auth/guard";
import { isClaimToken } from "@/lib/concierge/claim";
import { createSupabaseServer } from "@/lib/supabase/server";

export type ClaimOutcome = "claimed" | "mismatch" | "no_phone" | "asked" | "rejected" | "used" | "claimed_other" | "revoked" | "expired" | "invalid" | "failed";

/** The three answers on the claim screen. The database decides (phone match, single use, expiry). */
async function call(fn: "claim_accept" | "claim_ask_confirm" | "claim_reject", token: string): Promise<ClaimOutcome> {
  if (!isClaimToken(token)) return "invalid";
  if (!(await accountOrGuest())) return "failed";
  const { data, error } = await (await createSupabaseServer()).rpc(fn, { p_token: token });
  if (error) return "failed";
  const s = String(data);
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
