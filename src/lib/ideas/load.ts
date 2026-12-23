import "server-only";
import { cache } from "react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { BUSINESS_TYPES, type BusinessType } from "@/lib/onboarding/catalog";

/**
 * S9 Part B · ideas library and kits. Residents read published items only (ideas_published / idea_get); an admin also
 * previews drafts. Words come from the `idea` table (admin-editable); permissions lines come from the Terms (rules.ts).
 */
export type IdeaKind = "idea" | "kit";
export type IdeaRule = "truth" | "parents" | "photos" | "number" | "food" | "excluded";
export type IdeaListItem = { slug: string; kind: IdeaKind; type: BusinessType; category: string; title: string; summary: string };
export type IdeaBody = Partial<Record<"need" | "start" | "prepare" | "timeline" | "run" | "safety", string[]>> & { what?: string; group?: string };
export type Idea = IdeaListItem & { body: IdeaBody; rules: IdeaRule[]; status: "draft" | "published" };

/** S13g2: a new draft has no summary yet, and the table can't hold an empty one. Shown as blank, never published. */
const NO_SUMMARY = "---";

export const SLUG = /^[a-z0-9-]{3,40}$/;
const isType = (x: unknown): x is BusinessType => (BUSINESS_TYPES as readonly unknown[]).includes(x);

const db = () => (supabaseConfig() ? createSupabaseServer() : null);

export async function loadIdeas(): Promise<IdeaListItem[]> {
  const s = await db();
  if (!s) return [];
  const { data, error } = await s.rpc("ideas_published");
  if (error || !Array.isArray(data)) return [];
  return (data as IdeaListItem[]).filter((x) => isType(x.type));
}

export const loadIdea = cache(async (slug: string): Promise<Idea | null> => {
  if (!SLUG.test(slug)) return null;
  const s = await db();
  if (!s) return null;
  const { data, error } = await s.rpc("idea_get", { p_slug: slug });
  if (error || !data || typeof data !== "object") return null;
  const idea = data as Idea;
  if (!isType(idea.type)) return null;
  return idea.summary === NO_SUMMARY ? { ...idea, summary: "" } : idea;
});

/** {category: [page ids ≤ 3]} — only categories with ≥ 4 live pages and real growth this week. */
export async function loadTrending(): Promise<Record<string, string[]>> {
  const s = await db();
  if (!s) return {};
  const { data, error } = await s.rpc("trending_week");
  return error || !data || typeof data !== "object" ? {} : (data as Record<string, string[]>);
}
