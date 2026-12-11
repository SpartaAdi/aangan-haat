"use server";

import { revalidatePath } from "next/cache";
import { accountOrGuest } from "@/lib/auth/guard";
import { pushNoticeLater } from "@/lib/push/send";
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

// ---------------------------------------------------------------------------
// S6b · Parent notices and absence reasons (the database checks the caller is the linked parent, and the windows)
// ---------------------------------------------------------------------------
const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = ["late", "absent", "leave"] as const;
const REASON_KEYS = ["sick", "travel", "other"] as const;
type Kind = (typeof KINDS)[number];
type ReasonKey = (typeof REASON_KEYS)[number];

export type SentNotice = { id: string; kind: Kind; from: string; to: string; reason: ReasonKey | null; seen: boolean };
export type SendResult = { ok: true; notice: SentNotice; phone: string | null } | { ok: false };

/**
 * Running late / Absent today (today) or On leave (from–to). Sending the same kind again replaces it. With a page
 * code, also returns the host's WhatsApp number under the S4 page_contact rules (live page, 40 a day) — fetched on
 * this tap, never part of the page — for "Also tell {host} on WhatsApp".
 */
export async function sendNotice(
  enrollmentId: string,
  kind: Kind,
  from: string,
  to: string | null,
  reason: ReasonKey | null,
  pageCode: string | null,
): Promise<SendResult> {
  try {
    if (!UUID.test(enrollmentId) || !KINDS.includes(kind) || !DATE.test(from) || (to !== null && !DATE.test(to))) return { ok: false };
    if (reason !== null && !REASON_KEYS.includes(reason)) return { ok: false };
    if (pageCode !== null && !/^[a-z0-9]{6}$/i.test(pageCode)) return { ok: false };
    const account = await accountOrGuest();
    if (!account) return { ok: false };
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("notice_send", { p_enrollment: enrollmentId, p_kind: kind, p_from: from, p_to: to, p_reason: reason });
    if (error) return { ok: false };
    // S8: one phone alert to the host per notice (never the reason); a replaced notice keeps its id → no repeat.
    pushNoticeLater(account.profile.id, (data as SentNotice).id);
    let phone: string | null = null;
    if (pageCode) {
      const c = await supabase.rpc("page_contact", { p_code: pageCode });
      phone = c.error ? null : ((c.data as string | null) ?? null);
    }
    return { ok: true, notice: data as SentNotice, phone };
  } catch {
    return { ok: false };
  }
}

/** "I'm coming after all" / Cancel leave (late / absent until the class ends; leave: the days not yet passed). */
export async function cancelNotice(id: string): Promise<boolean> {
  try {
    if (!UUID.test(id)) return false;
    if (!(await accountOrGuest())) return false;
    const { error } = await (await createSupabaseServer()).rpc("notice_cancel", { p_id: id });
    return !error;
  } catch {
    return false;
  }
}

/** The parent adds or clears (null) a reason on their own child's absence (30 days; never over the host's reason). */
export async function setAbsenceReason(attendanceId: string, reason: ReasonKey | null): Promise<boolean> {
  try {
    if (!UUID.test(attendanceId) || (reason !== null && !REASON_KEYS.includes(reason))) return false;
    if (!(await accountOrGuest())) return false;
    const { error } = await (await createSupabaseServer()).rpc("attendance_parent_reason", { p_attendance: attendanceId, p_reason: reason });
    return !error;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// S7 · "I've paid" (or undo) — only an unpaid due of the parent's own linked child (checked in SQL).
// ---------------------------------------------------------------------------
export async function saidPaid(dueId: string, said: boolean): Promise<boolean> {
  try {
    if (!UUID.test(dueId) || typeof said !== "boolean") return false;
    if (!(await accountOrGuest())) return false;
    const { data, error } = await (await createSupabaseServer()).rpc("due_parent_paid", { p_due: dueId, p_said: said });
    if (error) return false;
    return (data as { ok: boolean }).ok === true;
  } catch {
    return false;
  }
}
