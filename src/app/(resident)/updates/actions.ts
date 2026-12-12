"use server";

import { revalidatePath } from "next/cache";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";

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

export type MatchAnswer = "linked" | "not_us" | "gone" | "busy" | "failed";

/** "Yes, that's us" / "Not us" — the database links only when this account's confirmed mobile matches. */
export async function answerMatch(student: string, yes: boolean): Promise<MatchAnswer> {
  try {
    if (!UUID.test(student) || typeof yes !== "boolean") return "failed";
    if (!(await accountOrGuest())) return "failed";
    const { data, error } = await (await createSupabaseServer()).rpc("roster_match_answer", { p_student: student, p_yes: yes });
    if (error) return "failed";
    const r = String(data) as MatchAnswer;
    if (r === "linked") revalidatePath("/activities");
    return ["linked", "not_us", "gone", "busy"].includes(r) ? r : "failed";
  } catch {
    return "failed";
  }
}
