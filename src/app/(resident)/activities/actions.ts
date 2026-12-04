"use server";

import { revalidatePath } from "next/cache";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";

/** "Remove us from this class": only her own linked row (parent_leave checks it in SQL). */
export async function leaveClass(enrollmentId: string): Promise<boolean> {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(enrollmentId)) return false;
    if (!(await accountOrGuest())) return false;
    const { error } = await (await createSupabaseServer()).rpc("parent_leave", { p_enrollment: enrollmentId });
    if (error) return false;
    revalidatePath("/activities");
    revalidatePath("/p", "layout");
    return true;
  } catch {
    return false;
  }
}
