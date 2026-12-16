"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadAdminGate } from "@/lib/admin/session";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REASONS = ["not_found", "name_mismatch", "expired", "other"] as const;

/**
 * S11a · admin decides an FSSAI number after looking it up on FoSCoS by hand. The gate is re-checked here; the
 * database (admin_fssai_decide) re-checks role + aal2 + fresh TOTP, logs fssai_check and writes audit_log.
 */
export async function decideFssai(form: FormData): Promise<void> {
  const business = String(form.get("business") ?? "");
  const decision = String(form.get("decision") ?? "");
  const reason = String(form.get("reason") ?? "");
  const note = String(form.get("note") ?? "").trim().slice(0, 300);
  if (!UUID.test(business) || (decision !== "checked" && decision !== "rejected")) redirect("/admin/fssai?e=failed");
  if (decision === "rejected" && !(REASONS as readonly string[]).includes(reason)) redirect("/admin/fssai?e=failed");
  if (decision === "rejected" && reason === "other" && !note) redirect("/admin/fssai?e=needNote");
  if ((await loadAdminGate()).gate !== "ok") redirect("/admin");
  const { error } = await (await createSupabaseServer()).rpc("admin_fssai_decide", {
    p_business: business,
    p_decision: decision,
    p_reason: decision === "rejected" ? reason : null,
    p_note: decision === "rejected" && reason === "other" ? note : null,
  });
  if (error) redirect("/admin/fssai?e=failed");
  revalidatePath("/admin/fssai");
  redirect("/admin/fssai?ok=1");
}
