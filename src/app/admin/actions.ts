"use server";

import { createTranslator } from "next-intl";
import { revalidatePath } from "next/cache";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { SupabaseStorageAdapter } from "@/lib/adapters/storage/supabase";
import { auth } from "@/lib/auth/account";
import { allow } from "@/lib/auth/phone-guard";
import { isSixDigits } from "@/lib/admin/rules";
import { loadAdminGate } from "@/lib/admin/session";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isReason, NOTE_MAX, SIGNED_READ_SECONDS } from "@/lib/verification/rules";

/**
 * Admin server actions (S3a). Each one re-checks the gate here; the database checks role + aal2 +
 * a TOTP step < 12 h again inside every admin function, and writes audit_log there.
 */
type CodeResult = { ok: true } | { ok: false; problem: "wrong" | "busy" | "failed" };

type EmailResult = { ok: true } | { ok: false; problem: "invalid" | "taken" | "wrong" | "busy" | "failed" };
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;

/** Supabase names the authenticator entry after the account's email, so a phone-only admin adds one first. */
export async function adminEmailStart(email: string): Promise<EmailResult> {
  const s = await loadAdminGate();
  if (s.gate !== "enrol" || s.hasEmail || !s.userId) return { ok: false, problem: "failed" };
  const e = String(email ?? "").trim().toLowerCase();
  if (!EMAIL.test(e)) return { ok: false, problem: "invalid" };
  if (!(await allow("admin_email", `user:${s.userId}`, 5, 3600))) return { ok: false, problem: "busy" };
  const res = await auth().addEmailStart(e);
  if (res.ok) return { ok: true };
  return { ok: false, problem: res.reason === "email_taken" ? "taken" : res.reason === "rate_limited" ? "busy" : res.reason === "invalid_input" ? "invalid" : "failed" };
}

export async function adminEmailVerify(email: string, code: string): Promise<EmailResult> {
  const s = await loadAdminGate();
  if (s.gate !== "enrol" || s.hasEmail || !s.userId) return { ok: false, problem: "failed" };
  if (!isSixDigits(String(code ?? "").trim())) return { ok: false, problem: "wrong" };
  if (!(await allow("admin_email_code", `user:${s.userId}`, 10, 600))) return { ok: false, problem: "busy" };
  const res = await auth().addEmailVerify(String(email ?? "").trim().toLowerCase(), String(code).trim());
  if (res.ok) return { ok: true };
  return { ok: false, problem: res.reason === "wrong_code" || res.reason === "expired" ? "wrong" : res.reason === "rate_limited" ? "busy" : "failed" };
}

export async function adminEnrolStart(): Promise<{ ok: true; factorId: string; qr: string; secret: string } | { ok: false }> {
  const s = await loadAdminGate();
  if (s.gate !== "enrol") return { ok: false };
  const res = await auth().mfaEnrolStart();
  return res.ok ? res : { ok: false };
}

async function verify(factorId: string, code: string, userId: string): Promise<CodeResult> {
  if (!isSixDigits(code)) return { ok: false, problem: "wrong" };
  if (!(await allow("admin_totp", `user:${userId}`, 10, 600))) return { ok: false, problem: "busy" };
  const res = await auth().mfaVerify(factorId, code);
  if (res.ok) return { ok: true };
  return { ok: false, problem: res.reason === "wrong_code" ? "wrong" : res.reason === "rate_limited" ? "busy" : "failed" };
}

export async function adminEnrolVerify(factorId: string, code: string): Promise<CodeResult> {
  const s = await loadAdminGate();
  if (s.gate !== "enrol" || !s.userId || typeof factorId !== "string") return { ok: false, problem: "failed" };
  const res = await verify(factorId, String(code ?? "").trim(), s.userId);
  if (res.ok) {
    // The session is aal2 now (new cookies): log the enrolment as the admin.
    await (await createSupabaseServer()).rpc("admin_note_mfa", { p_action: "mfa.enrolled" });
    revalidatePath("/admin", "layout");
  }
  return res;
}

export async function adminCodeVerify(code: string): Promise<CodeResult> {
  const s = await loadAdminGate();
  if ((s.gate !== "code" && s.gate !== "ok") || !s.totpFactorId || !s.userId) return { ok: false, problem: "failed" };
  const res = await verify(s.totpFactorId, String(code ?? "").trim(), s.userId);
  if (res.ok) revalidatePath("/admin", "layout");
  return res;
}

type Row = { request_id: string; file_path: string | null; full_name: string | null; phone: string | null; locale: string | null; flat_no: string | null };

