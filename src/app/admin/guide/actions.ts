"use server";

import { revalidatePath } from "next/cache";
import { loadAdminGate } from "@/lib/admin/session";
import { adminST as ts, adminT as t } from "@/lib/admin/t";
import { GUIDE_KEYS } from "@/lib/food/guide";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S13g2 Part C · save all 16 lines of the FSSAI guide as a new version. The database re-checks role + aal2 + fresh code,
 * the shape and the date (today or earlier, India time), and logs guide.saved with the version's number.
 */
export async function adminGuideSave(form: FormData): Promise<{ ok: boolean; message: string }> {
  if ((await loadAdminGate()).gate !== "ok") return { ok: false, message: t("common.notAdmin") };
  const side = (l: "en" | "hi") => Object.fromEntries(GUIDE_KEYS.map((k) => [k, String(form.get(`${l}.${k}`) ?? "")]));
  const { error } = await (await createSupabaseServer()).rpc("admin_guide_save", {
    p_guide: "fssai",
    p_words: { en: side("en"), hi: side("hi") },
    p_checked_on: String(form.get("checked_on") ?? "") || null,
  });
  if (error) return { ok: false, message: error.code === "42501" ? t("common.notAdmin") : error.code === "22023" ? ts("guide.incomplete") : t("common.failed") };
  revalidatePath("/admin/guide");
  revalidatePath("/host/food/fssai");
  return { ok: true, message: ts("guide.saved") };
}
