"use server";

import type { DayTimes } from "@/lib/roster/format";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { accountOrGuest } from "@/lib/auth/guard";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { loadMyPage } from "@/lib/host/load";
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

async function myClass() {
  if (!(await accountOrGuest())) return null;
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") return null;
  return { supabase, page };
}

function refresh(code: string, batchId?: string) {
  revalidatePath("/host");
  revalidatePath("/host/today");
  revalidatePath("/host/batches");
  if (batchId) revalidatePath(`/host/batches/${batchId}`);
  revalidatePath(`/p/${code}`, "layout");
}

export type SaveBatchResult =
  | { ok: true; id: string; reset: number }
  | { ok: false; problem: "over"; live: number; capacity: number }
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
    const me = await myClass();
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("batch_save_v2", {
      p_business: me.page.id,
      p_id: id,
      p: { name: draft.name.trim(), days: draft.days, start: draft.start, end: draft.end, age_band: draft.age_band, capacity: draft.capacity, fee: draft.fee, cycle: draft.cycle, allow_over: allowOver === true },
    });
    if (error) return { ok: false, problem: error.code === "54000" ? "too_many" : error.code === "22023" || error.code === "23514" ? "invalid" : "failed" };
    const r = data as { ok: boolean; id?: string; reset?: number; problem?: string; live?: number; capacity?: number };
    if (!r.ok) return { ok: false, problem: "over", live: r.live ?? 0, capacity: r.capacity ?? 0 };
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
    const me = await myClass();
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("batch_archive", { p_batch: id });
    if (error) return { ok: false, problem: "failed" };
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
    const me = await myClass();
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

async function call(fn: string, args: Record<string, unknown>, batchId?: string): Promise<{ ok: boolean }> {
  try {
    const me = await myClass();
    if (!me) return { ok: false };
    const { error } = await me.supabase.rpc(fn, args);
    if (error) return { ok: false };
    refresh(me.page.page_code, batchId);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/** S6c: change a child's joining date. Later than a saved mark is refused (Aditya: block) → the first marked day. */
export async function setJoined(batchId: string, enrollmentId: string, date: string): Promise<{ ok: true } | { ok: false; problem: "marks"; first: string } | { ok: false; problem: "failed" }> {
  try {
    if (!UUID.test(batchId) || !UUID.test(enrollmentId) || !ISO_DAY.test(date)) return { ok: false, problem: "failed" };
    const me = await myClass();
    if (!me) return { ok: false, problem: "failed" };
    const { data, error } = await me.supabase.rpc("enrollment_set_joined", { p_enrollment: enrollmentId, p_date: date });
    if (error) return { ok: false, problem: "failed" };
    const r = data as { ok: boolean; problem?: string; first?: string };
    if (!r.ok) return r.problem === "marks" && r.first ? { ok: false, problem: "marks", first: r.first } : { ok: false, problem: "failed" };
    refresh(me.page.page_code, batchId);
    revalidatePath("/host/attendance");
    return { ok: true };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

export async function setStatus(batchId: string, enrollmentId: string, status: "trial" | "active" | "left") {
  if (!UUID.test(enrollmentId) || !UUID.test(batchId) || !["trial", "active", "left"].includes(status)) return { ok: false };
  return call("enrollment_set_status", { p_enrollment: enrollmentId, p_status: status }, batchId);
}

export type SetDaysResult = { ok: true } | { ok: false; problem: "over"; live: number; capacity: number } | { ok: false; problem: "failed" };

/** A student's own days, from today (India). Past attendance keeps the days that were in force then. */
export async function setDays(batchId: string, enrollmentId: string, days: number[], allowOver: boolean): Promise<SetDaysResult> {
  try {
    if (!UUID.test(enrollmentId) || !UUID.test(batchId) || !Array.isArray(days) || days.length < 1 || days.length > 7 || !days.every((d) => Number.isInteger(d) && d >= 1 && d <= 7)) {
      return { ok: false, problem: "failed" };
    }
    const me = await myClass();
    if (!me) return { ok: false, problem: "failed" };
    const { data, error } = await me.supabase.rpc("enrollment_days_set", { p_enrollment: enrollmentId, p_days: days, p_allow_over: allowOver === true });
    if (error) return { ok: false, problem: "failed" };
    const r = data as { ok: boolean; live?: number; capacity?: number };
    if (!r.ok) return { ok: false, problem: "over", live: r.live ?? 0, capacity: r.capacity ?? 0 };
    refresh(me.page.page_code, batchId);
    return { ok: true };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

export async function setDiscount(batchId: string, enrollmentId: string, fee: number, pct: number | null, off: number | null, reason: string | null) {
  if (!UUID.test(enrollmentId) || !UUID.test(batchId) || !discountValid(fee, { pct, off, reason })) return { ok: false };
  return call("enrollment_set_discount", { p_enrollment: enrollmentId, p_pct: pct, p_off: off, p_reason: reason }, batchId);
}

export async function updateStudent(batchId: string, studentId: string, parentName: string, childName: string, ageBand: string) {
  if (!UUID.test(studentId) || !UUID.test(batchId)) return { ok: false };
  return call("student_update", { p_student: studentId, p_parent_name: parentName, p_child_first_name: childName, p_age_band: ageBand }, batchId);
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
    const me = await myClass();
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
export async function runRetentionTest(): Promise<{ ok: true; moved: number; purged: number; attendance: number; notices: number } | { ok: false }> {
  try {
    if (!testToolsOn()) return { ok: false };
    const account = await accountOrGuest();
    const me = await myClass();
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
    const purged = await db.rpc("system_purge_left_students");
    if (purged.error) return { ok: false };
    refresh(me.page.page_code);
    return { ok: true, moved: Number(moved.data ?? 0), purged: Number(purged.data ?? 0), attendance: Number(att.data ?? 0), notices: Number(nts.data ?? 0) };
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
    const me = await myClass();
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("batch_time_change_set", { p_batch: batchId, p_date: date, p_start: startTime, p_end: endTime });
    if (error) return { ok: false, problem: error.code === "22023" ? "invalid" : "failed" };
    const r = data as { removed?: boolean; usual_start?: string; usual_end?: string };
    refresh(me.page.page_code, batchId);
    return { ok: true, removed: r.removed === true, usualStart: r.usual_start ?? "", usualEnd: r.usual_end ?? "" };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

export async function removeTimeChange(batchId: string, date: string): Promise<{ ok: boolean }> {
  if (!UUID.test(batchId) || !ISO_DAY.test(date)) return { ok: false };
  return call("batch_time_change_remove", { p_batch: batchId, p_date: date }, batchId);
}
