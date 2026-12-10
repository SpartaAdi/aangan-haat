"use server";

import { accountOrGuest } from "@/lib/auth/guard";
import { dateInWindow, indiaToday, REASONS, type Mark, type Reason } from "@/lib/attendance/rules";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;

export type MarkChange = { e: string; s: Mark; r: Reason | null };
export type SaveMarksResult = { ok: true; expected: number; present: number; absent: number } | { ok: false };

/**
 * Saves marks for one batch on one date (each tap saves itself; Undo sends the earlier state back, null = not
 * marked). The database checks the host owns the batch, the date is today or up to 30 days back (India), and every
 * student is expected that day. No revalidatePath: the screen keeps its own state (no refresh after each tap).
 */
export async function saveMarks(batchId: string, date: string, changes: MarkChange[]): Promise<SaveMarksResult> {
  try {
    if (!UUID.test(batchId) || !dateInWindow(date, indiaToday()) || !Array.isArray(changes) || changes.length < 1 || changes.length > 200) return { ok: false };
    for (const c of changes) {
      if (!c || !UUID.test(c.e) || (c.s !== null && c.s !== "present" && c.s !== "absent")) return { ok: false };
      if (c.r !== null && (c.s !== "absent" || !REASONS.includes(c.r))) return { ok: false };
    }
    if (!(await accountOrGuest())) return { ok: false };
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("attendance_set", { p_batch: batchId, p_date: date, p_rows: changes });
    if (error) return { ok: false };
    const r = data as { expected: number; present: number; absent: number };
    return { ok: true, expected: r.expected, present: r.present, absent: r.absent };
  } catch {
    return { ok: false };
  }
}
