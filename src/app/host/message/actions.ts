"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPages } from "@/lib/host/load";
import { MESSAGE_KINDS, MESSAGE_MAX, type MessageKind } from "@/lib/message/compose";
import { pushMessageLater, pushTrialChangesLater } from "@/lib/push/send";
import { createSupabaseServer } from "@/lib/supabase/server";
import { HOLIDAY_COOKIE } from "@/lib/trials/rules";

const UUID = /^[0-9a-f-]{36}$/i;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** One parent who isn't on Aangan: first names and the last 4 digits only; the link fetches the number on tap. */
export type WaRow = { e: string; parent: string | null; child: string | null; tail: string; href: string };
export type SendResult =
  | { ok: true; app: number; whatsapp: WaRow[] }
  | { ok: false; problem: "invalid" | "nobody" | "busy" | "failed" | "signed_out" };

/** R2a: the page the screen showed, one of hers: "All my classes" never means another page's parents. */
async function myClassPage(id: string) {
  const account = await accountOrGuest();
  if (!account) return null;
  const supabase = await createSupabaseServer();
  const page = (await loadMyPages(supabase)).find((p) => p.id === id && p.type === "class");
  if (!page) return null;
  return { account, supabase, page };
}

/**
 * S8 · Message step 3. Parents on the app: updates corner + a phone alert (server-side, after the reply). Everyone
 * else comes back as per-parent "Send on WhatsApp" rows. 20 messages a day per host (the database counts).
 */
export async function sendMessage(input: { page: string; batch: string | null; enrollments: string[] | null; kind: MessageKind; body: string }): Promise<SendResult> {
  const body = input.body.trim();
  if (!MESSAGE_KINDS.includes(input.kind) || !body || body.length > MESSAGE_MAX) return { ok: false, problem: "invalid" };
  if (input.batch !== null && !UUID.test(input.batch)) return { ok: false, problem: "invalid" };
  if (input.enrollments !== null && (!input.batch || !input.enrollments.length || input.enrollments.length > 200 || !input.enrollments.every((e) => UUID.test(e))))
    return { ok: false, problem: "invalid" };
  try {
    const me = await myClassPage(input.page);
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("message_send", {
      p_business: me.page.id,
      p_batch: input.batch,
      p_enrollments: input.enrollments,
      p_kind: input.kind,
      p_body: body,
    });
    if (error) return { ok: false, problem: error.code === "54000" ? "busy" : error.code === "22023" && /nobody/.test(error.message) ? "nobody" : error.code === "22023" ? "invalid" : "failed" };
    const r = data as { id: string; app: number; whatsapp: Omit<WaRow, "href">[] };
    pushMessageLater(me.account.profile.id, r.id);
    revalidatePath("/updates");
    return {
      ok: true,
      app: r.app,
      whatsapp: r.whatsapp.map((w) => ({ ...w, href: `/api/message-wa?m=${r.id}&e=${w.e}` })),
    };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

export type HolidayResult = { ok: true; days: number; /** S13c: second classes removed too. */ slots: number } | { ok: false; problem: "invalid" | "failed" | "signed_out" };

/** S8 · Holiday: from … to (≤ 30 days) for one batch, or all batches of this page (batch = null). */
export async function setHoliday(pageId: string, batch: string | null, from: string, to: string): Promise<HolidayResult> {
  if ((batch !== null && !UUID.test(batch)) || !ISO_DAY.test(from) || !ISO_DAY.test(to)) return { ok: false, problem: "invalid" };
  try {
    const me = await myClassPage(pageId);
    if (!me) return { ok: false, problem: "signed_out" };
    const { data, error } = await me.supabase.rpc("batch_holiday_set", { p_business: me.page.id, p_batch: batch, p_from: from, p_to: to });
    if (error) return { ok: false, problem: error.code === "22023" ? "invalid" : "failed" };
    pushTrialChangesLater(me.account.profile.id);
    // S13g1: this flow never leaves the screen, so the page behind it learns the dates here (a class id and two dates,
    // 1 minute) and shows "1 person has a free trial during this holiday" itself: no browser code.
    (await cookies()).set(HOLIDAY_COOKIE, `${batch ?? "all"}.${from}.${to}`, { path: "/host/message", httpOnly: true, sameSite: "lax", secure: Boolean(process.env.VERCEL), maxAge: 60 });
    revalidatePath("/host/today");
    revalidatePath("/host/batches", "layout");
    revalidatePath("/host/students");
    revalidatePath("/activities", "layout");
    const r = data as { days?: number; slots?: number } | null;
    return { ok: true, days: Number(r?.days ?? 0), slots: Number(r?.slots ?? 0) };
  } catch {
    return { ok: false, problem: "failed" };
  }
}
