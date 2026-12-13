"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { accountOrGuest } from "@/lib/auth/guard";
import { allow, clientIp } from "@/lib/auth/phone-guard";
import { invitesOn, isInviteToken, type InviteOutcome } from "@/lib/roster/invite";
import { createSupabaseServer } from "@/lib/supabase/server";
import { CHILD_CONSENT_VERSION } from "@/lib/trials/rules";

/**
 * "Yes, confirm" on an invite link. Server-only: the database decides (confirmed mobile = parent_phone, single
 * use, 5 misses lock, 10 tries an hour per account). Plus 30 tries a day per IP here.
 */
/** S10: nothing links without the consent box (child-1); the decision is logged by the database. */
export async function acceptInvite(token: string, consent: boolean, locale: "en" | "hi"): Promise<InviteOutcome> {
  try {
    if (!invitesOn()) return "paused";
    if (!isInviteToken(token)) return "invalid";
    if (consent !== true) return "consent";
    if (!(await accountOrGuest())) return "failed";
    if (!(await allow("join_ip", `ip:${clientIp(await headers())}`, 30, 86400))) return "busy";
    const { data, error } = await (await createSupabaseServer()).rpc("roster_invite_accept_v2", {
      p_token: token,
      p_version: CHILD_CONSENT_VERSION,
      p_locale: locale === "hi" ? "hi" : "en",
    });
    if (error) return "failed";
    const s = String(data) as InviteOutcome;
    if (s === "linked") revalidatePath("/activities");
    return s;
  } catch {
    return "failed";
  }
}
