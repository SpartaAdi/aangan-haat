"use server";

import { revalidatePath } from "next/cache";
import { loadAdminGate } from "@/lib/admin/session";
import { adminST as ts, adminT as t } from "@/lib/admin/t";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REFUSED = ["empty", "long", "limit", "gone"] as const;
type Result = { ok: true } | { ok: false; message: string };

/**
 * S13g2 · private notes on a complaint. The person never sees them (only how many, in Download my data). The database
 * re-checks role + aal2 + fresh code, cleans the words and logs grievance.noted / note_deleted with the complaint's id.
 */
export async function adminGrievanceNoteAdd(id: string, body: string): Promise<Result> {
  if (!UUID.test(String(id))) return { ok: false, message: t("common.failed") };
  if ((await loadAdminGate()).gate !== "ok") return { ok: false, message: t("common.notAdmin") };
  const { data, error } = await (await createSupabaseServer()).rpc("admin_grievance_note_add", { p_id: id, p_body: String(body ?? "") });
  if (error) return { ok: false, message: error.code === "42501" ? t("common.notAdmin") : t("common.failed") };
  const refused = REFUSED.find((x) => x === data);
  if (refused) return { ok: false, message: ts(`grievances.notes.${refused}`) };
  if (data !== "ok") return { ok: false, message: t("common.failed") };
  revalidatePath("/admin/grievances");
  return { ok: true };
}

export async function adminGrievanceNoteDelete(id: string): Promise<Result> {
  if (!UUID.test(String(id))) return { ok: false, message: t("common.failed") };
  if ((await loadAdminGate()).gate !== "ok") return { ok: false, message: t("common.notAdmin") };
  const { error } = await (await createSupabaseServer()).rpc("admin_grievance_note_delete", { p_note: id });
  if (error) return { ok: false, message: error.code === "42501" ? t("common.notAdmin") : t("common.failed") };
  revalidatePath("/admin/grievances");
  return { ok: true };
}
