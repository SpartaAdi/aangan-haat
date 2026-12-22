"use server";

import { accountOrGuest } from "@/lib/auth/guard";
import { dateInWindow, indiaToday, REASONS, type Mark, type Reason } from "@/lib/attendance/rules";
import { pushAttendanceLater, pushSlotLater } from "@/lib/push/send";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;

/** b = "parent": the reason came from the parent's notice (All present, S6b) — the database checks it. */
export type MarkChange = { e: string; s: Mark; r: Reason | null; b?: "parent" };
export type SaveMarksResult = { ok: true; expected: number; present: number; absent: number } | { ok: false };

const validChange = (c: MarkChange): boolean =>
  !!c &&
  UUID.test(c.e) &&
  (c.s === null || c.s === "present" || c.s === "absent") &&
  (c.r === null || (c.s === "absent" && REASONS.includes(c.r))) &&
  (c.b === undefined || c.b === "parent");

/**
 * Saves marks for one batch on one date (each tap saves itself; Undo sends the earlier state back, null = not
 * marked). The database checks the host owns the batch, the date is today or up to 30 days back (India), and every
 * student is on that day's list (expected or a make-up). No revalidatePath: the screen keeps its own state.
 */
export async function saveMarks(batchId: string, date: string, changes: MarkChange[]): Promise<SaveMarksResult> {
  try {
    if (!UUID.test(batchId) || !dateInWindow(date, indiaToday()) || !Array.isArray(changes) || changes.length < 1 || changes.length > 200) return { ok: false };
    if (!changes.every(validChange)) return { ok: false };
    const account = await accountOrGuest();
    if (!account) return { ok: false };
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("attendance_set", { p_batch: batchId, p_date: date, p_rows: changes });
    if (error) return { ok: false };
    // S8: phone alerts to linked parents (Present, and Present → Absent), after the reply and the Undo window.
    pushAttendanceLater(account.profile.id, batchId, date, changes.filter((c) => c.s !== null).map((c) => c.e));
    const r = data as { expected: number; present: number; absent: number };
    return { ok: true, expected: r.expected, present: r.present, absent: r.absent };
  } catch {
    return { ok: false };
  }
}

/**
 * S13c: the same save for a second class (its own table: the normal class's marks are never touched). The database
 * checks the owner, the date and that each child is in this class. "Present" alerts share the once-a-day key.
 */
export async function saveSlotMarks(slotId: string, changes: MarkChange[]): Promise<SaveMarksResult> {
  try {
    if (!UUID.test(slotId) || !Array.isArray(changes) || changes.length < 1 || changes.length > 200 || !changes.every(validChange)) return { ok: false };
    const account = await accountOrGuest();
    if (!account) return { ok: false };
    const { data, error } = await (await createSupabaseServer()).rpc("extra_slot_set", { p_slot: slotId, p_rows: changes });
    if (error) return { ok: false };
    pushSlotLater(account.profile.id, slotId, indiaToday(), changes.filter((c) => c.s === "present").map((c) => c.e));
    const r = data as { expected: number; present: number; absent: number };
    return { ok: true, expected: r.expected, present: r.present, absent: r.absent };
  } catch {
    return { ok: false };
  }
}

export type MakeupResult = { ok: true; id: string } | { ok: false; problem: "over"; taken: number; capacity: number } | { ok: false; problem?: "already" };

/** S6b: add a make-up (same batch, a date in the 30-day window). Over the seats → asks first (confirmOver). */
export async function addMakeup(batchId: string, enrollmentId: string, date: string, confirmOver: boolean): Promise<MakeupResult> {
  try {
    if (!UUID.test(batchId) || !UUID.test(enrollmentId) || !dateInWindow(date, indiaToday())) return { ok: false };
    if (!(await accountOrGuest())) return { ok: false };
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("makeup_add", { p_batch: batchId, p_enrollment: enrollmentId, p_date: date, p_confirm_over: confirmOver === true });
    if (error) return { ok: false };
    const r = data as { ok: boolean; id?: string; problem?: "over" | "already"; taken?: number; capacity?: number };
    if (r.ok && r.id) return { ok: true, id: r.id };
    if (r.problem === "over") return { ok: false, problem: "over", taken: r.taken ?? 0, capacity: r.capacity ?? 0 };
    return { ok: false, problem: r.problem === "already" ? "already" : undefined };
  } catch {
    return { ok: false };
  }
}

/** S6b: remove a make-up row (only make-up rows; the database checks). */
export async function removeMakeup(attendanceId: string): Promise<boolean> {
  try {
    if (!UUID.test(attendanceId)) return false;
    if (!(await accountOrGuest())) return false;
    const { error } = await (await createSupabaseServer()).rpc("makeup_remove", { p_attendance: attendanceId });
    return !error;
  } catch {
    return false;
  }
}

/**
 * S6b: the host's screen showed these parents' notices → the parent sees "Seen ✓". Called from the phone once the
 * list is on screen (never during the server render or a prefetch).
 */
export async function markNoticesSeen(ids: string[]): Promise<boolean> {
  try {
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > 100 || !ids.every((x) => typeof x === "string" && UUID.test(x))) return false;
    if (!(await accountOrGuest())) return false;
    const { error } = await (await createSupabaseServer()).rpc("notice_seen", { p_ids: ids });
    return !error;
  } catch {
    return false;
  }
}
