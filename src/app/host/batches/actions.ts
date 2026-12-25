"use server";

import type { DayTimes } from "@/lib/roster/format";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { accountOrGuest } from "@/lib/auth/guard";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { contentProblem, contentRefused, type ContentProblem } from "@/lib/host/content";
import { loadPageOfBatch } from "@/lib/host/load";
import { pushTrialChangesLater } from "@/lib/push/send";
import { batchProblem, type BatchDraft } from "@/lib/roster/batch-name";
import { discountValid } from "@/lib/roster/discount";
import { invitesOn, testToolsOn } from "@/lib/roster/invite";
import type { AddRow } from "@/lib/roster/paste";
import { appOrigin } from "@/lib/site";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;
type Fail<P extends string> = { ok: false; problem: P | "failed" | "signed_out" };

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** R2a: the class page this batch is on, whichever page is chosen (the database checks the owner on every call). */
async function myClass(batchId: string | null) {
  const account = await accountOrGuest();
  if (!account) return null;
  const supabase = await createSupabaseServer();
  const page = await loadPageOfBatch(supabase, batchId);
  if (!page) return null;
  return { supabase, page, uid: account.profile.id };
}

function refresh(code: string, batchId?: string) {
  revalidatePath("/host");
  revalidatePath("/host/today");
  revalidatePath("/host/students");
  if (batchId) revalidatePath(`/host/batches/${batchId}`);
  revalidatePath(`/p/${code}`, "layout");
}

export type SaveBatchResult =
  | { ok: true; id: string; reset: number }
  | { ok: false; problem: "over"; live: number; capacity: number }
  | { ok: false; problem: "content"; content: ContentProblem }
  | Fail<"invalid" | "too_many">;

/**
 * S6a: batch_save_v2 — when the days change, each student's days follow (removed days dropped; students who had all
 * the old days get the new ones; nobody is left with none → `reset` students get all the new days). A newly added
 * day that goes over capacity asks first (`over`), like adding students in S5.
 */
