"use server";

import { redirect } from "next/navigation";
import { loadAdminGate } from "@/lib/admin/session";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIONS = new Set(["resume", "keep", "unpublish", "no_action"]);

/**
 * S12a Part 6: Resume / Keep paused / Unpublish / Close with no action. The gate is re-checked here; the database
 * re-checks role + aal2 + fresh TOTP, changes the page through the S4 page actions and writes audit_log.
 */
export async function adminReportDecide(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  const action = String(form.get("action") ?? "");
  if (!UUID.test(id) || !ACTIONS.has(action) || (await loadAdminGate()).gate !== "ok") redirect("/admin/reports?e=1");
  const { data, error } = await (await createSupabaseServer()).rpc("admin_page_report_decide", { p_report: id, p_action: action });
  if (error) redirect("/admin/reports?e=1");
  redirect(`/admin/reports?done=${Number(data ?? 0)}`);
}
