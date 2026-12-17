"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadAdminGate } from "@/lib/admin/session";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S13a Part 5 · admin edits to growth tips. The gate is re-checked here; the database re-checks role + aal2 + fresh
 * code inside each function and writes audit_log there (tip.published / tip.unpublished / tip.edited).
 */
const SLUG = /^[a-z0-9-]{3,40}$/;

function refresh() {
  revalidatePath("/admin/tips");
  revalidatePath("/host/tips");
  revalidatePath("/host/insights");
}

export async function adminTipStatus(form: FormData) {
  const slug = String(form.get("slug") ?? "");
  const publish = form.get("publish") === "1";
  if (!SLUG.test(slug) || (await loadAdminGate()).gate !== "ok") redirect("/admin/tips?e=1");
  const { error } = await (await createSupabaseServer()).rpc("admin_tip_status", { p_slug: slug, p_publish: publish });
  refresh();
  redirect(error ? "/admin/tips?e=1" : `/admin/tips?ok=${publish ? "published" : "unpublished"}`);
}

export async function adminTipSave(form: FormData) {
  const slug = String(form.get("slug") ?? "");
  if (!SLUG.test(slug) || (await loadAdminGate()).gate !== "ok") redirect("/admin/tips?e=1");
  const get = (k: string, max: number) => String(form.get(k) ?? "").trim().slice(0, max);
  const { error } = await (await createSupabaseServer()).rpc("admin_tip_save", {
    p_slug: slug,
    p_title_en: get("title_en", 80),
    p_body_en: get("body_en", 400),
    p_title_hi: get("title_hi", 80),
    p_body_hi: get("body_hi", 400),
  });
  refresh();
  redirect(error ? `/admin/tips/${slug}?e=1` : "/admin/tips?ok=saved");
}
