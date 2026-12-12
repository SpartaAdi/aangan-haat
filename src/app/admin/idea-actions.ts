"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadAdminGate } from "@/lib/admin/session";
import { SLUG } from "@/lib/ideas/load";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S9 Part B · admin edits to the ideas library. The gate is re-checked here; the database re-checks role + aal2 +
 * fresh TOTP inside each function and writes audit_log there (idea.published / idea.unpublished / idea.edited).
 */
const LISTS = ["need", "start", "prepare", "timeline", "run", "safety"] as const;
const TEXTS = ["what", "group"] as const;

function refresh(slug: string) {
  revalidatePath("/admin/ideas");
  revalidatePath("/ideas");
  revalidatePath(`/ideas/${slug}`);
}

export async function adminIdeaStatus(form: FormData) {
  const slug = String(form.get("slug") ?? "");
  const publish = form.get("publish") === "1";
  if (!SLUG.test(slug) || (await loadAdminGate()).gate !== "ok") redirect("/admin/ideas?e=1");
  const { error } = await (await createSupabaseServer()).rpc("admin_idea_status", { p_slug: slug, p_publish: publish });
  refresh(slug);
  redirect(error ? "/admin/ideas?e=1" : `/admin/ideas?ok=${publish ? "published" : "unpublished"}`);
}

export async function adminIdeaSave(form: FormData) {
  const slug = String(form.get("slug") ?? "");
  if (!SLUG.test(slug) || (await loadAdminGate()).gate !== "ok") redirect("/admin/ideas?e=1");
  const body: Record<string, string | string[]> = {};
  for (const k of TEXTS) {
    const v = String(form.get(k) ?? "").trim();
    if (v) body[k] = v.slice(0, 400);
  }
  for (const k of LISTS) {
    const raw = form.get(k);
    if (raw === null) continue;
    const lines = String(raw).split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12).map((x) => x.slice(0, 200));
    if (lines.length) body[k] = lines;
  }
  const { error } = await (await createSupabaseServer()).rpc("admin_idea_save", {
    p_slug: slug,
    p_title: String(form.get("title") ?? "").slice(0, 80),
    p_summary: String(form.get("summary") ?? "").slice(0, 200),
    p_body: body,
  });
  refresh(slug);
  redirect(error ? `/admin/ideas/${slug}?e=1` : "/admin/ideas?ok=saved");
}
