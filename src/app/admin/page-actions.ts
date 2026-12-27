"use server";

import { revalidatePath } from "next/cache";
import { SupabaseStorageAdapter } from "@/lib/adapters/storage/supabase";
import { loadAdminGate } from "@/lib/admin/session";
import { runPhotoWork } from "@/lib/host/photo-files";
import { PAGE_REASONS, PHOTO_REASONS, type PageReason, type PhotoReason } from "@/lib/host/rules";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServer } from "@/lib/supabase/server";
import { HIDE_REASONS, type HideReason } from "@/lib/trust/rules";

/**
 * Admin actions for S4 (photos, pages). The gate is re-checked here; the database re-checks role +
 * aal2 + fresh TOTP inside each function and writes audit_log there.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Result = { ok: true } | { ok: false; problem: "not_admin" | "need_note" | "resume_blocked" | "failed" };

async function gateOk() {
  return (await loadAdminGate()).gate === "ok";
}

/** After the database decided: move (approve) or delete (reject) the files now; leftovers → nightly job. */
async function filesNow(photoId: string) {
  try {
    const db = createSupabaseAdmin();
    await runPhotoWork(db, new SupabaseStorageAdapter(db), photoId);
  } catch {
    // nightly job
  }
}

export async function adminPhotoDecide(input: { id: string; decision: "approve" | "ok" | "reject"; reason?: string; note?: string }): Promise<Result> {
  const { id, decision } = input;
  if (!UUID.test(String(id)) || !["approve", "ok", "reject"].includes(decision)) return { ok: false, problem: "failed" };
  const reason = decision === "reject" ? (input.reason as PhotoReason) : null;
  if (decision === "reject" && !(PHOTO_REASONS as readonly string[]).includes(String(reason))) return { ok: false, problem: "failed" };
  const note = reason === "other" ? String(input.note ?? "").trim().slice(0, 300) : "";
  if (reason === "other" && !note) return { ok: false, problem: "need_note" };
  if (!(await gateOk())) return { ok: false, problem: "not_admin" };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("admin_photo_decide", { p_photo: id, p_decision: decision, p_reason: reason, p_note: note || null });
  if (error) return { ok: false, problem: error.code === "42501" ? "not_admin" : "failed" };
  if (decision !== "ok") await filesNow(id);
  revalidatePath("/p", "layout");
  return { ok: true };
}

export async function adminSetPhotoReview(mode: "pre" | "post"): Promise<Result> {
  if (mode !== "pre" && mode !== "post") return { ok: false, problem: "failed" };
  if (!(await gateOk())) return { ok: false, problem: "not_admin" };
  const { error } = await (await createSupabaseServer()).rpc("admin_set_photo_review", { p_mode: mode });
  if (error) return { ok: false, problem: "failed" };
  revalidatePath("/admin/photos");
  return { ok: true };
}

/** R4a · "Page is fine": the yes to the page's words. Without it a new page can't go live (business_publish asks). */
export async function adminPageOk(id: string): Promise<Result> {
  if (!UUID.test(String(id))) return { ok: false, problem: "failed" };
  if (!(await gateOk())) return { ok: false, problem: "not_admin" };
  const { error } = await (await createSupabaseServer()).rpc("admin_page_ok", { p_business: id });
  if (error) return { ok: false, problem: error.code === "42501" ? "not_admin" : "failed" };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** S13e · the two switches. Off stops saving and showing in the database itself; nothing is deleted. */
export async function adminTrustSet(key: "ratings" | "recommendations", on: boolean): Promise<Result> {
  if ((key !== "ratings" && key !== "recommendations") || typeof on !== "boolean") return { ok: false, problem: "failed" };
  if (!(await gateOk())) return { ok: false, problem: "not_admin" };
  const { error } = await (await createSupabaseServer()).rpc("admin_trust_set", { p_key: key, p_on: on });
  if (error) return { ok: false, problem: error.code === "42501" ? "not_admin" : "failed" };
  revalidatePath("/", "layout");
  return { ok: true };
}

const TOOL_SWITCH = { levels: "admin_levels_set", families: "admin_families_set", events: "admin_events_set", competitions: "admin_competitions_set" } as const;

/** S13b · Levels and badges, or the families list (S13d1 events, S13d2 competitions): On / Off. Off stops saving and showing in the database itself; nothing is deleted. */
export async function adminToolSet(tool: keyof typeof TOOL_SWITCH, on: boolean): Promise<Result> {
  if (!Object.hasOwn(TOOL_SWITCH, tool) || typeof on !== "boolean") return { ok: false, problem: "failed" };
  if (!(await gateOk())) return { ok: false, problem: "not_admin" };
  const { error } = await (await createSupabaseServer()).rpc(TOOL_SWITCH[tool], { p_on: on });
  if (error) return { ok: false, problem: error.code === "42501" ? "not_admin" : "failed" };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** S13e · Hide / Show a page's stars. Ratings can't be edited or removed here. */
export async function adminStarsSet(input: { id: string; hide: boolean; reason?: string }): Promise<Result> {
  const { id, hide } = input;
  const reason = hide ? (input.reason as HideReason) : null;
  if (!UUID.test(String(id)) || typeof hide !== "boolean" || (hide && !(HIDE_REASONS as readonly string[]).includes(String(reason)))) return { ok: false, problem: "failed" };
  if (!(await gateOk())) return { ok: false, problem: "not_admin" };
  const { error } = await (await createSupabaseServer()).rpc("admin_stars_set", { p_business: id, p_hide: hide, p_reason: reason });
  if (error) return { ok: false, problem: error.code === "42501" ? "not_admin" : "failed" };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminPageStatus(input: { id: string; action: "pause" | "resume" | "unpublish"; reason?: string; note?: string }): Promise<Result> {
  const { id, action } = input;
  if (!UUID.test(String(id)) || !["pause", "resume", "unpublish"].includes(action)) return { ok: false, problem: "failed" };
  const reason = action === "resume" ? null : (input.reason as PageReason);
  if (action !== "resume" && !(PAGE_REASONS as readonly string[]).includes(String(reason))) return { ok: false, problem: "failed" };
  const note = String(input.note ?? "").trim().slice(0, 300);
  if (!(await gateOk())) return { ok: false, problem: "not_admin" };
  const { error } = await (await createSupabaseServer()).rpc("admin_page_status", { p_business: id, p_action: action, p_reason: reason, p_note: note || null });
  if (error) return { ok: false, problem: error.code === "42501" ? "not_admin" : error.code === "23514" ? "resume_blocked" : "failed" };
  revalidatePath("/admin/pages");
  revalidatePath("/p", "layout");
  return { ok: true };
}