async function pendingRow(id: string): Promise<Row | null> {
  const supabase = await createSupabaseServer();
  const { data } = await supabase.rpc("admin_verification_list", { p_open: true });
  return ((data ?? []) as Row[]).find((r) => r.request_id === id) ?? null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A ≤ 2-minute link to the file, after a stated reason. Logged (who, which request, why); the link itself never is. */
export async function adminOpenFile(id: string, reason: string): Promise<{ ok: true; url: string } | { ok: false; problem: "not_admin" | "gone" | "failed" }> {
  if (!UUID.test(id)) return { ok: false, problem: "failed" };
  if ((await loadAdminGate()).gate !== "ok") return { ok: false, problem: "not_admin" };
  const row = await pendingRow(id);
  if (!row?.file_path) return { ok: false, problem: "gone" };
  // S12b F8: log first. If the audit row can't be written, no link is made (admin actions never bypass audit_log).
  const logged = await (await createSupabaseServer()).rpc("admin_file_opened", { p_request: id, p_reason: String(reason) });
  if (logged.error) return { ok: false, problem: "failed" };
  const link = await new SupabaseStorageAdapter().signedReadUrl("verification", row.file_path, SIGNED_READ_SECONDS);
  if (!link.ok) return { ok: false, problem: "failed" };
  return { ok: true, url: link.url };
}

/** S-AUDIT 2a · the full number of a person waiting on Flat checks or FSSAI. The database wants a listed reason and logs it. */
export async function adminShowPhone(kind: "flat_check" | "fssai", id: string, reason: string): Promise<{ ok: true; phone: string } | { ok: false }> {
  if (!UUID.test(String(id)) || (kind !== "flat_check" && kind !== "fssai")) return { ok: false };
  if ((await loadAdminGate()).gate !== "ok") return { ok: false };
  const { data, error } = await (await createSupabaseServer()).rpc("admin_contact_phone", { p_kind: kind, p_id: id, p_reason: String(reason) });
  const phone = ((data ?? []) as { phone: string }[])[0]?.phone.replace(/\D/g, "");
  if (error || !phone) return { ok: false };
  return { ok: true, phone: phone.replace(/^(91)(\d{5})(\d{5})$/, "+$1 $2 $3") };
}

export type DecideResult =
  | { ok: true; whatsapp: string | null }
  | { ok: false; problem: "not_admin" | "gone" | "delete_failed" | "save_failed" | "need_note" | "failed" };

/**
 * Approve or reject. Order matters: (1) delete the file through Storage; if that fails, stop —
 * nothing is saved. (2) Save the decision; the database refuses it while the file still exists.
 * If (2) fails after (1), the request stays in the queue and the same button works again.
 */
export async function adminDecide(input: { id: string; decision: "approved" | "rejected"; reason?: string; note?: string }): Promise<DecideResult> {
  const { id, decision } = input;
  if (!UUID.test(String(id)) || (decision !== "approved" && decision !== "rejected")) return { ok: false, problem: "failed" };
  const reason = decision === "rejected" ? input.reason : undefined;
  if (decision === "rejected" && !isReason(reason)) return { ok: false, problem: "failed" };
  const note = reason === "other" ? String(input.note ?? "").trim().slice(0, NOTE_MAX) : "";
  if (reason === "other" && !note) return { ok: false, problem: "need_note" };

  if ((await loadAdminGate()).gate !== "ok") return { ok: false, problem: "not_admin" };
  const row = await pendingRow(id);
  if (!row) return { ok: false, problem: "gone" };

  if (row.file_path) {
    const removed = await new SupabaseStorageAdapter().remove("verification", row.file_path);
    if (!removed.ok) return { ok: false, problem: "delete_failed" };
  }
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("admin_decide_verification", {
    p_request: id,
    p_decision: decision,
    p_reason: reason ?? null,
    p_note: note || null,
  });
  if (error) return { ok: false, problem: error.code === "42501" ? "not_admin" : "save_failed" };
  // No revalidate here: the row stays on screen with "file deleted ✓" + the WhatsApp button
  // until the admin clicks Close (which refreshes the queue).

  // Pre-filled WhatsApp message in the resident's language. No mobile → no button.
  const t = createTranslator({ locale: row.locale === "hi" ? "hi" : "en", messages: row.locale === "hi" ? hi : en, namespace: "flat" });
  const name = (row.full_name ?? "").split(/\s+/)[0] ?? "";
  const text =
    decision === "approved"
      ? t("wa.approved", { name, flat: row.flat_no ?? "" })
      : reason === "other"
        ? t("wa.rejectedNote", { name, note })
        : t("wa.rejected", { name, reason: t(`reason.${reason as "unclear" | "mismatch" | "wrong_document"}`) });
  let whatsapp: string | null = null;
  // The list has only the last 4 digits; the number for this message is opened here, and logged as that.
  const opened = row.phone ? await supabase.rpc("admin_contact_phone", { p_kind: "flat_decision", p_id: id, p_reason: "flat_decision" }) : null;
  const phone = ((opened?.data ?? []) as { phone: string }[])[0]?.phone;
  try {
    whatsapp = phone ? whatsappMessaging.whatsappLink(text, phone) : null;
  } catch {
    whatsapp = null;
  }
  return { ok: true, whatsapp };
}