export async function saveBatch(
  id: string | null,
  draft: BatchDraft,
  allowOver = false,
  dayTimes: DayTimes | null = null,
  feeByDays: Record<string, number> | null = null,
): Promise<SaveBatchResult> {
  try {
    if (id !== null && !UUID.test(id)) return { ok: false, problem: "invalid" };
    if (batchProblem(draft)) return { ok: false, problem: "invalid" };
    const me = await myClass(id);
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("batch_save_v2", {
      p_business: me.page.id,
      p_id: id,
      p: { name: draft.name.trim(), days: draft.days, start: draft.start, end: draft.end, age_band: draft.age_band, age_band_to: draft.age_band_to ?? null, capacity: draft.capacity, fee: draft.fee, cycle: draft.cycle, allow_over: allowOver === true },
    });
    const refused = contentRefused(error);
    if (refused) return { ok: false, problem: "content", content: contentProblem("class", draft.name) ?? refused };
    if (error) return { ok: false, problem: error.code === "54000" ? "too_many" : error.code === "22023" || error.code === "23514" ? "invalid" : "failed" };
    const r = data as { ok: boolean; id?: string; reset?: number; problem?: string; live?: number; capacity?: number };
    if (!r.ok) return { ok: false, problem: "over", live: r.live ?? 0, capacity: r.capacity ?? 0 };
    // S13g1: a new usual time reaches anyone with an accepted trial (every change of a class day does the same).
    pushTrialChangesLater(me.uid);
    // S6d: different times on some weekdays ({} clears them). The database checks days and times.
    if (dayTimes && typeof dayTimes === "object") {
      const dt = await me.supabase.rpc("batch_set_day_times", { p_batch: String(r.id), p: dayTimes });
      if (dt.error) {
        refresh(me.page.page_code, String(r.id));
        return { ok: false, problem: "invalid" };
      }
    }
    // S7: fee by days a week ({} clears). The database checks the keys and amounts.
    if (feeByDays && typeof feeByDays === "object") {
      const fb = await me.supabase.rpc("batch_set_fee_by_days", { p_batch: String(r.id), p: feeByDays });
      if (fb.error) {
        refresh(me.page.page_code, String(r.id));
        return { ok: false, problem: "invalid" };
      }
    }
    refresh(me.page.page_code, String(r.id));
    return { ok: true, id: String(r.id), reset: r.reset ?? 0 };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

export async function archiveBatch(id: string): Promise<{ ok: true; left: number } | Fail<never>> {
  try {
    if (!UUID.test(id)) return { ok: false, problem: "failed" };
    const me = await myClass(id);
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("batch_archive", { p_batch: id });
    if (error) return { ok: false, problem: "failed" };
    pushTrialChangesLater(me.uid);
    refresh(me.page.page_code, id);
    return { ok: true, left: Number(data ?? 0) };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

export type AddResult = { ok: true; added: number; live: number; capacity: number } | { ok: false; problem: "over"; live: number; capacity: number } | Fail<"cap" | "daily" | "invalid">;

export async function addStudents(batchId: string, rows: AddRow[], allowOver: boolean, joinedOn: string | null = null): Promise<AddResult> {
  try {
    if (!UUID.test(batchId) || !Array.isArray(rows) || rows.length < 1 || rows.length > 60) return { ok: false, problem: "invalid" };
    const me = await myClass(batchId);
    if (!me) return { ok: false, problem: "signed_out" };
    // S6c: a joining date before today (back to 60 days) → roster_add_joined; the database checks the range.
    const joined = typeof joinedOn === "string" && ISO_DAY.test(joinedOn) ? joinedOn : null;
    const { data, error } = joined
      ? await me.supabase.rpc("roster_add_joined", { p_batch: batchId, p_rows: rows, p_allow_over: allowOver === true, p_joined_on: joined })
      : await me.supabase.rpc("roster_add", { p_batch: batchId, p_rows: rows, p_allow_over: allowOver === true });
    if (error) return { ok: false, problem: error.code === "22023" || error.code === "23514" ? "invalid" : "failed" };
    const r = data as { ok: boolean; problem?: "over" | "cap" | "daily"; added?: number; live?: number; capacity?: number };
    if (!r.ok) return r.problem === "over" ? { ok: false, problem: "over", live: r.live ?? 0, capacity: r.capacity ?? 0 } : { ok: false, problem: r.problem ?? "failed" };
    refresh(me.page.page_code, batchId);
    return { ok: true, added: r.added ?? 0, live: r.live ?? 0, capacity: r.capacity ?? 0 };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

async function call(fn: string, args: Record<string, unknown>, batchId?: string, dayChanged = false): Promise<{ ok: boolean }> {
  try {
    const me = await myClass(batchId ?? null);
    if (!me) return { ok: false };
    const { error } = await me.supabase.rpc(fn, args);
    if (error) return { ok: false };
    if (dayChanged) pushTrialChangesLater(me.uid);
    refresh(me.page.page_code, batchId);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export type StudentChanges = {
  status?: "trial" | "active" | "left";
  joined_on?: string;
  days?: number[];
  discount?: { pct: number | null; off: number | null; reason: string | null };
  details?: { parent_name: string; child_first_name: string; age_band: string };
};

export type SaveStudentResult =
  | { ok: true }
  | { ok: false; problem: "over"; live: number; capacity: number }
  | { ok: false; problem: "marks"; first: string }
  | { ok: false; problem: "failed" };

/**
 * S7d: one Save on the student screen (Aditya, 11 Dec). Only the changed parts are sent; student_save applies them
 * all-or-nothing with the same checks as the old one-part saves: a joining date later than a saved mark → `marks`
 * (the first marked day); a new day over capacity → `over` (ask, then save again with allowOver).
 */
export async function saveStudent(batchId: string, enrollmentId: string, fee: number, changes: StudentChanges, allowOver: boolean): Promise<SaveStudentResult> {
  try {
    if (!UUID.test(batchId) || !UUID.test(enrollmentId) || typeof changes !== "object" || changes === null) return { ok: false, problem: "failed" };
    const c: StudentChanges = {};
    if (changes.status !== undefined) {
      if (!["trial", "active", "left"].includes(changes.status)) return { ok: false, problem: "failed" };
      c.status = changes.status;
    }
    if (changes.joined_on !== undefined) {
      if (typeof changes.joined_on !== "string" || !ISO_DAY.test(changes.joined_on)) return { ok: false, problem: "failed" };
      c.joined_on = changes.joined_on;
    }
    if (changes.days !== undefined) {
      const d = changes.days;
      if (!Array.isArray(d) || d.length < 1 || d.length > 7 || !d.every((x) => Number.isInteger(x) && x >= 1 && x <= 7)) return { ok: false, problem: "failed" };
      c.days = d;
    }
    if (changes.discount !== undefined) {
      const d = changes.discount;
      if (typeof d !== "object" || d === null || !discountValid(fee, d)) return { ok: false, problem: "failed" };
      c.discount = { pct: d.pct, off: d.off, reason: d.reason };
    }
    if (changes.details !== undefined) {
      const d = changes.details;
      if (typeof d !== "object" || d === null || typeof d.parent_name !== "string" || typeof d.child_first_name !== "string" || typeof d.age_band !== "string") {
        return { ok: false, problem: "failed" };
      }
      c.details = { parent_name: d.parent_name, child_first_name: d.child_first_name, age_band: d.age_band };
    }
    const me = await myClass(batchId);
    if (!me) return { ok: false, problem: "failed" };
    const { data, error } = await me.supabase.rpc("student_save", { p_enrollment: enrollmentId, p_changes: c, p_allow_over: allowOver === true });
    if (error) return { ok: false, problem: "failed" };
    const r = data as { ok: boolean; problem?: string; first?: string; live?: number; capacity?: number };
    if (!r.ok) {
      if (r.problem === "marks" && r.first) return { ok: false, problem: "marks", first: r.first };
      if (r.problem === "over") return { ok: false, problem: "over", live: r.live ?? 0, capacity: r.capacity ?? 0 };
      return { ok: false, problem: "failed" };
    }
    refresh(me.page.page_code, batchId);
    if (c.joined_on !== undefined || c.days !== undefined || c.status !== undefined) revalidatePath("/host/attendance");
    return { ok: true };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

export async function deleteStudent(batchId: string, studentId: string) {
  if (!UUID.test(studentId) || !UUID.test(batchId)) return { ok: false };
  return call("student_delete", { p_student: studentId }, batchId);
}

export async function revokeInvite(batchId: string, studentId: string) {
  if (!UUID.test(studentId) || !UUID.test(batchId)) return { ok: false };
  return call("roster_invite_revoke", { p_student: studentId }, batchId);
}

export type InviteLink = { ok: true; url: string; whatsapp: string; text: string } | Fail<"paused" | "busy" | "confirmed">;

/**
 * A fresh invite link for one student (the old one stops working) + the WhatsApp message in the chosen language.
 * The link reveals only the class name + the host's first name before sign-in.
 */
export async function makeInvite(batchId: string, studentId: string, lang: "en" | "hi"): Promise<InviteLink> {
  try {
    if (!invitesOn()) return { ok: false, problem: "paused" };
    if (!UUID.test(studentId) || !UUID.test(batchId) || (lang !== "en" && lang !== "hi")) return { ok: false, problem: "failed" };
    const me = await myClass(batchId);
    if (!me) return { ok: false, problem: "signed_out" };
    const [{ data: student }, { data: batch }, account] = await Promise.all([
      me.supabase.from("student").select("parent_name, parent_phone, child_first_name").eq("id", studentId).maybeSingle(),
      me.supabase.from("batch").select("name").eq("id", batchId).maybeSingle(),
      accountOrGuest(),
    ]);
    if (!student || !batch) return { ok: false, problem: "failed" };
    const { data, error } = await me.supabase.rpc("roster_invite_create", { p_student: studentId });
    if (error) return { ok: false, problem: error.code === "54000" ? "busy" : error.code === "55000" ? "confirmed" : "failed" };
    const row = (Array.isArray(data) ? data[0] : data) as { token: string } | undefined;
    if (!row) return { ok: false, problem: "failed" };
    const url = `${await appOrigin()}/join/${row.token}`;
    const t = await getTranslations({ locale: lang, namespace: "roster.inviteText" as const });
    const s = student as { parent_name: string | null; parent_phone: string; child_first_name: string | null };
    const host = account?.profile.full_name?.trim().split(/\s+/)[0] ?? "";
    const hello = s.parent_name ? t("helloName", { name: s.parent_name }) : t("hello");
    const who = s.child_first_name ? t("child", { child: s.child_first_name }) : t("you");
    const text = t("body", { hello, who, batch: (batch as { name: string }).name, page: me.page.name, host, url });
    return { ok: true, url, text, whatsapp: whatsappMessaging.whatsappLink(text, s.parent_phone) };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

/**
 * PREVIEW TEST TOOL (Aditya's test 11). Refused unless VERCEL_ENV === 'preview' AND ROSTER_TEST_TOOLS=on, checked
 * here on the server. Moves the left_on of this host's own students who have left back 91 days, then runs the same
 * purge the nightly job runs. Both steps are audit-logged with counts.
 */
export async function runRetentionTest(): Promise<{ ok: true; moved: number; purged: number; attendance: number; notices: number; messages: number } | { ok: false }> {
  try {
    if (!testToolsOn()) return { ok: false };
    const account = await accountOrGuest();
    const me = await myClass(null);
    if (!account || !me) return { ok: false };
    const db = createSupabaseAdmin();
    const moved = await db.rpc("system_test_backdate_left", { p_owner: account.profile.id });
    if (moved.error) return { ok: false };
    // S6a: the attendance rows of these leavers that the clean-up is about to delete (listed for Aditya's test 16).
    const att = await db.rpc("system_test_left_attendance", { p_owner: account.profile.id });
    if (att.error) return { ok: false };
    // S6b: and their parents' notices.
    const nts = await db.rpc("system_test_left_notices", { p_owner: account.profile.id });
    if (nts.error) return { ok: false };
    // S8: and the rows of host messages addressed to them.
    const msgs = await db.rpc("system_test_left_messages", { p_owner: account.profile.id });
    if (msgs.error) return { ok: false };
    const purged = await db.rpc("system_purge_left_students");
    if (purged.error) return { ok: false };
    refresh(me.page.page_code);
    return { ok: true, moved: Number(moved.data ?? 0), purged: Number(purged.data ?? 0), attendance: Number(att.data ?? 0), notices: Number(nts.data ?? 0), messages: Number(msgs.data ?? 0) };
  } catch {
    return { ok: false };
  }
}

export type TimeChangeResult = { ok: true; removed: boolean; usualStart: string; usualEnd: string } | Fail<"invalid">;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** S6d: this batch at a different time on one date only (today … +60, a class day). The usual time removes it. */
export async function changeTimeOnce(batchId: string, date: string, startTime: string, endTime: string): Promise<TimeChangeResult> {
  try {
    if (!UUID.test(batchId) || !ISO_DAY.test(date) || !HHMM.test(startTime) || !HHMM.test(endTime) || endTime <= startTime) return { ok: false, problem: "invalid" };
    const me = await myClass(batchId);
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("batch_time_change_set", { p_batch: batchId, p_date: date, p_start: startTime, p_end: endTime });
    if (error) return { ok: false, problem: error.code === "22023" ? "invalid" : "failed" };
    const r = data as { removed?: boolean; usual_start?: string; usual_end?: string };
    pushTrialChangesLater(me.uid);
    refresh(me.page.page_code, batchId);
    return { ok: true, removed: r.removed === true, usualStart: r.usual_start ?? "", usualEnd: r.usual_end ?? "" };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

export async function removeTimeChange(batchId: string, date: string): Promise<{ ok: boolean }> {
  if (!UUID.test(batchId) || !ISO_DAY.test(date)) return { ok: false };
  return call("batch_time_change_remove", { p_batch: batchId, p_date: date }, batchId, true);
}

export type CancelResult = { ok: true; extraRemoved?: boolean; still?: { start: string; end: string; picked: boolean }[] } | Fail<"invalid" | "marked">;

/** S8: no class on one date (today … +60, a class day). Refused once someone is marked for that day. */
export async function cancelOnce(batchId: string, date: string): Promise<CancelResult> {
  try {
    if (!UUID.test(batchId) || !ISO_DAY.test(date)) return { ok: false, problem: "invalid" };
    const me = await myClass(batchId);
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("batch_cancel_set", { p_batch: batchId, p_date: date });
    if (error) return { ok: false, problem: error.code === "22023" ? "invalid" : error.code === "55006" ? "marked" : "failed" };
    pushTrialChangesLater(me.uid);
    refresh(me.page.page_code, batchId);
    revalidatePath("/activities", "layout");
    // S10b: on an extra-class date "Class cancelled" removes the extra class.
    // S13c: only the normal class goes; second classes that are still on come back so the screen can say so.
    const r = data as { extra_removed?: boolean; slots?: { start: string; end: string; picked: boolean }[] } | null;
    return { ok: true, extraRemoved: r?.extra_removed === true, still: r?.slots ?? [] };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

/** S8: Undo a cancelled date ("Remove" under Coming up). Sends nothing by itself. */
export async function removeCancel(batchId: string, date: string): Promise<{ ok: boolean }> {
  if (!UUID.test(batchId) || !ISO_DAY.test(date)) return { ok: false };
  return call("batch_cancel_remove", { p_batch: batchId, p_date: date }, batchId, true);
}


export type ExtraResult = { ok: true; date: string } | Fail<"invalid" | "taken" | "times" | "marked" | "overlap">;

/**
 * S10b: one extra class on one date (today … +14, IST); the batch's weekdays never change. Refuses a date the batch
 * already runs ("taken").
 */
export async function addExtraClass(batchId: string, date: string, start: string, end: string): Promise<ExtraResult> {
  try {
    if (!UUID.test(batchId) || !ISO_DAY.test(date)) return { ok: false, problem: "invalid" };
    if (!HHMM.test(start) || !HHMM.test(end) || end <= start) return { ok: false, problem: "times" };
    const me = await myClass(batchId);
    if (!me) return { ok: false, problem: "signed_out" };
    const { error } = await me.supabase.rpc("host_extra_session_create", { p_batch: batchId, p_date: date, p_start: start, p_end: end });
    if (error) return { ok: false, problem: error.code === "23505" ? "taken" : error.code === "23P01" ? "overlap" : error.code === "22023" ? (error.message === "bad times" ? "times" : "invalid") : "failed" };
    pushTrialChangesLater(me.uid);
    refresh(me.page.page_code, batchId);
    revalidatePath("/host/attendance", "layout");
    revalidatePath("/activities", "layout");
    return { ok: true, date };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

/** S10b: remove an extra class ("Remove" under Coming up). Refused once anyone is marked that day. */
export async function removeExtraClass(batchId: string, id: string): Promise<ExtraResult> {
  try {
    if (!UUID.test(batchId) || !UUID.test(id)) return { ok: false, problem: "invalid" };
    const me = await myClass(batchId);
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("host_extra_session_remove", { p_id: id });
    if (error) return { ok: false, problem: error.code === "55006" ? "marked" : "failed" };
    pushTrialChangesLater(me.uid);
    refresh(me.page.page_code, batchId);
    revalidatePath("/host/attendance", "layout");
    revalidatePath("/activities", "layout");
    return { ok: true, date: String((data as { date?: string } | null)?.date ?? "") };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

export type SlotResult = { ok: true } | Fail<"invalid" | "times" | "overlap" | "full" | "pick" | "off">;

/**
 * S13c: one more class on one date, beside the normal one (students = null: the whole batch), or a class for chosen
 * students only. The database checks the owner, Scheduling On, the date, overlaps and at most 2 a day.
 */
export async function addSecondClass(batchId: string, date: string, start: string, end: string, students: string[] | null): Promise<SlotResult> {
  try {
    if (!UUID.test(batchId) || !ISO_DAY.test(date)) return { ok: false, problem: "invalid" };
    if (!HHMM.test(start) || !HHMM.test(end) || end <= start) return { ok: false, problem: "times" };
    if (students !== null && (!Array.isArray(students) || students.length < 1 || students.length > 200 || !students.every((x) => UUID.test(x)))) return { ok: false, problem: "pick" };
    const me = await myClass(batchId);
    if (!me) return { ok: false, problem: "signed_out" };
    const { error } = await me.supabase.rpc("host_extra_slot_create", { p_batch: batchId, p_date: date, p_start: start, p_end: end, p_enrollments: students });
    if (error) {
      const problem = error.code === "23P01" ? "overlap" : error.code === "54000" ? "full" : error.message === "tool off" ? "off" : error.message === "bad times" ? "times" : error.code === "22023" ? "invalid" : "failed";
      return { ok: false, problem };
    }
    refresh(me.page.page_code, batchId);
    revalidatePath("/host/attendance", "layout");
    revalidatePath("/activities", "layout");
    return { ok: true };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

/** S13c: remove a second class (refused once anyone is marked in it). `to` = its chosen students (null = whole batch). */
export async function removeSecondClass(batchId: string, slotId: string): Promise<{ ok: true; date: string; start: string; end: string; to: string[] | null } | Fail<"invalid" | "marked">> {
  try {
    if (!UUID.test(batchId) || !UUID.test(slotId)) return { ok: false, problem: "invalid" };
    const me = await myClass(batchId);
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("host_extra_slot_remove", { p_slot: slotId });
    if (error) return { ok: false, problem: error.code === "55006" ? "marked" : "failed" };
    refresh(me.page.page_code, batchId);
    revalidatePath("/host/attendance", "layout");
    revalidatePath("/activities", "layout");
    const r = data as { date: string; start: string; end: string; to: string[] | null };
    return { ok: true, date: r.date, start: r.start, end: r.end, to: r.to };
  } catch {
    return { ok: false, problem: "failed" };
  }
}
