"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadAdminGate } from "@/lib/admin/session";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;
const REASONS = ["child_name", "flat_phone", "other"] as const;

/**
 * S10c Part H · delete one "What are you looking for?" text (pre-launch demand scrub). The gate is re-checked here;
 * the database re-checks role + aal2 + fresh authenticator code and writes audit_log (demand.deleted + reason code).
 */
export async function adminDemandDelete(form: FormData) {
  const id = String(form.get("id") ?? "");
  const reason = String(form.get("reason") ?? "");
  if (!UUID.test(id) || !(REASONS as readonly string[]).includes(reason)) redirect("/admin/demand?e=reason");
  if ((await loadAdminGate()).gate !== "ok") redirect("/admin/demand?e=1");
  const { error } = await (await createSupabaseServer()).rpc("admin_demand_delete", { p_id: id, p_reason: reason });
  revalidatePath("/admin/demand");
  redirect(error ? "/admin/demand?e=1" : "/admin/demand?ok=deleted");
}
