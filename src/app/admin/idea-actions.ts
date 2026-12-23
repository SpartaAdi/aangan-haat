"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadAdminGate } from "@/lib/admin/session";
import { neededFields, parseChoice } from "@/lib/ideas/admin";
import { SLUG } from "@/lib/ideas/load";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S9 Part B · admin edits to the ideas library; S13g2: add one, start one from a fixed word, delete a draft. The gate is
 * re-checked here; the database re-checks role + aal2 + fresh TOTP inside each function and writes audit_log there
 * (idea.created / published / unpublished / edited / deleted).
 */
const LISTS = ["need", "start", "prepare", "timeline", "run", "safety"] as const;
const TEXTS = ["what", "group"] as const;

function refresh(slug: string) {
  revalidatePath("/admin/ideas");
  revalidatePath("/ideas");
  revalidatePath(`/ideas/${slug}`);
}

/** "unfinished" (55000) carries the missing field names in its detail: only known names go into the address. */
const missing = (error: { code?: string; details?: string | null } | null) => (error?.code === "55000" ? neededFields(error.details) : []);

export async function adminIdeaCreate(form: FormData) {
  const choice = parseChoice(String(form.get("choice") ?? ""));
  const title = String(form.get("title") ?? "").trim();
  if (!choice || title.length < 3 || title.length > 80 || (await loadAdminGate()).gate !== "ok") redirect("/admin/ideas?e=create");
  const { data, error } = await (await createSupabaseServer()).rpc("admin_idea_create", {
    p_kind: choice.kind,
    p_type: choice.type,
    p_category: choice.category,
    p_title: title,
  });
  if (error || typeof data !== "string" || !SLUG.test(data)) redirect("/admin/ideas?e=create");
  revalidatePath("/admin/ideas");
  redirect(`/admin/ideas/${data}?ok=created`);
}

/**
 * "Draft an idea" on /admin/demand. Only the word goes to the database, which refuses anything but the 32 fixed words;
 * a refusal shows one plain line and never repeats what was sent.
 */
export async function adminIdeaFromTerm(form: FormData) {
  if ((await loadAdminGate()).gate !== "ok") redirect("/admin/demand?e=draft");
  const { data, error } = await (await createSupabaseServer()).rpc("admin_idea_from_term", { p_term: String(form.get("term") ?? "") });
  if (error || typeof data !== "string" || !SLUG.test(data)) redirect("/admin/demand?e=draft");
  revalidatePath("/admin/ideas");
  redirect(`/admin/ideas/${data}`);
}

export async function adminIdeaDelete(form: FormData) {
  const slug = String(form.get("slug") ?? "");
  if (!SLUG.test(slug) || (await loadAdminGate()).gate !== "ok") redirect("/admin/ideas?e=1");
  const { error } = await (await createSupabaseServer()).rpc("admin_idea_delete", { p_slug: slug });
  refresh(slug);
  redirect(error ? `/admin/ideas/${slug}?e=1` : "/admin/ideas?ok=deleted");
}

export async function adminIdeaStatus(form: FormData) {
  const slug = String(form.get("slug") ?? "");
  const publish = form.get("publish") === "1";
  if (!SLUG.test(slug) || (await loadAdminGate()).gate !== "ok") redirect("/admin/ideas?e=1");
  const { error } = await (await createSupabaseServer()).rpc("admin_idea_status", { p_slug: slug, p_publish: publish });
  refresh(slug);
  const m = missing(error);
  // Unfinished: open it where the missing lines can be written.
  if (m.length) redirect(`/admin/ideas/${slug}?m=${m.join(",")}`);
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
  const m = missing(error);
  if (m.length) redirect(`/admin/ideas/${slug}?m=${m.join(",")}`);
  redirect(error ? `/admin/ideas/${slug}?e=1` : "/admin/ideas?ok=saved");
}
