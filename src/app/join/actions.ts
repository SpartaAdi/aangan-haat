"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { accountOrGuest } from "@/lib/auth/guard";
import { allow, clientIp } from "@/lib/auth/phone-guard";
import { CLASS_CONSENT_VERSION } from "@/lib/consent/child-versions";
import { invitesOn, isInviteToken, type InviteOutcome } from "@/lib/roster/invite";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * "Yes, confirm" on an invite link. Server-only: the database decides (confirmed mobile = parent_phone, single
 * use, 5 misses lock, 10 tries an hour per account). Plus 30 tries a day per IP here.
 */
/** S10: nothing links without the consent box (child-5); the decision is logged by the database, with the version of the words that were ticked. */
export async function acceptInvite(token: string, consent: string | null, locale: "en" | "hi"): Promise<InviteOutcome> {
  try {
    if (!invitesOn()) return "paused";
    if (!isInviteToken(token)) return "invalid";
    if (consent !== CLASS_CONSENT_VERSION) return "consent";
    if (!(await accountOrGuest())) return "failed";
    if (!(await allow("join_ip", `ip:${clientIp(await headers())}`, 30, 86400))) return "busy";
    const { data, error } = await (await createSupabaseServer()).rpc("roster_invite_accept_v2", {
      p_token: token,
      p_version: consent,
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
