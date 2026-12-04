"use server";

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

async function myClass() {
  if (!(await accountOrGuest())) return null;
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") return null;
  return { supabase, page };
}

function refresh(code: string, batchId?: string) {
  revalidatePath("/host");
  revalidatePath("/host/batches");
  if (batchId) revalidatePath(`/host/batches/${batchId}`);
  revalidatePath(`/p/${code}`, "layout");
}

export async function saveBatch(id: string | null, draft: BatchDraft): Promise<{ ok: true; id: string } | Fail<"invalid" | "too_many">> {
  try {
    if (id !== null && !UUID.test(id)) return { ok: false, problem: "invalid" };
    if (batchProblem(draft)) return { ok: false, problem: "invalid" };
    const me = await myClass();
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("batch_save", {
      p_business: me.page.id,
      p_id: id,
      p: { name: draft.name.trim(), days: draft.days, start: draft.start, end: draft.end, age_band: draft.age_band, capacity: draft.capacity, fee: draft.fee, cycle: draft.cycle },
    });
    if (error) return { ok: false, problem: error.code === "54000" ? "too_many" : error.code === "22023" || error.code === "23514" ? "invalid" : "failed" };
    refresh(me.page.page_code, String(data));
    return { ok: true, id: String(data) };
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

export async function addStudents(batchId: string, rows: AddRow[], allowOver: boolean): Promise<AddResult> {
  try {
    if (!UUID.test(batchId) || !Array.isArray(rows) || rows.length < 1 || rows.length > 60) return { ok: false, problem: "invalid" };
    const me = await myClass();
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("roster_add", { p_batch: batchId, p_rows: rows, p_allow_over: allowOver === true });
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

export async function setStatus(batchId: string, enrollmentId: string, status: "trial" | "active" | "left") {
  if (!UUID.test(enrollmentId) || !UUID.test(batchId) || !["trial", "active", "left"].includes(status)) return { ok: false };
  return call("enrollment_set_status", { p_enrollment: enrollmentId, p_status: status }, batchId);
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
export async function runRetentionTest(): Promise<{ ok: true; moved: number; purged: number } | { ok: false }> {
  try {
    if (!testToolsOn()) return { ok: false };
    const account = await accountOrGuest();
    const me = await myClass();
    if (!account || !me) return { ok: false };
    const db = createSupabaseAdmin();
    const moved = await db.rpc("system_test_backdate_left", { p_owner: account.profile.id });
    if (moved.error) return { ok: false };
    const purged = await db.rpc("system_purge_left_students");
    if (purged.error) return { ok: false };
    refresh(me.page.page_code);
    return { ok: true, moved: Number(moved.data ?? 0), purged: Number(purged.data ?? 0) };
  } catch {
    return { ok: false };
  }
}
