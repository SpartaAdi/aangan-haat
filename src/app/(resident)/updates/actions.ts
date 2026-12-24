"use server";

import { revalidatePath } from "next/cache";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";
import { CLASS_CONSENT_VERSION } from "@/lib/consent/child-versions";

const UUID = /^[0-9a-f-]{36}$/i;

/** Opening the updates corner marks everything read (called by the phone once the list is on screen). */
export async function markUpdatesRead(): Promise<boolean> {
  try {
    if (!(await accountOrGuest())) return false;
    const { error } = await (await createSupabaseServer()).rpc("updates_read");
    return !error;
  } catch {
    return false;
  }
}

export type MatchAnswer = "linked" | "not_us" | "gone" | "busy" | "consent" | "failed";

/** "Yes, that's us" / "Not us" — the database links only when this account's confirmed mobile matches. */
/** S10: "Yes" needs the consent box; `consent` is the version of the words that were ticked (child-5). Nothing links without it. */
export async function answerMatch(student: string, yes: boolean, consent: string | null = null, locale: "en" | "hi" = "en"): Promise<MatchAnswer> {
  try {
    if (!UUID.test(student) || typeof yes !== "boolean") return "failed";
    if (yes && consent !== CLASS_CONSENT_VERSION) return "consent";
    if (!(await accountOrGuest())) return "failed";
    const { data, error } = await (await createSupabaseServer()).rpc("roster_match_answer_v2", {
      p_student: student,
      p_yes: yes,
      p_version: yes ? consent : null,
      p_locale: locale === "hi" ? "hi" : "en",
    });
    if (error) return "failed";
    const r = String(data) as MatchAnswer;
    if (r === "linked") revalidatePath("/activities");
    return ["linked", "not_us", "gone", "busy", "consent"].includes(r) ? r : "failed";
  } catch {
    return "failed";
  }
}
